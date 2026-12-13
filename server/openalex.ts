import crypto from 'crypto';
import type { Language, SearchCategory, SearchResultItem } from '../src/types.ts';
import { sanitizeHttpUrl } from './feeds.ts';
import { fetchWithRetry } from './fetch-retry.ts';
import { translateQueryKeywordsForOxford } from './oxford.ts';

export interface OpenAlexSearchResult {
  status: 'ok' | 'rate_limited' | 'unavailable';
  message?: string;
  results: SearchResultItem[];
}

export interface OpenAlexAutocompleteSuggestion {
  title: string;
  description: string;
  url: string;
}

interface OpenAlexWorkRecord {
  id?: string;
  title?: string;
  display_name?: string;
  publication_year?: number;
  publication_date?: string;
  doi?: string;
  cited_by_count?: number;
  type?: string;
  primary_location?: {
    landing_page_url?: string;
    pdf_url?: string;
    source?: { display_name?: string };
  };
  authorships?: Array<{ author?: { display_name?: string } }>;
}

interface OpenAlexAutocompleteItem {
  id?: string;
  short_id?: string;
  display_name?: string;
  hint?: string;
  cited_by_count?: number;
  entity_type?: string;
  external_id?: string;
}

const OPENALEX_SELECT_FIELDS =
  'id,title,display_name,publication_year,publication_date,doi,primary_location,authorships,cited_by_count,type';

const OPENALEX_CACHE_TTL_OK_MS = 15 * 60 * 1000;
const OPENALEX_CACHE_TTL_ERR_MS = 60 * 1000;
const MAX_OPENALEX_CACHE = 200;

const openAlexWorksCache = new Map<string, { timestamp: number; data: OpenAlexSearchResult }>();
const openAlexWorksInFlight = new Map<string, Promise<OpenAlexSearchResult>>();
const openAlexWorkByIdCache = new Map<string, { timestamp: number; work: OpenAlexWorkRecord }>();
const openAlexSuggestCache = new Map<
  string,
  { timestamp: number; items: OpenAlexAutocompleteSuggestion[] }
>();

let worksSearchBudgetCooldownUntil = 0;

// Polite concurrency & rate-pacing gate so OpenAlex per-second limits (10/s no-key, 30/s key) are respected
const MAX_CONCURRENT_OPENALEX = 3;
let activeOpenAlexRequests = 0;
let lastOpenAlexDispatchAt = 0;
const openAlexWaitQueue: Array<() => void> = [];

async function withOpenAlexRateLimit<T>(task: () => Promise<T>): Promise<T> {
  if (activeOpenAlexRequests >= MAX_CONCURRENT_OPENALEX) {
    await new Promise<void>((resolve) => {
      openAlexWaitQueue.push(resolve);
    });
  }
  activeOpenAlexRequests += 1;
  try {
    const now = Date.now();
    const minSpacingMs = 75;
    const waitMs = Math.max(0, lastOpenAlexDispatchAt + minSpacingMs - now);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    lastOpenAlexDispatchAt = Date.now();
    return await task();
  } finally {
    activeOpenAlexRequests = Math.max(0, activeOpenAlexRequests - 1);
    const next = openAlexWaitQueue.shift();
    if (next) next();
  }
}

function setBounded<K, V>(map: Map<K, V>, key: K, val: V, maxSize: number): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxSize) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, val);
}

function isRealEnvSecret(raw: string | undefined): string {
  const val = raw?.trim() ?? '';
  if (!val) return '';
  if (/^(MY_|YOUR_|REPLACE_|CHANGE_ME|<)/i.test(val)) return '';
  return val;
}

function getValidMailto(): string {
  const raw = isRealEnvSecret(process.env.OPENALEX_MAILTO);
  if (!raw || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return '';
  return raw;
}

function buildOpenAlexHeaders(apiKey: string, mailto: string): Record<string, string> {
  const ua = mailto
    ? `KnowledgeBooksSearch/2.0 (https://knowledgebooks.org; mailto:${mailto})`
    : 'KnowledgeBooksSearch/2.0 (https://knowledgebooks.org; global educational search engine)';
  return {
    'User-Agent': ua,
    Accept: 'application/json',
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
  };
}

function cleanText(raw: unknown, maxLen = 220): string {
  if (typeof raw !== 'string') return '';
  const stripped = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length <= maxLen) return stripped;
  const cut = stripped.slice(0, maxLen);
  const idx = cut.lastIndexOf(' ');
  return `${idx > Math.floor(maxLen * 0.55) ? cut.slice(0, idx) : cut}...`;
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'openalex.org';
  }
}

function normalizeDoiOrUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^10\.\d{4,9}\/\S+$/i.test(trimmed)) {
    return `https://doi.org/${trimmed}`;
  }
  return trimmed;
}

function extractOpenAlexWorkId(rawId: unknown, shortId?: unknown): string | null {
  for (const val of [shortId, rawId]) {
    if (typeof val !== 'string') continue;
    const m = /(W\d{4,})/i.exec(val);
    if (m) return m[1].toUpperCase();
  }
  return null;
}

function nextUtcMidnightMs(): number {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 1, 0);
}

function isBudgetExhaustedResponse(status: number, errorSnippet?: string): boolean {
  if (status !== 429) return false;
  const snippet = (errorSnippet ?? '').toLowerCase();
  return (
    snippet.includes('insufficient budget') ||
    snippet.includes('daily_budget') ||
    snippet.includes('shared by everyone') ||
    snippet.includes('resets at midnight')
  );
}

function mapWorkToSearchResult(params: {
  work: OpenAlexWorkRecord;
  rawQuery: string;
  matchedQuery: string;
  category: SearchCategory;
  lang: Language;
  computeScore: (title: string, desc: string, base: number) => number;
}): SearchResultItem | null {
  const { work, rawQuery, matchedQuery, category, lang, computeScore } = params;
  const title = cleanText(work.title || work.display_name, 200);
  if (!title) return null;

  const link = sanitizeHttpUrl(
    work.primary_location?.landing_page_url ||
      normalizeDoiOrUrl(work.doi) ||
      work.primary_location?.pdf_url ||
      work.id
  );
  if (!link) return null;

  const authors = (work.authorships ?? [])
    .slice(0, 3)
    .map((a) => cleanText(a.author?.display_name, 60))
    .filter(Boolean)
    .join(', ');

  const venue = cleanText(work.primary_location?.source?.display_name, 80) || 'OpenAlex';
  const year = work.publication_year ? String(work.publication_year) : '';
  const citationsLabel =
    lang === 'ar' ? 'استشهاد' : lang === 'fr' ? 'citations' : 'citations';
  const citations =
    typeof work.cited_by_count === 'number' && work.cited_by_count >= 0
      ? `${work.cited_by_count} ${citationsLabel}`
      : '';

  const fallbackDesc =
    lang === 'fr'
      ? 'Publication scientifique évaluée par les pairs (OpenAlex).'
      : lang === 'ar'
        ? 'ورقة علمية محكّمة مفهرسة عبر OpenAlex.'
        : 'Peer-reviewed scientific literature indexed by OpenAlex.';

  const desc = [authors, venue !== 'OpenAlex' ? venue : '', year, citations]
    .filter(Boolean)
    .join(' · ');

  let publishedAt: string | undefined;
  if (work.publication_date && /^\d{4}-\d{2}-\d{2}/.test(work.publication_date)) {
    publishedAt = `${work.publication_date.slice(0, 10)}T00:00:00.000Z`;
  } else if (work.publication_year && work.publication_year >= 1800) {
    publishedAt = `${work.publication_year}-01-01T00:00:00.000Z`;
  }

  const hashSeed = work.id || link || title;
  return {
    id: `openalex-${crypto.createHash('sha1').update(hashSeed).digest('hex').slice(0, 12)}`,
    title,
    description: desc || fallbackDesc,
    url: link,
    domain: getDomain(link),
    sourceName: venue === 'OpenAlex' ? 'OpenAlex' : `OpenAlex · ${venue}`,
    sourceKind: 'openalex',
    category:
      category === 'technology' || category === 'academic' || category === 'education'
        ? category
        : 'science',
    imageUrl: null,
    publishedAt,
    verificationStatus: 'verified',
    authorOrChannel: authors || undefined,
    relevanceScore: computeScore(title, desc, 37) + (matchedQuery === rawQuery ? 2 : 0),
  };
}

function mapAutocompleteItemFallback(params: {
  item: OpenAlexAutocompleteItem;
  rawQuery: string;
  matchedQuery: string;
  category: SearchCategory;
  lang: Language;
  computeScore: (title: string, desc: string, base: number) => number;
}): SearchResultItem | null {
  const { item, rawQuery, matchedQuery, category, lang, computeScore } = params;
  const title = cleanText(item.display_name, 200);
  if (!title) return null;

  const link = sanitizeHttpUrl(normalizeDoiOrUrl(item.external_id) || item.id);
  if (!link) return null;

  const authorHint = cleanText(item.hint, 110);
  const cleanAuthor =
    authorHint && authorHint.toLowerCase() !== 'authors unknown' ? authorHint : '';
  const citationsLabel =
    lang === 'ar' ? 'استشهاد' : lang === 'fr' ? 'citations' : 'citations';
  const citations =
    typeof item.cited_by_count === 'number' && item.cited_by_count >= 0
      ? `${item.cited_by_count} ${citationsLabel}`
      : '';

  const fallbackDesc =
    lang === 'fr'
      ? 'Publication scientifique indexée par OpenAlex.'
      : lang === 'ar'
        ? 'ورقة علمية مفهرسة عبر OpenAlex.'
        : 'Peer-reviewed scientific literature indexed by OpenAlex.';

  const desc = [cleanAuthor, citations].filter(Boolean).join(' · ') || fallbackDesc;
  const hashSeed = item.id || item.short_id || link;

  return {
    id: `openalex-${crypto.createHash('sha1').update(hashSeed).digest('hex').slice(0, 12)}`,
    title,
    description: desc,
    url: link,
    domain: getDomain(link),
    sourceName: 'OpenAlex',
    sourceKind: 'openalex',
    category:
      category === 'technology' || category === 'academic' || category === 'education'
        ? category
        : 'science',
    imageUrl: null,
    verificationStatus: 'verified',
    authorOrChannel: cleanAuthor || undefined,
    relevanceScore: computeScore(title, desc, 36) + (matchedQuery === rawQuery ? 2 : 0),
  };
}

const AUTOCOMPLETE_STOP_WORDS = new Set([
  'the', 'a', 'an', 'of', 'in', 'on', 'for', 'and', 'or', 'to', 'with', 'about', 'is', 'are', 'was',
  'were', 'what', 'which', 'who', 'where', 'when', 'why', 'how', 'does', 'do', 'stages', 'explain',
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et', 'ou', 'dans', 'sur', 'pour', 'avec',
  'comment', 'pourquoi', 'quand', 'est', 'sont',
  'في', 'من', 'على', 'إلى', 'عن', 'مع', 'ما', 'هي', 'هو', 'كيف', 'لماذا', 'أين', 'متى', 'هل', 'مراحل',
]);

function buildAutocompleteCandidates(baseCandidates: string[]): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const add = (val: string) => {
    const clean = val
      .replace(/[?؟!.,;:«»"“”()[\]]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean.length < 2) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(clean);
  };

  for (const base of baseCandidates) {
    add(base);
    const tokens = base
      .replace(/[?؟!.,;:«»"“”()[\]]+/g, ' ')
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && !AUTOCOMPLETE_STOP_WORDS.has(t.toLowerCase()));

    if (tokens.length >= 2) {
      add(tokens.slice(0, 2).join(' '));
      const byLength = [...tokens].sort((a, b) => b.length - a.length);
      add(byLength.slice(0, 2).join(' '));
      add(byLength[0]);
    } else if (tokens.length === 1) {
      add(tokens[0]);
    }
  }

  return ordered.slice(0, 5);
}

async function fetchSingleOpenAlexWorkById(
  workId: string,
  headers: Record<string, string>,
  mailto: string
): Promise<OpenAlexWorkRecord | null> {
  const cached = openAlexWorkByIdCache.get(workId);
  if (cached && Date.now() - cached.timestamp < OPENALEX_CACHE_TTL_OK_MS) {
    return cached.work;
  }

  const url = new URL(`https://api.openalex.org/works/${workId}`);
  url.searchParams.set('select', OPENALEX_SELECT_FIELDS);
  if (mailto) url.searchParams.set('mailto', mailto);

  const res = await withOpenAlexRateLimit(() =>
    fetchWithRetry(url.toString(), {
      headers,
      timeoutMs: 2800,
      maxRetries: 1,
      baseDelayMs: 250,
    })
  );

  if (!res.ok || !res.response) {
    return null;
  }

  try {
    const work = (await res.response.json()) as OpenAlexWorkRecord;
    if (work && (work.title || work.display_name)) {
      setBounded(openAlexWorkByIdCache, workId, { timestamp: Date.now(), work }, 300);
      return work;
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchViaAutocompleteWorks(params: {
  candidates: string[];
  rawQuery: string;
  category: SearchCategory;
  lang: Language;
  headers: Record<string, string>;
  mailto: string;
  computeScore: (title: string, desc: string, base: number) => number;
}): Promise<{ ok: boolean; status: number; matchedQuery: string; results: SearchResultItem[] }> {
  const acCandidates = buildAutocompleteCandidates(params.candidates);
  let lastStatus = 0;

  for (const acQuery of acCandidates) {
    const url = new URL('https://api.openalex.org/autocomplete/works');
    url.searchParams.set('q', acQuery);
    if (params.mailto) url.searchParams.set('mailto', params.mailto);

    const res = await withOpenAlexRateLimit(() =>
      fetchWithRetry(url.toString(), {
        headers: params.headers,
        timeoutMs: 3400,
        maxRetries: 2,
        baseDelayMs: 280,
      })
    );

    lastStatus = res.status;
    if (!res.ok || !res.response) {
      continue;
    }

    let items: OpenAlexAutocompleteItem[] = [];
    try {
      const json = (await res.response.json()) as { results?: OpenAlexAutocompleteItem[] };
      items = (json.results ?? []).filter((it) => Boolean(it?.display_name && it?.id));
    } catch {
      continue;
    }

    if (items.length === 0) {
      continue;
    }

    const topItems = items.slice(0, 7);
    const enrichedWorks = await Promise.all(
      topItems.map(async (item) => {
        const workId = extractOpenAlexWorkId(item.id, item.short_id);
        if (workId) {
          const fullWork = await fetchSingleOpenAlexWorkById(workId, params.headers, params.mailto);
          if (fullWork) {
            const mapped = mapWorkToSearchResult({
              work: fullWork,
              rawQuery: params.rawQuery,
              matchedQuery: acQuery,
              category: params.category,
              lang: params.lang,
              computeScore: params.computeScore,
            });
            if (mapped) return mapped;
          }
        }
        return mapAutocompleteItemFallback({
          item,
          rawQuery: params.rawQuery,
          matchedQuery: acQuery,
          category: params.category,
          lang: params.lang,
          computeScore: params.computeScore,
        });
      })
    );

    const results = enrichedWorks.filter((x): x is SearchResultItem => x !== null);
    if (results.length > 0) {
      return { ok: true, status: 200, matchedQuery: acQuery, results };
    }
  }

  return { ok: lastStatus === 200, status: lastStatus, matchedQuery: '', results: [] };
}

export async function fetchOpenAlexWorks(params: {
  query: string;
  coreQuery: string;
  category: SearchCategory;
  lang: Language;
  computeScore: (title: string, desc: string, base: number) => number;
}): Promise<OpenAlexSearchResult> {
  const cleanQuery = params.query.replace(/\s+/g, ' ').trim();
  const cleanCore = params.coreQuery.replace(/\s+/g, ' ').trim();
  if (!cleanQuery) {
    return { status: 'ok', results: [] };
  }

  const cacheKey = `${params.lang}::${params.category}::${cleanQuery.toLowerCase()}`;
  const cached = openAlexWorksCache.get(cacheKey);
  if (cached) {
    const ttl = cached.data.status === 'ok' ? OPENALEX_CACHE_TTL_OK_MS : OPENALEX_CACHE_TTL_ERR_MS;
    if (Date.now() - cached.timestamp < ttl) {
      console.info(
        `[OpenAlex] mode=cache-hit lang=${params.lang} cat=${params.category} qLen=${cleanQuery.length} status=${cached.data.status} count=${cached.data.results.length}`
      );
      return cached.data;
    }
  }

  const existing = openAlexWorksInFlight.get(cacheKey);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<OpenAlexSearchResult> => {
    const startedAt = Date.now();
    const apiKey = isRealEnvSecret(process.env.OPENALEX_API_KEY);
    const mailto = getValidMailto();
    const headers = buildOpenAlexHeaders(apiKey, mailto);
    const authMode = apiKey ? 'bearer-key' : 'public';

    const seedQuery = cleanCore && cleanCore.length >= 3 ? cleanCore : cleanQuery;
    const translated = await translateQueryKeywordsForOxford(seedQuery, params.lang);
    const candidates: string[] = [];
    for (const q of [cleanQuery, cleanCore, ...translated]) {
      const trimmed = q.replace(/\s+/g, ' ').trim();
      if (trimmed.length >= 2 && !candidates.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
        candidates.push(trimmed);
      }
    }

    let finalResult: OpenAlexSearchResult = { status: 'unavailable', results: [] };
    let triedWorksSearch = false;
    let needsFreeEndpointFallback = Date.now() < worksSearchBudgetCooldownUntil;

    // 1. Primary endpoint: GET https://api.openalex.org/works?search=... (unless daily budget cooldown active)
    if (!needsFreeEndpointFallback) {
      triedWorksSearch = true;
      // Query at most 2 distinct candidates on /works?search= to preserve daily quota
      for (const candidateQ of candidates.slice(0, 2)) {
        const url = new URL('https://api.openalex.org/works');
        url.searchParams.set('search', candidateQ);
        url.searchParams.set('per-page', '10');
        url.searchParams.set('select', OPENALEX_SELECT_FIELDS);
        if (mailto) url.searchParams.set('mailto', mailto);

        const res = await withOpenAlexRateLimit(() =>
          fetchWithRetry(url.toString(), {
            headers,
            timeoutMs: 4500,
            maxRetries: 2,
            baseDelayMs: 300,
          })
        );

        if (!res.ok || !res.response) {
          if (isBudgetExhaustedResponse(res.status, res.errorSnippet)) {
            worksSearchBudgetCooldownUntil = apiKey
              ? Date.now() + 30 * 60 * 1000
              : Math.min(nextUtcMidnightMs(), Date.now() + 4 * 60 * 60 * 1000);
            needsFreeEndpointFallback = true;
            console.warn(
              `[OpenAlex] mode=works-search auth=${authMode} status=429 reason=daily_budget_exhausted fallback=autocomplete-works ms=${Date.now() - startedAt}`
            );
            break;
          }

          if (res.status === 403) {
            needsFreeEndpointFallback = true;
            console.warn(
              `[OpenAlex] mode=works-search auth=${authMode} status=403 reason=key_rejected_or_unactivated fallback=autocomplete-works ms=${Date.now() - startedAt}`
            );
            break;
          }

          if (res.rateLimited || res.status === 429) {
            needsFreeEndpointFallback = true;
            console.warn(
              `[OpenAlex] mode=works-search auth=${authMode} status=429 reason=rate_limited fallback=autocomplete-works ms=${Date.now() - startedAt}`
            );
            break;
          }

          console.warn(
            `[OpenAlex] mode=works-search auth=${authMode} status=${res.status || 'network_err'} timedOut=${res.timedOut} ms=${Date.now() - startedAt}`
          );
          continue;
        }

        try {
          const data = (await res.response.json()) as { results?: OpenAlexWorkRecord[] };
          const mapped = (data.results ?? [])
            .map((work) =>
              mapWorkToSearchResult({
                work,
                rawQuery: cleanQuery,
                matchedQuery: candidateQ,
                category: params.category,
                lang: params.lang,
                computeScore: params.computeScore,
              })
            )
            .filter((x): x is SearchResultItem => x !== null);

          if (mapped.length > 0) {
            finalResult = { status: 'ok', results: mapped };
            console.info(
              `[OpenAlex] mode=works-search auth=${authMode} lang=${params.lang} status=200 count=${mapped.length} ms=${Date.now() - startedAt}`
            );
            setBounded(openAlexWorksCache, cacheKey, { timestamp: Date.now(), data: finalResult }, MAX_OPENALEX_CACHE);
            return finalResult;
          }
        } catch (err) {
          console.warn(
            `[OpenAlex] mode=works-search parse_error=${err instanceof Error ? err.message : 'unknown'}`
          );
        }
      }
    }

    // 2. Resilient $0.00 OpenAlex fallback (/autocomplete/works + single-record /works/{id} lookups)
    const fallbackRes = await fetchViaAutocompleteWorks({
      candidates,
      rawQuery: cleanQuery,
      category: params.category,
      lang: params.lang,
      headers:
        needsFreeEndpointFallback && apiKey
          ? buildOpenAlexHeaders('', mailto) // avoid 403 if an unactivated key caused fallback
          : headers,
      mailto,
      computeScore: params.computeScore,
    });

    if (fallbackRes.results.length > 0) {
      finalResult = { status: 'ok', results: fallbackRes.results };
      console.info(
        `[OpenAlex] mode=autocomplete-works auth=${authMode} lang=${params.lang} status=200 count=${fallbackRes.results.length} ms=${Date.now() - startedAt}`
      );
    } else if (fallbackRes.ok) {
      // Query genuinely had 0 scholarly title matches (API responded 200 OK cleanly)
      finalResult = { status: 'ok', results: [] };
      console.info(
        `[OpenAlex] mode=${triedWorksSearch ? 'works+autocomplete' : 'autocomplete-works'} auth=${authMode} lang=${params.lang} status=200 count=0 ms=${Date.now() - startedAt}`
      );
    } else {
      finalResult = {
        status: fallbackRes.status === 429 ? 'rate_limited' : 'unavailable',
        message:
          params.lang === 'fr'
            ? 'OpenAlex est temporairement indisponible. Les autres sources académiques restent actives.'
            : params.lang === 'ar'
              ? 'مصدر OpenAlex غير متاح مؤقتاً حالياً، وتستمر بقية المصادر الأكاديمية في العمل.'
              : 'OpenAlex is temporarily unavailable; other academic sources remain active.',
        results: [],
      };
      console.warn(
        `[OpenAlex] mode=all_failed auth=${authMode} lang=${params.lang} status=${fallbackRes.status || 'err'} ms=${Date.now() - startedAt}`
      );
    }

    setBounded(openAlexWorksCache, cacheKey, { timestamp: Date.now(), data: finalResult }, MAX_OPENALEX_CACHE);
    return finalResult;
  })();

  openAlexWorksInFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    openAlexWorksInFlight.delete(cacheKey);
  }
}

export async function fetchOpenAlexAutocompleteSuggestions(
  query: string
): Promise<OpenAlexAutocompleteSuggestion[]> {
  const clean = query.replace(/\s+/g, ' ').trim();
  if (clean.length < 2) return [];

  const cacheKey = clean.toLowerCase();
  const cached = openAlexSuggestCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < 5 * 60 * 1000) {
    return cached.items;
  }

  const apiKey = isRealEnvSecret(process.env.OPENALEX_API_KEY);
  const mailto = getValidMailto();
  const url = new URL('https://api.openalex.org/autocomplete');
  url.searchParams.set('q', clean);
  if (mailto) url.searchParams.set('mailto', mailto);

  const res = await withOpenAlexRateLimit(() =>
    fetchWithRetry(url.toString(), {
      headers: buildOpenAlexHeaders(apiKey, mailto),
      timeoutMs: 2800,
      maxRetries: 1,
      baseDelayMs: 200,
    })
  ).catch(() => null);

  if (!res || !res.ok || !res.response) {
    return [];
  }

  try {
    const data = (await res.response.json()) as {
      results?: OpenAlexAutocompleteItem[];
    };
    const items: OpenAlexAutocompleteSuggestion[] = [];
    for (const item of data.results ?? []) {
      const title = cleanText(item.display_name, 140);
      const itemUrl = sanitizeHttpUrl(item.id);
      if (!title || !itemUrl || /(wikipedia|wikidata|wikinews)\.org/i.test(itemUrl)) continue;
      items.push({
        title,
        description: cleanText(item.hint || item.entity_type || 'OpenAlex', 90),
        url: itemUrl,
      });
      if (items.length >= 6) break;
    }
    setBounded(openAlexSuggestCache, cacheKey, { timestamp: Date.now(), items }, 150);
    return items;
  } catch {
    return [];
  }
}
