import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { XMLParser } from 'fast-xml-parser';
import type { Language, SearchCategory, SearchResultItem } from '../src/types.ts';
import { fetchWithRetry } from './fetch-retry.ts';
import { sanitizeHttpUrl } from './feeds.ts';

const OXFORD_USER_AGENT =
  'KnowledgeBooksSearch/2.0 (https://knowledgebooks.org; academic search integration)';

const oaiXmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  removeNSPrefix: true,
  trimValues: true,
});

interface OraCachedRecord {
  id: string;
  title: string;
  authors: string;
  date: string;
  publishedAt?: string;
  description: string;
  typeLabel: string;
  url: string;
  category: SearchCategory;
  searchText: string;
}

const ORA_CACHE_TTL_MS = 30 * 60 * 1000;
let oraCache: { timestamp: number; records: OraCachedRecord[] } | null = null;
let oraInFlight: Promise<OraCachedRecord[]> | null = null;

// Compact query-only academic term map so Arabic/French queries can also match Oxford's English archive
// without fabricating any records (only genuine Oxford records returned by ORA/DataCite/Crossref are shown).
const MULTILINGUAL_TERM_BRIDGE: Array<[RegExp, string]> = [
  [/\b(intelligence artificielle|ia)\b|الذكاء الاصطناعي/gi, 'artificial intelligence'],
  [/\b(apprentissage automatique)\b|تعلم الآلة/gi, 'machine learning'],
  [/\b(informatique quantique|physique quantique|quantique)\b|الحوسبة الكمومية|فيزياء الكم|الكمومية/gi, 'quantum'],
  [/\b(changement climatique|climat)\b|التغير المناخي|المناخ/gi, 'climate change'],
  [/\b(énergie renouvelable|énergies renouvelables)\b|الطاقة المتجددة/gi, 'renewable energy'],
  [/\b(astronomie)\b|علم الفلك|الفلك/gi, 'astronomy'],
  [/\b(espace)\b|الفضاء/gi, 'space'],
  [/\b(médecine|santé)\b|الطب|الصحة/gi, 'medicine health'],
  [/\b(histoire|civilisation)\b|التاريخ|الحضارة/gi, 'history'],
  [/\b(économie|finance)\b|الاقتصاد|المالية/gi, 'economics'],
  [/\b(éducation|pédagogie)\b|التعليم|التربية/gi, 'education'],
  [/\b(mathématiques)\b|الرياضيات/gi, 'mathematics'],
  [/\b(biologie|génétique)\b|الأحياء|الجينات|علم الأحياء/gi, 'biology genetics'],
  [/\b(chimie)\b|الكيمياء/gi, 'chemistry'],
  [/\b(physique)\b|الفيزياء/gi, 'physics'],
  [/\b(philosophie)\b|الفلسفة/gi, 'philosophy'],
  [/\b(littérature)\b|الأدب/gi, 'literature'],
  [/\b(droit)\b|القانون/gi, 'law'],
  [/\b(thèse|dissertation)\b|أطروحة|رسالة دكتوراه|ماجستير/gi, 'thesis'],
  [/\b(livre|livres)\b|كتاب|كتب/gi, 'book'],
  [/جامعة أكسفورد|أكسفورد|université d'oxford/gi, 'Oxford'],
];

const QUERY_TRANSLATION_CACHE = new Map<string, string>();

function cleanText(raw: unknown, maxLen = 260): string {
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
  return `${idx > 90 ? cut.slice(0, idx) : cut}...`;
}

function asStringArray(val: unknown): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object' && '#text' in item) {
          return String((item as { '#text'?: unknown })['#text'] ?? '').trim();
        }
        return '';
      })
      .filter(Boolean);
  }
  if (typeof val === 'string') return val.trim() ? [val.trim()] : [];
  if (typeof val === 'object' && '#text' in val) {
    const s = String((val as { '#text'?: unknown })['#text'] ?? '').trim();
    return s ? [s] : [];
  }
  return [];
}

function parseIsoYearOrDate(raw: string): string | undefined {
  const clean = raw.trim();
  if (!clean) return undefined;
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    const ts = Date.parse(clean);
    if (!Number.isNaN(ts)) return new Date(ts).toISOString();
  }
  const yearMatch = /\b(1[89]\d{2}|20\d{2})\b/.exec(clean);
  if (yearMatch) {
    return `${yearMatch[1]}-01-01T00:00:00.000Z`;
  }
  return undefined;
}

function inferCategoryFromOxfordType(typeStr: string, fallback: SearchCategory): SearchCategory {
  const lower = typeStr.toLowerCase();
  if (lower.includes('book') || lower.includes('monograph')) return 'books';
  if (lower.includes('thesis') || lower.includes('dissertation')) return 'academic';
  if (lower.includes('software') || lower.includes('comput')) return 'technology';
  if (fallback === 'books' || fallback === 'academic' || fallback === 'science' || fallback === 'education' || fallback === 'technology') {
    return fallback;
  }
  return 'academic';
}

export async function translateQueryKeywordsForOxford(
  query: string,
  lang: Language
): Promise<string[]> {
  const queries: string[] = [query.trim()];
  const hasArabic = /[\u0600-\u06FF]/.test(query);
  const hasFrenchAccentsOrLang = lang === 'fr' || /[àâçéèêëîïôûùüÿœæ]/i.test(query);

  if (!hasArabic && !hasFrenchAccentsOrLang) {
    return queries;
  }

  let mapped = query;
  for (const [pattern, replacement] of MULTILINGUAL_TERM_BRIDGE) {
    mapped = mapped.replace(pattern, ` ${replacement} `);
  }
  const englishTokens = mapped
    .replace(/[^\p{ASCII}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (englishTokens.length >= 3 && !queries.includes(englishTokens)) {
    queries.push(englishTokens);
  }

  // If still purely non-ASCII (e.g. Arabic) and GEMINI_API_KEY is available, translate ONLY the query keywords
  if (queries.length === 1 && hasArabic) {
    const cacheKey = query.trim().toLowerCase();
    const cachedTrans = QUERY_TRANSLATION_CACHE.get(cacheKey);
    if (cachedTrans) {
      queries.push(cachedTrans);
      return queries;
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1800);
      try {
        const ai = new GoogleGenAI({
          apiKey: geminiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const res = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Translate this academic search query into concise English keywords only (max 8 words, no punctuation or explanation): ${query}`,
          config: {
            abortSignal: controller.signal,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          },
        });
        const translated = cleanText(res.text || '', 80)
          .replace(/["'.!?]/g, '')
          .trim();
        if (translated.length >= 3) {
          if (QUERY_TRANSLATION_CACHE.size >= 100) {
            const firstKey = QUERY_TRANSLATION_CACHE.keys().next().value;
            if (firstKey) QUERY_TRANSLATION_CACHE.delete(firstKey);
          }
          QUERY_TRANSLATION_CACHE.set(cacheKey, translated);
          queries.push(translated);
        }
      } catch {
        // Ignore query translation failure
      } finally {
        clearTimeout(timer);
      }
    }
  }

  return queries;
}

async function loadOraOaiRecords(): Promise<OraCachedRecord[]> {
  if (oraCache && Date.now() - oraCache.timestamp < ORA_CACHE_TTL_MS) {
    return oraCache.records;
  }
  if (oraInFlight) {
    return oraInFlight;
  }

  oraInFlight = (async () => {
    try {
      const fromDate = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) + 'T00:00:00Z';
      const oaiUrl = `https://ora.ox.ac.uk/oai2?verb=ListRecords&metadataPrefix=oai_dc&from=${encodeURIComponent(fromDate)}`;
      const res = await fetchWithRetry(oaiUrl, {
        headers: { 'User-Agent': OXFORD_USER_AGENT, Accept: 'application/xml, text/xml' },
        timeoutMs: 6500,
        maxRetries: 1,
      });
      if (!res.ok || !res.response) {
        return oraCache?.records ?? [];
      }

      const xml = await res.response.text();
      const parsed = oaiXmlParser.parse(xml) as {
        'OAI-PMH'?: {
          ListRecords?: {
            record?: unknown;
          };
        };
      };

      const rawRecords = parsed?.['OAI-PMH']?.ListRecords?.record;
      const list = Array.isArray(rawRecords)
        ? (rawRecords as Array<Record<string, unknown>>)
        : rawRecords && typeof rawRecords === 'object'
          ? [rawRecords as Record<string, unknown>]
          : [];

      const records: OraCachedRecord[] = [];
      for (const rec of list.slice(0, 450)) {
        const header = rec.header as Record<string, unknown> | undefined;
        const metadata = rec.metadata as Record<string, unknown> | undefined;
        const dc = (metadata?.dc ?? metadata?.['oai_dc:dc']) as Record<string, unknown> | undefined;
        if (!dc) continue;

        const titles = asStringArray(dc.title);
        const title = cleanText(titles[0] || '', 220);
        if (!title) continue;

        const identifiers = asStringArray(dc.identifier);
        const headerId = typeof header?.identifier === 'string' ? header.identifier : '';
        const uuidMatch = /(uuid:[0-9a-f-]+)/i.exec([...identifiers, headerId].join(' '));
        const httpLink = identifiers.map((i) => sanitizeHttpUrl(i)).find(Boolean);
        const url = uuidMatch
          ? `https://ora.ox.ac.uk/objects/${uuidMatch[1]}`
          : httpLink || 'https://ora.ox.ac.uk/';

        const authors = asStringArray(dc.creator).slice(0, 4).join(', ');
        const dates = asStringArray(dc.date);
        const dateStr = dates[0] || (typeof header?.datestamp === 'string' ? header.datestamp.slice(0, 10) : '');
        const descriptions = asStringArray(dc.description);
        const types = asStringArray(dc.type).filter((t) => !t.startsWith('http'));
        const typeLabel = types[0] || 'Oxford Research Archive';
        const setSpecs = asStringArray(header?.setSpec);
        const rawDesc = descriptions[0] || '';
        const desc = cleanText(
          [typeLabel, authors, dateStr, rawDesc].filter(Boolean).join(' · '),
          250
        );

        records.push({
          id: `ora-${crypto.createHash('sha1').update(url).digest('hex').slice(0, 12)}`,
          title,
          authors,
          date: dateStr,
          publishedAt: parseIsoYearOrDate(dateStr),
          description: desc || title,
          typeLabel: `${typeLabel} ${setSpecs.join(' ')}`,
          url,
          category: inferCategoryFromOxfordType(`${typeLabel} ${setSpecs.join(' ')}`, 'academic'),
          searchText: `${title} ${authors} ${rawDesc} ${typeLabel}`.toLowerCase(),
        });
      }

      if (records.length > 0) {
        oraCache = { timestamp: Date.now(), records };
      }
      return records;
    } catch {
      return oraCache?.records ?? [];
    } finally {
      oraInFlight = null;
    }
  })();

  return oraInFlight;
}

async function fetchOxfordOraLocalMatch(
  queries: string[],
  category: SearchCategory,
  computeScore: (title: string, desc: string, base: number) => number
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const records = await loadOraOaiRecords();
  if (records.length === 0) return { ok: false, results: [] };

  const tokens = Array.from(
    new Set(
      queries
        .join(' ')
        .toLowerCase()
        .split(/\s+/)
        .map((t) => t.replace(/[^\p{L}\p{N}-]/gu, '').trim())
        .filter((t) => t.length >= 3)
    )
  );
  if (tokens.length === 0) return { ok: true, results: [] };

  const scored: Array<{ item: SearchResultItem; matches: number }> = [];
  for (const rec of records) {
    let matches = 0;
    for (const tok of tokens) {
      const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(rec.searchText)) {
        matches += 1;
      }
    }
    if (matches === 0) continue;
    if (category === 'books' && rec.category !== 'books') continue;

    scored.push({
      matches,
      item: {
        id: rec.id,
        title: rec.title,
        description: rec.description,
        url: rec.url,
        domain: 'ora.ox.ac.uk',
        sourceName: 'University of Oxford',
        sourceKind: 'oxford',
        category: rec.category,
        imageUrl: null,
        publishedAt: rec.publishedAt,
        verificationStatus: 'verified',
        authorOrChannel: rec.authors || 'University of Oxford',
        relevanceScore: computeScore(rec.title, rec.description, 38 + matches * 5),
      },
    });
  }

  scored.sort((a, b) => b.item.relevanceScore - a.item.relevanceScore);
  return { ok: true, results: scored.slice(0, 6).map((s) => s.item) };
}

async function fetchDataCiteOxford(
  searchQuery: string,
  category: SearchCategory,
  lang: Language,
  computeScore: (title: string, desc: string, base: number) => number
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const queryUrl = new URL('https://api.datacite.org/dois');
  queryUrl.searchParams.set('client-id', 'bl.oxdb');
  queryUrl.searchParams.set('query', searchQuery);
  queryUrl.searchParams.set('page[size]', '6');

  const publisherUrl = new URL('https://api.datacite.org/dois');
  publisherUrl.searchParams.set(
    'query',
    `(${searchQuery}) AND (publisher:"University of Oxford" OR creators.affiliation.name:"University of Oxford")`
  );
  publisherUrl.searchParams.set('page[size]', '6');

  const [oraRes, pubRes] = await Promise.allSettled([
    fetchWithRetry(queryUrl.toString(), {
      headers: { 'User-Agent': OXFORD_USER_AGENT, Accept: 'application/json' },
      timeoutMs: 4500,
      maxRetries: 1,
    }),
    fetchWithRetry(publisherUrl.toString(), {
      headers: { 'User-Agent': OXFORD_USER_AGENT, Accept: 'application/json' },
      timeoutMs: 4500,
      maxRetries: 1,
    }),
  ]);

  interface DataCiteItem {
    id: string;
    attributes?: {
      doi?: string;
      url?: string;
      titles?: Array<{ title?: string }>;
      creators?: Array<{ name?: string; givenName?: string; familyName?: string }>;
      publisher?: string;
      publicationYear?: number;
      types?: { resourceTypeGeneral?: string; resourceType?: string };
      descriptions?: Array<{ description?: string }>;
    };
  }

  const allItems: DataCiteItem[] = [];
  let anySucceeded = false;

  for (const res of [oraRes, pubRes]) {
    if (res.status === 'fulfilled' && res.value.ok && res.value.response) {
      anySucceeded = true;
      try {
        const json = (await res.value.response.json()) as { data?: DataCiteItem[] };
        if (Array.isArray(json.data)) {
          allItems.push(...json.data);
        }
      } catch {
        // Ignore parse error on individual response
      }
    }
  }

  const mapped: SearchResultItem[] = allItems
    .map((entry, idx): SearchResultItem | null => {
      const attrs = entry.attributes;
      const title = cleanText(attrs?.titles?.[0]?.title || '', 210);
      const targetUrl = sanitizeHttpUrl(
        attrs?.url || (attrs?.doi || entry.id ? `https://doi.org/${attrs?.doi || entry.id}` : '')
      );
      if (!title || !targetUrl) return null;

      const authors = (attrs?.creators ?? [])
        .slice(0, 3)
        .map((c) => c.name || [c.givenName, c.familyName].filter(Boolean).join(' '))
        .filter(Boolean)
        .join(', ');

      const resourceType = attrs?.types?.resourceType || attrs?.types?.resourceTypeGeneral || 'Research';
      const yearStr = attrs?.publicationYear ? String(attrs.publicationYear) : '';
      const rawAbstract = attrs?.descriptions?.[0]?.description || '';
      const fallbackText =
        lang === 'ar'
          ? 'منشور بحثي من أرشيف جامعة أكسفورد.'
          : lang === 'fr'
            ? 'Publication de recherche de l’Université d’Oxford.'
            : 'Academic publication from the University of Oxford.';

      const desc = cleanText(
        [resourceType, authors, yearStr, rawAbstract].filter(Boolean).join(' · ') || fallbackText,
        250
      );

      const inferredCat = inferCategoryFromOxfordType(resourceType, category);
      if (category === 'books' && inferredCat !== 'books') {
        return null;
      }

      let domain = 'ora.ox.ac.uk';
      try {
        domain = new URL(targetUrl).hostname.replace(/^www\./, '');
      } catch {
        domain = 'ora.ox.ac.uk';
      }

      return {
        id: `ox-dc-${crypto.createHash('sha1').update(targetUrl).digest('hex').slice(0, 12)}`,
        title,
        description: desc,
        url: targetUrl,
        domain,
        sourceName: 'University of Oxford',
        sourceKind: 'oxford',
        category: inferredCat,
        imageUrl: null,
        publishedAt: yearStr ? `${yearStr}-01-01T00:00:00.000Z` : undefined,
        verificationStatus: 'verified',
        authorOrChannel: authors || attrs?.publisher || 'University of Oxford',
        relevanceScore: computeScore(title, desc, 40 - Math.min(idx, 6)),
      };
    })
    .filter((x): x is SearchResultItem => x !== null);

  return { ok: anySucceeded, results: mapped };
}

async function fetchCrossrefOxford(
  searchQuery: string,
  category: SearchCategory,
  lang: Language,
  computeScore: (title: string, desc: string, base: number) => number
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const url = new URL('https://api.crossref.org/works');
  url.searchParams.set('query', searchQuery);
  url.searchParams.set('query.affiliation', 'University of Oxford');
  url.searchParams.set('rows', '6');
  url.searchParams.set(
    'select',
    'DOI,title,author,published-print,published-online,created,container-title,publisher,URL,type,abstract'
  );

  const res = await fetchWithRetry(url.toString(), {
    headers: { 'User-Agent': OXFORD_USER_AGENT, Accept: 'application/json' },
    timeoutMs: 4500,
    maxRetries: 1,
  });
  if (!res.ok || !res.response) {
    return { ok: false, results: [] };
  }

  const data = (await res.response.json()) as {
    message?: {
      items?: Array<{
        DOI?: string;
        title?: string[];
        URL?: string;
        publisher?: string;
        type?: string;
        abstract?: string;
        'container-title'?: string[];
        author?: Array<{ given?: string; family?: string }>;
        'published-online'?: { 'date-parts'?: number[][] };
        'published-print'?: { 'date-parts'?: number[][] };
        created?: { 'date-time'?: string };
      }>;
    };
  };

  const mapped: SearchResultItem[] = (data.message?.items ?? [])
    .map((item, idx): SearchResultItem | null => {
      const rawTitle = item.title?.[0];
      const link = sanitizeHttpUrl(item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : undefined));
      if (!rawTitle || !link) return null;
      const title = cleanText(rawTitle, 200);
      const authors = (item.author ?? [])
        .slice(0, 3)
        .map((a) => [a.given, a.family].filter(Boolean).join(' '))
        .filter(Boolean)
        .join(', ');

      const venue = item['container-title']?.[0] || item.publisher || 'University of Oxford';
      const parts =
        item['published-online']?.['date-parts']?.[0] ??
        item['published-print']?.['date-parts']?.[0];
      let publishedAt: string | undefined;
      let yearStr = '';
      if (parts && parts[0]) {
        yearStr = String(parts[0]);
        const m = String(parts[1] || 1).padStart(2, '0');
        const d = String(parts[2] || 1).padStart(2, '0');
        publishedAt = `${yearStr}-${m}-${d}T00:00:00.000Z`;
      } else if (item.created?.['date-time']) {
        publishedAt = item.created['date-time'];
        yearStr = publishedAt.slice(0, 4);
      }

      const typeName = item.type ? item.type.replace(/-/g, ' ') : '';
      const abstractClean = item.abstract ? cleanText(item.abstract, 150) : '';
      const fallbackText =
        lang === 'ar'
          ? 'بحث أكاديمي منتسب إلى جامعة أكسفورد.'
          : lang === 'fr'
            ? 'Publication académique affiliée à l’Université d’Oxford.'
            : 'University of Oxford affiliated academic publication.';

      const desc = cleanText(
        [typeName, authors, venue, yearStr, abstractClean].filter(Boolean).join(' · ') || fallbackText,
        250
      );

      const inferredCat = inferCategoryFromOxfordType(item.type || '', category);
      if (category === 'books' && inferredCat !== 'books') {
        return null;
      }

      let domain = 'ox.ac.uk';
      try {
        domain = new URL(link).hostname.replace(/^www\./, '');
      } catch {
        domain = 'ox.ac.uk';
      }

      return {
        id: `ox-cr-${crypto.createHash('sha1').update(link).digest('hex').slice(0, 12)}`,
        title,
        description: desc,
        url: link,
        domain,
        sourceName: 'University of Oxford',
        sourceKind: 'oxford',
        category: inferredCat,
        imageUrl: null,
        publishedAt,
        verificationStatus: 'verified',
        authorOrChannel: authors || item.publisher || 'University of Oxford',
        relevanceScore: computeScore(title, desc, 38 - idx),
      };
    })
    .filter((x): x is SearchResultItem => x !== null);

  return { ok: true, results: mapped };
}

export async function fetchOxfordAcademicResults(params: {
  rawQuery: string;
  coreQuery: string;
  category: SearchCategory;
  lang: Language;
  computeScore: (title: string, desc: string, base: number) => number;
}): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const { rawQuery, coreQuery, category, lang, computeScore } = params;
  const candidateQueries = await translateQueryKeywordsForOxford(coreQuery || rawQuery, lang);
  const searchQuery = candidateQueries[candidateQueries.length - 1] || coreQuery || rawQuery;

  const [oraRes, dcRes, crRes] = await Promise.allSettled([
    fetchOxfordOraLocalMatch(candidateQueries, category, computeScore),
    fetchDataCiteOxford(searchQuery, category, lang, computeScore),
    fetchCrossrefOxford(searchQuery, category, lang, computeScore),
  ]);

  const combined: SearchResultItem[] = [];
  let anyOk = false;

  if (oraRes.status === 'fulfilled' && oraRes.value.ok) {
    anyOk = true;
    combined.push(...oraRes.value.results);
  }
  if (dcRes.status === 'fulfilled' && dcRes.value.ok) {
    anyOk = true;
    combined.push(...dcRes.value.results);
  }
  if (crRes.status === 'fulfilled' && crRes.value.ok) {
    anyOk = true;
    combined.push(...crRes.value.results);
  }

  return { ok: anyOk, results: combined };
}
