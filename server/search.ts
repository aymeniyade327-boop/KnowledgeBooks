import crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';
import type {
  KnowledgePanelData,
  KnowledgePanelFact,
  Language,
  SearchCategory,
  SearchResultItem,
  SearchResponse,
  SearchSourceKind,
  SearchSourcesStatus,
  SortOrder,
  SuggestResponse,
} from '../src/types.ts';
import {
  fetchFacebookPageNews,
  getNewsArticles,
  getVideos,
  isIsraeliNewsItem,
  sanitizeHttpUrl,
} from './feeds.ts';

const SEARCH_USER_AGENT =
  'KnowledgeBooksSearch/2.0 (https://knowledgebooks.org; global educational search engine)';
const rssXmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
});

// Bounded server-side TTL caches for instant pagination & fast repeat queries
const SUGGEST_TTL_MS = 5 * 60 * 1000;
const SEARCH_TTL_MS = 4 * 60 * 1000;
const MAX_SUGGEST_CACHE = 200;
const MAX_SEARCH_CACHE = 150;

interface CachedSearchPool {
  timestamp: number;
  query: string;
  understoodQuery: string;
  isLongQuestion: boolean;
  category: SearchCategory;
  lang: Language;
  allResults: SearchResultItem[];
  allResultsForAi: SearchResponse['allResultsForAi'];
  knowledgePanel: KnowledgePanelData | null;
  sourcesStatus: SearchSourcesStatus;
}

const suggestCache = new Map<string, { timestamp: number; data: SuggestResponse }>();
const searchPoolCache = new Map<string, CachedSearchPool>();

function setBoundedCache<K, V>(map: Map<K, V>, key: K, val: V, maxSize: number): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, val);
}

function cleanSnippet(raw: unknown, maxLen = 260): string {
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

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

function normalizeUrlForDedupe(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'];
    for (const p of dropParams) {
      u.searchParams.delete(p);
    }
    const qs = u.searchParams.toString();
    const pathname = u.pathname.replace(/\/+$/, '') || '/';
    return `${host}${pathname}${qs ? `?${qs}` : ''}`.toLowerCase();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}

interface QueryAnalysis {
  rawQuery: string;
  coreQuery: string;
  isLongQuestion: boolean;
  intents: {
    programming: boolean;
    place: boolean;
    science: boolean;
    books: boolean;
    news: boolean;
    historyOrPerson: boolean;
  };
}

const QUESTION_PREFIX_RE =
  /^(?:what\s+is\s+the\s+|what\s+are\s+the\s+|what\s+is\s+|what\s+are\s+|what\s+was\s+|what\s+does\s+|who\s+is\s+|who\s+was\s+|who\s+are\s+|where\s+is\s+|where\s+are\s+|when\s+was\s+|when\s+did\s+|why\s+is\s+|why\s+does\s+|why\s+do\s+|how\s+does\s+|how\s+do\s+|how\s+to\s+|how\s+can\s+i\s+|how\s+is\s+|tell\s+me\s+about\s+|explain\s+|define\s+|qu['’]est-ce\s+que\s+|qu['’]est-ce\s+qu['’]|qui\s+est\s+|qui\s+était\s+|où\s+se\s+trouve\s+|où\s+est\s+|quand\s+a\s+|pourquoi\s+|comment\s+fonctionne\s+|comment\s+|explique(?:-moi)?\s+|ما\s+هي\s+|ما\s+هو\s+|ما\s+معنى\s+|ما\s+أهمية\s+|ما\s+هي\s+أسباب\s+|من\s+هو\s+|من\s+هي\s+|أين\s+تقع\s+|أين\s+يقع\s+|متى\s+حدث\s+|متى\s+تأسست\s+|متى\s+|لماذا\s+|كيف\s+يعمل\s+|كيف\s+تعمل\s+|كيف\s+يمكن\s+|كيف\s+|هل\s+|اشرح\s+لي\s+|اشرح\s+|معلومات\s+عن\s+|نبذة\s+عن\s+|بحث\s+عن\s+|تعريف\s+)/i;

const FILLER_TOKENS = new Set([
  'the', 'a', 'an', 'of', 'in', 'on', 'for', 'and', 'or', 'to', 'with', 'about', 'between', 'from', 'does', 'work',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how', 'is', 'are', 'was', 'were', 'be', 'been',
  'being', 'have', 'has', 'had', 'do', 'did', 'can', 'could', 'will', 'would', 'should', 'may', 'might', 'this',
  'that', 'these', 'those', 'into', 'than', 'then', 'there', 'their', 'they', 'them', 'you', 'your', 'our', 'more',
  'most', 'some', 'many', 'such', 'other', 'explain', 'define', 'tell', 'me',
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'dans', 'pour', 'et', 'ou', 'sur', 'avec', 'est', 'sont', 'il',
  'elle', 'ce', 'cette', 'ces', 'qui', 'que', 'quoi', 'quel', 'quelle', 'comment', 'pourquoi', 'quand', 'par', 'plus',
  'في', 'من', 'على', 'إلى', 'عن', 'مع', 'بين', 'ما', 'هي', 'هو', 'هل', 'كيف', 'لماذا', 'أين', 'متى', 'التي', 'الذي',
  'الذين', 'اللذين', 'وكيف', 'وما', 'تم', 'التحقق', 'منها', 'منه', 'فيها', 'فيه', 'عنها', 'عنه', 'لها', 'له', 'بها',
  'به', 'معها', 'ولماذا', 'وأين', 'ومتى', 'حول', 'أكثر', 'أهم', 'أبرز', 'يمكن', 'خلال', 'حيث', 'منذ', 'نحو', 'بشكل',
  'هذا', 'هذه', 'ذلك', 'تلك', 'هؤلاء', 'أو', 'ثم', 'حتى', 'كل', 'بعض', 'عند', 'لدى', 'إذ', 'إذا', 'لكن', 'بل',
]);

export function analyzeSearchQuery(rawQuery: string): QueryAnalysis {
  const clean = rawQuery.replace(/\s+/g, ' ').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const hasQuestionMark = /[?؟]$/.test(clean);
  const startsWithQuestion = QUESTION_PREFIX_RE.test(clean);
  const isLongQuestion = words.length >= 5 || hasQuestionMark || startsWithQuestion;

  let stripped = clean.replace(/[?؟!.,;:«»"“”()[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Strip up to 2 leading question phrases (e.g., "Explain how does...") without capping word count
  for (let i = 0; i < 2; i++) {
    const next = stripped.replace(QUESTION_PREFIX_RE, '').trim();
    if (next.length >= 2 && next !== stripped) {
      stripped = next;
    } else {
      break;
    }
  }

  const strippedTokens = stripped.split(/\s+/).filter(Boolean);
  const meaningful = strippedTokens.filter((tok) => !FILLER_TOKENS.has(tok.toLowerCase()));
  // Preserve ALL meaningful tokens — never impose any 3-word or 6-word cap
  const coreQuery =
    meaningful.length >= 2
      ? meaningful.join(' ')
      : strippedTokens.length > 0
        ? strippedTokens.join(' ')
        : clean;

  const lower = clean.toLowerCase();
  const programming =
    /\b(code|coding|programming|developer|software|javascript|typescript|python|react|node|nodejs|java|rust|golang|c\+\+|html|css|sql|api|git|github|docker|linux|algorithm|database|bug|error|framework|nextjs|vite|firebase)\b/i.test(
      lower
    ) ||
    /(برمجة|تطوير|خوارزمية|خوارزميات|كود|بايثون|جافاسكربت|تايبسكربت|قاعدة بيانات|تطبيق|ويب|رياكت|الذكاء الاصطناعي|تعلم الآلة|أمن سيبراني|شبكات|programmation|développement|algorithme|base de données|logiciel)/i.test(
      lower
    );

  const place =
    /\b(city|country|capital|river|mountain|island|continent|population|where is|map|geography|located)\b/i.test(
      lower
    ) ||
    /(مدينة|دولة|عاصمة|نهر|جبل|جزيرة|قارة|أين تقع|أين يقع|خريطة|جغرافيا|معالم|ville|pays|capitale|fleuve|montagne|où se trouve|géographie)/i.test(
      lower
    );

  const science =
    /\b(science|physics|chemistry|biology|astronomy|quantum|space|planet|dna|gene|climate|energy|math|mathematics|theorem|research|study|medicine|health)\b/i.test(
      lower
    ) ||
    /(علوم|علم|فيزياء|كيمياء|أحياء|فلك|فضاء|كمومية|نسبية|جينات|طاقة|رياضيات|نظرية|بحث علمي|طب|صحة|مناخ|science|physique|chimie|biologie|astronomie|quantique|énergie|climat)/i.test(
      lower
    );

  const books =
    /\b(book|books|novel|author|literature|isbn|edition|read|biography)\b/i.test(lower) ||
    /(كتاب|كتب|رواية|مؤلف|أدب|مكتبة|سيرة|livre|livres|roman|auteur|littérature)/i.test(lower);

  const news =
    /\b(news|latest|today|2025|2026|breaking|election|economy|summit|report)\b/i.test(lower) ||
    /(أخبار|اليوم|عاجل|اقتصاد|انتخابات|قمة|تقرير|تحديث|actualité|actualités|aujourd'hui|rapport)/i.test(
      lower
    );

  const historyOrPerson =
    /\b(who is|who was|history|empire|century|war|civilization|dynasty|inventor|scientist|philosopher|born|died)\b/i.test(
      lower
    ) ||
    /(من هو|من هي|تاريخ|حضارة|إمبراطورية|قرن|عصر|مخترع|عالم|فيلسوف|ولد|توفي|مؤسس|qui est|histoire|civilisation|siècle|inventeur|philosophe)/i.test(
      lower
    );

  return {
    rawQuery: clean,
    coreQuery,
    isLongQuestion,
    intents: {
      programming,
      place,
      science,
      books,
      news,
      historyOrPerson,
    },
  };
}

function computeRelevance(
  query: string,
  coreQuery: string,
  title: string,
  description: string,
  baseAuthority: number
): number {
  const raw = query.trim().toLowerCase();
  const core = coreQuery.trim().toLowerCase();
  const q = core || raw;
  if (!q) return baseAuthority;
  const t = title.toLowerCase();
  const d = description.toLowerCase();
  let score = baseAuthority;

  if (t === raw || t === q) score += 65;
  else if (t.startsWith(raw) || t.startsWith(q)) score += 38;
  else if (t.includes(raw) || t.includes(q)) score += 26;

  if (d.includes(raw) || d.includes(q)) score += 10;

  const combinedSource = `${raw} ${core}`.replace(/[?؟!.,;:«»"“”()[\]]+/g, ' ');
  const tokens = Array.from(
    new Set(
      combinedSource
        .split(/\s+/)
        .map((tok) => tok.trim())
        .filter((tok) => tok.length >= 2 && !FILLER_TOKENS.has(tok))
    )
  );

  if (tokens.length > 0) {
    let matchedInTitle = 0;
    let matchedAnywhere = 0;
    for (const tok of tokens) {
      const inTitle = t.includes(tok);
      const inDesc = d.includes(tok);
      if (inTitle) {
        score += 12;
        matchedInTitle += 1;
      }
      if (inDesc) score += 5;
      if (inTitle || inDesc) matchedAnywhere += 1;
    }
    const coverage = matchedAnywhere / tokens.length;
    score += Math.round(coverage * 24);
    if (matchedInTitle === tokens.length && tokens.length >= 2) {
      score += 14;
    }
  }
  return score;
}

export async function getAutocompleteSuggestions(
  query: string,
  lang: Language
): Promise<SuggestResponse> {
  const q = query.trim();
  if (q.length < 2) {
    return { query: q, suggestions: [] };
  }

  const cacheKey = `${lang}::${q.toLowerCase()}`;
  const cached = suggestCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < SUGGEST_TTL_MS) {
    return cached.data;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const openAlexUrl = `https://api.openalex.org/autocomplete?q=${encodeURIComponent(q)}`;
    const openLibUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=3&fields=key,title,author_name`;

    const [oaRes, olRes] = await Promise.all([
      fetch(openAlexUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
      }).catch(() => null),
      fetch(openLibUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
      }).catch(() => null),
    ]);

    const suggestions: SuggestResponse['suggestions'] = [];
    const seenTitles = new Set<string>();

    if (oaRes && oaRes.ok) {
      const data = (await oaRes.json()) as {
        results?: Array<{
          id?: string;
          display_name?: string;
          hint?: string;
          entity_type?: string;
        }>;
      };
      for (const item of data.results ?? []) {
        const title = item.display_name?.trim();
        const url = sanitizeHttpUrl(item.id);
        if (!title || !url || /(wikipedia|wikidata|wikinews)\.org/i.test(url)) continue;
        const key = title.toLowerCase();
        if (seenTitles.has(key)) continue;
        seenTitles.add(key);
        const hint = cleanSnippet(item.hint || item.entity_type || 'OpenAlex', 90);
        suggestions.push({ title, description: hint, url });
        if (suggestions.length >= 6) break;
      }
    }

    if (suggestions.length < 6 && olRes && olRes.ok) {
      const olData = (await olRes.json()) as {
        docs?: Array<{ key?: string; title?: string; author_name?: string[] }>;
      };
      for (const book of olData.docs ?? []) {
        const title = book.title?.trim();
        if (!title || !book.key) continue;
        const key = title.toLowerCase();
        if (seenTitles.has(key)) continue;
        seenTitles.add(key);
        const author = book.author_name?.slice(0, 2).join(', ') || 'Open Library';
        suggestions.push({
          title,
          description: cleanSnippet(author, 90),
          url: `https://openlibrary.org${book.key}`,
        });
        if (suggestions.length >= 7) break;
      }
    }

    const payload = { query: q, suggestions };
    if (suggestions.length > 0) {
      setBoundedCache(suggestCache, cacheKey, { timestamp: Date.now(), data: payload }, MAX_SUGGEST_CACHE);
    }
    return payload;
  } catch {
    return { query: q, suggestions: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWikimediaImages(query: string, lang: Language): Promise<{
  ok: boolean;
  results: SearchResultItem[];
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.searchParams.set('action', 'query');
    url.searchParams.set('generator', 'search');
    url.searchParams.set('gsrnamespace', '6');
    url.searchParams.set('gsrsearch', query);
    url.searchParams.set('gsrlimit', '10');
    url.searchParams.set('prop', 'imageinfo|info');
    url.searchParams.set('iiprop', 'url|mime|extmetadata|timestamp');
    url.searchParams.set('iiurlwidth', '640');
    url.searchParams.set('inprop', 'url');
    url.searchParams.set('format', 'json');

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return { ok: false, results: [] };
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            fullurl?: string;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              mime?: string;
              timestamp?: string;
              extmetadata?: {
                ImageDescription?: { value?: string };
                LicenseShortName?: { value?: string };
              };
            }>;
          }
        >;
      };
    };

    const items: SearchResultItem[] = [];
    for (const page of Object.values(data.query?.pages ?? {})) {
      const info = page.imageinfo?.[0];
      if (!info || !info.mime?.startsWith('image/') || info.mime === 'image/svg+xml') continue;
      const imgUrl = sanitizeHttpUrl(info.thumburl || info.url);
      const pageUrl = sanitizeHttpUrl(page.fullurl || info.url);
      if (!imgUrl || !pageUrl) continue;
      const cleanTitle = page.title.replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ');
      const license = info.extmetadata?.LicenseShortName?.value || 'Wikimedia Commons';
      const fallbackMediaLabel =
        lang === 'fr'
          ? `Média autorisé (${license})`
          : lang === 'ar'
            ? `وسائط مرخصة (${license})`
            : `Authorized media (${license})`;
      const desc =
        cleanSnippet(info.extmetadata?.ImageDescription?.value || '', 160) || fallbackMediaLabel;
      items.push({
        id: `commons-${page.pageid}`,
        title: cleanTitle,
        description: desc,
        url: pageUrl,
        domain: 'commons.wikimedia.org',
        sourceName:
          lang === 'ar' ? `ويكيميديا كومنز · ${license}` : `Wikimedia Commons · ${license}`,
        sourceKind: 'wikimedia',
        category: 'images',
        imageUrl: imgUrl,
        publishedAt: info.timestamp || undefined,
        verificationStatus: 'verified',
        relevanceScore: computeRelevance(query, query, cleanTitle, desc, 30),
      });
    }
    return { ok: true, results: items };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchGoogleCustomSearch(
  query: string,
  lang: Language,
  category: SearchCategory,
  page = 1
): Promise<{
  status: 'ok' | 'unconfigured' | 'error';
  message?: string;
  results: SearchResultItem[];
}> {
  const apiKey = process.env.GOOGLE_CSE_API_KEY?.trim();
  const cx = process.env.GOOGLE_CSE_CX?.trim();
  if (!apiKey || !cx) {
    return {
      status: 'unconfigured',
      message:
        lang === 'fr'
          ? 'Google Programmable Search Engine n’est pas configuré sur ce serveur.'
          : lang === 'ar'
            ? 'محرك بحث جوجل المخصص غير مفعّل على الخادم حالياً.'
            : 'Google Programmable Search Engine is not configured on this server.',
      results: [],
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const endpoint = new URL('https://www.googleapis.com/customsearch/v1');
    endpoint.searchParams.set('key', apiKey);
    endpoint.searchParams.set('cx', cx);
    endpoint.searchParams.set('num', '10');
    const startOffset = Math.min(91, Math.max(1, (page - 1) * 10 + 1));
    endpoint.searchParams.set('start', String(startOffset));
    endpoint.searchParams.set('hl', lang);
    endpoint.searchParams.set('safe', 'active');

    let effectiveQuery = query;
    if (category === 'images') {
      endpoint.searchParams.set('searchType', 'image');
    } else if (category === 'science') {
      effectiveQuery = `${query} science research`;
    } else if (category === 'education') {
      effectiveQuery = `${query} education`;
    } else if (category === 'technology') {
      effectiveQuery = `${query} technology`;
    } else if (category === 'books') {
      effectiveQuery = `${query} book`;
    } else if (category === 'videos') {
      effectiveQuery = `${query} video documentary`;
    }
    endpoint.searchParams.set('q', effectiveQuery);

    const res = await fetch(endpoint.toString(), { signal: controller.signal });
    if (!res.ok) {
      return {
        status: 'error',
        message:
          lang === 'fr'
            ? `Google Programmable Search a renvoyé le code HTTP ${res.status}.`
            : lang === 'ar'
              ? `أرجع بحث جوجل المخصص رمز الحالة HTTP ${res.status}.`
              : `Google Programmable Search returned HTTP ${res.status}.`,
        results: [],
      };
    }

    const json = (await res.json()) as {
      items?: Array<{
        title: string;
        link: string;
        displayLink?: string;
        snippet?: string;
        image?: { thumbnailLink?: string; contextLink?: string };
        pagemap?: {
          cse_thumbnail?: Array<{ src?: string }>;
          metatags?: Array<Record<string, string | undefined>>;
        };
      }>;
    };

    const results: SearchResultItem[] = (json.items ?? [])
      .map((item, idx): SearchResultItem | null => {
        const safeUrl = sanitizeHttpUrl(
          category === 'images' ? item.image?.contextLink || item.link : item.link
        );
        if (!safeUrl || !item.title) return null;
        const domain = item.displayLink || getDomain(safeUrl);
        const imageUrl = sanitizeHttpUrl(
          category === 'images'
            ? item.link
            : item.pagemap?.cse_thumbnail?.[0]?.src || item.image?.thumbnailLink
        );
        const meta = item.pagemap?.metatags?.[0];
        const rawDate =
          meta?.['article:published_time'] ||
          meta?.['og:updated_time'] ||
          meta?.pubdate ||
          meta?.date;
        const parsedDate = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate).toISOString() : undefined;
        const description = cleanSnippet(item.snippet || item.title, 250);
        return {
          id: `google-${crypto.createHash('sha1').update(safeUrl).digest('hex').slice(0, 12)}`,
          title: item.title,
          description,
          url: safeUrl,
          domain,
          sourceName:
            lang === 'ar'
              ? `بحث جوجل · ${domain}`
              : lang === 'fr'
                ? `Recherche Google · ${domain}`
                : `Google Search · ${domain}`,
          sourceKind: 'google',
          category,
          imageUrl,
          publishedAt: parsedDate,
          verificationStatus: 'verified',
          relevanceScore: computeRelevance(query, query, item.title, description, 48 - idx),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { status: 'ok', results };
  } catch {
    return {
      status: 'error',
      message:
        lang === 'fr'
          ? 'La requête Google Programmable Search a expiré.'
          : lang === 'ar'
            ? 'انتهت مهلة طلب بحث جوجل المخصص.'
            : 'Google Programmable Search request timed out.',
      results: [],
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchGoogleBooks(
  query: string,
  lang: Language
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3800);
  try {
    const url = new URL('https://www.googleapis.com/books/v1/volumes');
    url.searchParams.set('q', query);
    url.searchParams.set('maxResults', '6');
    url.searchParams.set('printType', 'books');
    const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim() || process.env.GOOGLE_CSE_API_KEY?.trim();
    if (apiKey) {
      url.searchParams.set('key', apiKey);
    }

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, results: [] };
    }

    const data = (await res.json()) as {
      items?: Array<{
        id: string;
        volumeInfo?: {
          title?: string;
          authors?: string[];
          publisher?: string;
          publishedDate?: string;
          description?: string;
          infoLink?: string;
          previewLink?: string;
          imageLinks?: { thumbnail?: string; smallThumbnail?: string };
        };
      }>;
    };

    const mapped: SearchResultItem[] = (data.items ?? [])
      .map((item, idx): SearchResultItem | null => {
        const info = item.volumeInfo;
        if (!info?.title) return null;
        const link = sanitizeHttpUrl(info.infoLink || info.previewLink);
        if (!link) return null;
        const authors = info.authors?.slice(0, 3).join(', ') || '';
        const year = info.publishedDate || '';
        const desc = cleanSnippet(
          info.description || [authors, info.publisher, year].filter(Boolean).join(' · '),
          240
        );
        const thumb = sanitizeHttpUrl(
          (info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || '').replace(/^http:/i, 'https:')
        );
        const publishedAt =
          year && /^\d{4}/.test(year)
            ? new Date(`${year.slice(0, 4)}-01-01T00:00:00.000Z`).toISOString()
            : undefined;
        return {
          id: `gbooks-${item.id}`,
          title: info.title,
          description: desc || info.title,
          url: link,
          domain: 'books.google.com',
          sourceName:
            lang === 'ar' ? 'كتب جوجل' : lang === 'fr' ? 'Google Livres' : 'Google Books',
          sourceKind: 'googlebooks',
          category: 'books',
          imageUrl: thumb,
          publishedAt,
          verificationStatus: 'verified',
          authorOrChannel: authors || info.publisher,
          relevanceScore: computeRelevance(query, query, info.title, desc, 37 - idx),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchOpenAlexWorks(
  query: string,
  category: SearchCategory,
  lang: Language
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = new URL('https://api.openalex.org/works');
    url.searchParams.set('search', query);
    url.searchParams.set('per-page', '8');
    url.searchParams.set(
      'select',
      'id,title,publication_year,publication_date,doi,primary_location,authorships,cited_by_count'
    );

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
    const data = (await res.json()) as {
      results?: Array<{
        id: string;
        title?: string;
        publication_year?: number;
        publication_date?: string;
        doi?: string;
        cited_by_count?: number;
        primary_location?: {
          landing_page_url?: string;
          source?: { display_name?: string };
        };
        authorships?: Array<{ author?: { display_name?: string } }>;
      }>;
    };

    const mapped: SearchResultItem[] = (data.results ?? [])
      .map((work): SearchResultItem | null => {
        if (!work.title) return null;
        const link = sanitizeHttpUrl(
          work.primary_location?.landing_page_url || work.doi || work.id
        );
        if (!link) return null;
        const authors = (work.authorships ?? [])
          .slice(0, 3)
          .map((a) => a.author?.display_name)
          .filter(Boolean)
          .join(', ');
        const venue = work.primary_location?.source?.display_name || 'OpenAlex';
        const year = work.publication_year ? String(work.publication_year) : '';
        const citationsLabel = lang === 'ar' ? 'استشهاد' : 'citations';
        const citations =
          typeof work.cited_by_count === 'number' ? `${work.cited_by_count} ${citationsLabel}` : '';
        const fallbackDesc =
          lang === 'fr'
            ? 'Publication scientifique évaluée par les pairs (OpenAlex).'
            : lang === 'ar'
              ? 'ورقة علمية محكّمة مفهرسة عبر OpenAlex.'
              : 'Peer-reviewed scientific literature indexed by OpenAlex.';
        const desc = [authors, venue, year, citations].filter(Boolean).join(' · ');
        const publishedAt = work.publication_date
          ? `${work.publication_date}T00:00:00.000Z`
          : work.publication_year
            ? `${work.publication_year}-01-01T00:00:00.000Z`
            : undefined;
        return {
          id: `openalex-${crypto.createHash('sha1').update(work.id).digest('hex').slice(0, 12)}`,
          title: work.title,
          description: desc || fallbackDesc,
          url: link,
          domain: getDomain(link),
          sourceName: `OpenAlex · ${venue}`,
          sourceKind: 'openalex',
          category: category === 'technology' ? 'technology' : 'science',
          imageUrl: null,
          publishedAt,
          verificationStatus: 'verified',
          authorOrChannel: authors || undefined,
          relevanceScore: computeRelevance(query, query, work.title, desc, 36),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchCrossrefWorks(
  query: string,
  category: SearchCategory,
  lang: Language
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = new URL('https://api.crossref.org/works');
    url.searchParams.set('query', query);
    url.searchParams.set('rows', '6');
    url.searchParams.set(
      'select',
      'DOI,title,author,published-print,published-online,created,container-title,publisher,URL,type'
    );

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Crossref HTTP ${res.status}`);
    const data = (await res.json()) as {
      message?: {
        items?: Array<{
          DOI?: string;
          title?: string[];
          URL?: string;
          publisher?: string;
          type?: string;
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
        const title = item.title?.[0];
        const link = sanitizeHttpUrl(item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : undefined));
        if (!title || !link) return null;
        const authors = (item.author ?? [])
          .slice(0, 3)
          .map((a) => [a.given, a.family].filter(Boolean).join(' '))
          .filter(Boolean)
          .join(', ');
        const venue = item['container-title']?.[0] || item.publisher || 'Crossref';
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
        const desc = [authors, venue, yearStr, item.DOI ? `DOI: ${item.DOI}` : '']
          .filter(Boolean)
          .join(' · ');
        return {
          id: `crossref-${crypto.createHash('sha1').update(link).digest('hex').slice(0, 12)}`,
          title: cleanSnippet(title, 180),
          description:
            desc ||
            (lang === 'ar'
              ? 'مرجع أكاديمي موثق عبر Crossref.'
              : lang === 'fr'
                ? 'Référence académique Crossref.'
                : 'Academic publication indexed by Crossref.'),
          url: link,
          domain: getDomain(link),
          sourceName: `Crossref · ${venue}`,
          sourceKind: 'crossref',
          category: category === 'technology' ? 'technology' : 'science',
          imageUrl: null,
          publishedAt,
          verificationStatus: 'verified',
          authorOrChannel: authors || item.publisher,
          relevanceScore: computeRelevance(query, query, title, desc, 34 - idx),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchOpenLibraryBooks(
  query: string,
  lang: Language
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = new URL('https://openlibrary.org/search.json');
    url.searchParams.set('q', query);
    url.searchParams.set('limit', '10');
    url.searchParams.set('fields', 'key,title,author_name,first_publish_year,cover_i,subject,edition_count');

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`OpenLibrary HTTP ${res.status}`);
    const json = (await res.json()) as {
      docs?: Array<{
        key?: string;
        title?: string;
        author_name?: string[];
        first_publish_year?: number;
        cover_i?: number;
        subject?: string[];
        edition_count?: number;
      }>;
    };

    const mapped: SearchResultItem[] = (json.docs ?? [])
      .map((book): SearchResultItem | null => {
        if (!book.title || !book.key) return null;
        const bookUrl = `https://openlibrary.org${book.key}`;
        const unknownAuthor =
          lang === 'fr' ? 'Auteur inconnu' : lang === 'ar' ? 'مؤلف غير معروف' : 'Unknown Author';
        const authors = book.author_name?.slice(0, 3).join(', ') || unknownAuthor;
        const subjects = book.subject?.slice(0, 3).join(', ');
        const year = book.first_publish_year
          ? lang === 'fr'
            ? `Première publication en ${book.first_publish_year}`
            : lang === 'ar'
              ? `نُشر أول مرة عام ${book.first_publish_year}`
              : `First published ${book.first_publish_year}`
          : '';
        const editions = book.edition_count
          ? lang === 'fr'
            ? `${book.edition_count} éditions`
            : lang === 'ar'
              ? `${book.edition_count} طبعات`
              : `${book.edition_count} editions`
          : '';
        const desc = [authors, year, editions, subjects].filter(Boolean).join(' · ');
        const coverUrl = book.cover_i
          ? `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`
          : null;

        return {
          id: `book-${crypto.createHash('sha1').update(bookUrl).digest('hex').slice(0, 12)}`,
          title: book.title,
          description: cleanSnippet(desc, 220),
          url: bookUrl,
          domain: 'openlibrary.org',
          sourceName: lang === 'ar' ? 'المكتبة المفتوحة' : 'Open Library',
          sourceKind: 'openlibrary',
          category: 'books',
          imageUrl: coverUrl,
          publishedAt: book.first_publish_year
            ? `${book.first_publish_year}-01-01T00:00:00.000Z`
            : undefined,
          verificationStatus: 'verified',
          authorOrChannel: authors,
          relevanceScore: computeRelevance(query, query, book.title, desc, 34),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchStackExchangeResults(
  query: string,
  lang: Language
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3800);
  try {
    const url = new URL('https://api.stackexchange.com/2.3/search/advanced');
    url.searchParams.set('order', 'desc');
    url.searchParams.set('sort', 'relevance');
    url.searchParams.set('site', 'stackoverflow');
    url.searchParams.set('pagesize', '6');
    url.searchParams.set('q', query);

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`StackExchange HTTP ${res.status}`);
    const data = (await res.json()) as {
      items?: Array<{
        question_id: number;
        title?: string;
        link?: string;
        score?: number;
        answer_count?: number;
        is_answered?: boolean;
        tags?: string[];
        creation_date?: number;
        owner?: { display_name?: string };
      }>;
    };

    const mapped: SearchResultItem[] = (data.items ?? [])
      .map((item, idx): SearchResultItem | null => {
        const link = sanitizeHttpUrl(item.link);
        if (!item.title || !link) return null;
        const cleanTitle = cleanSnippet(item.title, 180);
        const tags = (item.tags ?? []).slice(0, 4).join(', ');
        const answersLabel =
          lang === 'ar' ? 'إجابة' : lang === 'fr' ? 'réponses' : 'answers';
        const votesLabel =
          lang === 'ar' ? 'تصويت' : lang === 'fr' ? 'votes' : 'score';
        const desc = [
          typeof item.answer_count === 'number' ? `${item.answer_count} ${answersLabel}` : '',
          typeof item.score === 'number' ? `${item.score} ${votesLabel}` : '',
          tags ? `Tags: ${tags}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return {
          id: `so-${item.question_id}`,
          title: cleanTitle,
          description: desc || cleanTitle,
          url: link,
          domain: 'stackoverflow.com',
          sourceName: 'Stack Overflow',
          sourceKind: 'stackexchange',
          category: 'technology',
          imageUrl: null,
          publishedAt: item.creation_date
            ? new Date(item.creation_date * 1000).toISOString()
            : undefined,
          verificationStatus: item.is_answered ? 'verified' : 'unverified',
          authorOrChannel: item.owner?.display_name,
          relevanceScore: computeRelevance(query, query, cleanTitle, desc, 38 - idx),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchGithubRepositories(
  query: string,
  lang: Language
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3800);
  try {
    const url = new URL('https://api.github.com/search/repositories');
    url.searchParams.set('q', query);
    url.searchParams.set('per_page', '5');
    url.searchParams.set('sort', 'stars');

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': SEARCH_USER_AGENT,
        Accept: 'application/vnd.github+json',
      },
    });
    if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
    const data = (await res.json()) as {
      items?: Array<{
        id: number;
        full_name?: string;
        html_url?: string;
        description?: string;
        stargazers_count?: number;
        language?: string;
        updated_at?: string;
        owner?: { login?: string; avatar_url?: string };
      }>;
    };

    const mapped: SearchResultItem[] = (data.items ?? [])
      .map((repo, idx): SearchResultItem | null => {
        const link = sanitizeHttpUrl(repo.html_url);
        if (!repo.full_name || !link) return null;
        const stars =
          typeof repo.stargazers_count === 'number'
            ? `★ ${repo.stargazers_count.toLocaleString('en-US')}`
            : '';
        const meta = [repo.language, stars].filter(Boolean).join(' · ');
        const desc = cleanSnippet(
          [repo.description, meta].filter(Boolean).join(' — ') ||
            (lang === 'ar' ? 'مستودع برمجي مفتوح المصدر على GitHub.' : 'Open-source repository on GitHub.'),
          240
        );
        return {
          id: `gh-${repo.id}`,
          title: repo.full_name,
          description: desc,
          url: link,
          domain: 'github.com',
          sourceName: 'GitHub',
          sourceKind: 'github',
          category: 'technology',
          imageUrl: null,
          publishedAt: repo.updated_at || undefined,
          verificationStatus: 'verified',
          authorOrChannel: repo.owner?.login,
          relevanceScore: computeRelevance(query, query, repo.full_name, desc, 36 - idx),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchNominatimPlaces(
  query: string,
  lang: Language
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3800);
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '4');

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': SEARCH_USER_AGENT,
        'Accept-Language': lang,
        Accept: 'application/json',
      },
    });
    if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
    const data = (await res.json()) as Array<{
      place_id: number;
      osm_type?: string;
      osm_id?: number;
      display_name?: string;
      name?: string;
      type?: string;
      category?: string;
      lat?: string;
      lon?: string;
    }>;

    const mapped: SearchResultItem[] = (Array.isArray(data) ? data : [])
      .map((place, idx): SearchResultItem | null => {
        if (!place.display_name) return null;
        const osmPath =
          place.osm_type && place.osm_id
            ? `https://www.openstreetmap.org/${place.osm_type}/${place.osm_id}`
            : `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=12/${place.lat}/${place.lon}`;
        const coords =
          place.lat && place.lon
            ? `${Number(place.lat).toFixed(3)}, ${Number(place.lon).toFixed(3)}`
            : '';
        const typeLabel = [place.category, place.type].filter(Boolean).join(' / ');
        const desc = cleanSnippet(
          [place.display_name, typeLabel, coords ? `(${coords})` : ''].filter(Boolean).join(' · '),
          240
        );
        const title = place.name || place.display_name.split(',')[0] || place.display_name;
        return {
          id: `osm-${place.place_id}`,
          title,
          description: desc,
          url: osmPath,
          domain: 'openstreetmap.org',
          sourceName:
            lang === 'ar'
              ? 'خريطة الشارع المفتوحة · الأماكن'
              : lang === 'fr'
                ? 'OpenStreetMap · Lieux'
                : 'OpenStreetMap · Places',
          sourceKind: 'nominatim',
          category: 'all',
          imageUrl: null,
          verificationStatus: 'verified',
          relevanceScore: computeRelevance(query, query, title, desc, 34 - idx * 2),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchGoogleNewsRssSearch(
  query: string,
  lang: Language
): Promise<SearchResultItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const localeCfg: Record<Language, { hl: string; gl: string; ceid: string }> = {
      en: { hl: 'en-US', gl: 'US', ceid: 'US:en' },
      fr: { hl: 'fr', gl: 'FR', ceid: 'FR:fr' },
      ar: { hl: 'ar', gl: 'EG', ceid: 'EG:ar' },
    };
    const cfg = localeCfg[lang];
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${cfg.hl}&gl=${cfg.gl}&ceid=${cfg.ceid}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': SEARCH_USER_AGENT,
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const doc = rssXmlParser.parse(xml) as {
      rss?: { channel?: { item?: unknown } };
    };
    const rawItems = doc?.rss?.channel?.item;
    const entries = Array.isArray(rawItems)
      ? (rawItems as Record<string, unknown>[])
      : rawItems
        ? [rawItems as Record<string, unknown>]
        : [];

    const results: SearchResultItem[] = [];
    for (const entry of entries.slice(0, 10)) {
      const rawTitle = typeof entry.title === 'string' ? entry.title : '';
      const link = sanitizeHttpUrl(entry.link);
      if (!rawTitle || !link) continue;

      const sourceObj = entry.source as Record<string, unknown> | string | undefined;
      const defaultNewsName =
        lang === 'fr'
          ? 'Actualités internationales'
          : lang === 'ar'
            ? 'أخبار دولية'
            : 'International News';
      const sourceName =
        typeof sourceObj === 'string'
          ? sourceObj
          : sourceObj && typeof sourceObj['#text'] === 'string'
            ? sourceObj['#text']
            : defaultNewsName;
      const sourceUrlAttr =
        sourceObj && typeof sourceObj === 'object' && typeof sourceObj['@_url'] === 'string'
          ? sourceObj['@_url']
          : '';
      const domain = sourceUrlAttr ? getDomain(sourceUrlAttr) : 'news.google.com';

      const cleanTitle = cleanSnippet(rawTitle.replace(/\s+-\s+[^-]+$/, ''), 180) || rawTitle;
      const desc = cleanSnippet(
        typeof entry.description === 'string' ? entry.description : cleanTitle,
        220
      );
      const pubStr = typeof entry.pubDate === 'string' ? entry.pubDate : '';
      const parsedTs = pubStr ? Date.parse(pubStr) : NaN;
      const publishedAt = Number.isNaN(parsedTs)
        ? new Date().toISOString()
        : new Date(parsedTs).toISOString();

      const candidate: SearchResultItem = {
        id: `gnews-rss-${crypto.createHash('sha1').update(link).digest('hex').slice(0, 12)}`,
        title: cleanTitle,
        description: desc || `${sourceName} — ${cleanTitle}`,
        url: link,
        domain,
        sourceName,
        sourceKind: 'news',
        category: 'news',
        imageUrl: null,
        publishedAt,
        verificationStatus: 'verified',
        relevanceScore: computeRelevance(query, query, cleanTitle, desc, 41),
      };

      if (!isIsraeliNewsItem(candidate)) {
        results.push(candidate);
      }
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}



function selectDiverseAiSources(items: SearchResultItem[], limit = 10): SearchResponse['allResultsForAi'] {
  const picked: SearchResultItem[] = [];
  const seenIds = new Set<string>();
  const countByKind = new Map<SearchSourceKind, number>();

  // Pass 1: up to 3 top results per distinct source kind for broad multi-source synthesis
  for (const item of items) {
    if (picked.length >= limit) break;
    const count = countByKind.get(item.sourceKind) ?? 0;
    if (count < 3) {
      picked.push(item);
      seenIds.add(item.id);
      countByKind.set(item.sourceKind, count + 1);
    }
  }

  // Pass 2: fill remaining slots by highest relevance
  for (const item of items) {
    if (picked.length >= limit) break;
    if (!seenIds.has(item.id)) {
      picked.push(item);
      seenIds.add(item.id);
    }
  }

  return picked.map((item, idx) => ({
    index: idx + 1,
    title: item.title,
    description: item.description,
    sourceName: item.sourceName,
    url: item.url,
  }));
}

export async function runGlobalSearch(params: {
  query: string;
  lang: Language;
  category: SearchCategory;
  sort: SortOrder;
  sourceFilter: 'all' | SearchSourceKind;
  verifiedOnly: boolean;
  page: number;
  pageSize: number;
}): Promise<SearchResponse> {
  const startedAt = Date.now();
  const { query, lang, category, sort, sourceFilter, verifiedOnly, page, pageSize } = params;
  const analysis = analyzeSearchQuery(query);
  const rawQ = analysis.rawQuery;
  const coreQ = analysis.coreQuery;

  const hasGoogleCse = Boolean(process.env.GOOGLE_CSE_API_KEY?.trim() && process.env.GOOGLE_CSE_CX?.trim());
  const csePageKey = hasGoogleCse && (sourceFilter === 'all' || sourceFilter === 'google') ? page : 1;
  const cacheKey = `${lang}|${category}|${sort}|${sourceFilter}|${verifiedOnly}|p${csePageKey}|${rawQ.toLowerCase()}`;

  const cachedPool = searchPoolCache.get(cacheKey);
  if (cachedPool && Date.now() - cachedPool.timestamp < SEARCH_TTL_MS) {
    const totalResults = cachedPool.allResults.length;
    const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const startIdx = (safePage - 1) * pageSize;
    return {
      query: rawQ,
      understoodQuery: cachedPool.understoodQuery,
      isLongQuestion: cachedPool.isLongQuestion,
      category,
      lang,
      page: safePage,
      pageSize,
      totalResults,
      totalPages,
      results: cachedPool.allResults.slice(startIdx, startIdx + pageSize),
      allResultsForAi: cachedPool.allResultsForAi,
      knowledgePanel: cachedPool.knowledgePanel,
      sourcesStatus: cachedPool.sourcesStatus,
      latencyMs: Date.now() - startedAt,
    };
  }

  const shouldGoogle = sourceFilter === 'all' || sourceFilter === 'google';
  const shouldNews =
    (sourceFilter === 'all' || sourceFilter === 'news') &&
    (category === 'all' ||
      category === 'news' ||
      category === 'science' ||
      category === 'technology' ||
      category === 'education');
  const shouldFacebook =
    sourceFilter === 'facebook' ||
    (sourceFilter === 'all' &&
      (category === 'all' ||
        category === 'news' ||
        category === 'science' ||
        category === 'technology' ||
        category === 'education'));
  const shouldOpenAlex =
    sourceFilter === 'openalex' ||
    (sourceFilter === 'all' &&
      (category === 'all' || category === 'science' || category === 'technology' || category === 'education'));
  const shouldCrossref =
    sourceFilter === 'crossref' ||
    (sourceFilter === 'all' &&
      (category === 'science' ||
        category === 'education' ||
        category === 'technology' ||
        (category === 'all' && (analysis.intents.science || analysis.intents.historyOrPerson || analysis.isLongQuestion))));
  const shouldBooks =
    sourceFilter === 'openlibrary' ||
    (sourceFilter === 'all' && (category === 'all' || category === 'books' || category === 'education'));
  const shouldGoogleBooks =
    sourceFilter === 'googlebooks' ||
    (sourceFilter === 'all' && (category === 'books' || category === 'education' || analysis.intents.books));
  const shouldStackExchange =
    sourceFilter === 'stackexchange' ||
    (sourceFilter === 'all' && (category === 'technology' || analysis.intents.programming));
  const shouldGithub =
    sourceFilter === 'github' ||
    (sourceFilter === 'all' && (category === 'technology' || analysis.intents.programming));
  const shouldNominatim =
    sourceFilter === 'nominatim' ||
    (sourceFilter === 'all' &&
      category === 'all' &&
      (analysis.intents.place ||
        (coreQ.split(/\s+/).length <= 2 &&
          !analysis.intents.programming &&
          !analysis.intents.historyOrPerson &&
          !analysis.intents.science &&
          !analysis.intents.books)));
  const shouldImages =
    sourceFilter === 'wikimedia' ||
    (sourceFilter === 'all' && (category === 'all' || category === 'images'));
  const shouldVideos =
    sourceFilter === 'youtube' ||
    (sourceFilter === 'all' &&
      (category === 'all' || category === 'videos' || category === 'science' || category === 'education'));

  const newsCatMap: Record<SearchCategory, string> = {
    all: 'all',
    news: 'all',
    images: 'all',
    videos: 'all',
    science: 'science',
    education: 'education',
    technology: 'technology',
    books: 'education',
  };

  async function runWithFullQueryFallback<T extends { ok: boolean; results: SearchResultItem[] }>(
    fetcher: (q: string) => Promise<T>,
    allowOrExpansion = false
  ): Promise<T> {
    const primary = await fetcher(rawQ);
    if (primary.results.length > 0) return primary;
    if (coreQ && coreQ !== rawQ) {
      const secondary = await fetcher(coreQ);
      if (secondary.results.length > 0) return secondary;
    }
    if (allowOrExpansion) {
      const terms = coreQ.split(/\s+/).filter((t) => t.length >= 2);
      if (terms.length >= 4) {
        const orQuery = terms.join(' OR ');
        const tertiary = await fetcher(orQuery);
        if (tertiary.results.length > 0) return tertiary;
      }
    }
    return primary;
  }

  async function runGoogleNewsWithFallback(): Promise<SearchResultItem[]> {
    const primary = await fetchGoogleNewsRssSearch(rawQ, lang);
    if (primary.length > 0) return primary;
    if (coreQ && coreQ !== rawQ) {
      const secondary = await fetchGoogleNewsRssSearch(coreQ, lang);
      if (secondary.length > 0) return secondary;
    }
    const terms = coreQ.split(/\s+/).filter((t) => t.length >= 2);
    if (terms.length >= 4) {
      const tertiary = await fetchGoogleNewsRssSearch(terms.join(' OR '), lang);
      if (tertiary.length > 0) return tertiary;
    }
    return primary;
  }

  const [
    googleRes,
    googleBooksRes,
    newsRes,
    fbRes,
    googleNewsRss,
    openAlexRes,
    crossrefRes,
    booksRes,
    stackRes,
    githubRes,
    nominatimRes,
    commonsRes,
    videoRes,
  ] = await Promise.all([
    shouldGoogle
      ? fetchGoogleCustomSearch(rawQ, lang, category, csePageKey)
      : Promise.resolve({
          status: 'unconfigured' as const,
          message: undefined as string | undefined,
          results: [],
        }),
    shouldGoogleBooks
      ? runWithFullQueryFallback((q) => fetchGoogleBooks(q, lang))
      : Promise.resolve({ ok: true, results: [] }),
    shouldNews
      ? getNewsArticles({ lang, category: newsCatMap[category], query: rawQ })
      : Promise.resolve({
          articles: [],
          status: 'ok' as const,
          fetchedAt: new Date().toISOString(),
          sourcesQueried: 0,
          sourcesSucceeded: 0,
        }),
    shouldFacebook
      ? fetchFacebookPageNews(lang, rawQ)
      : Promise.resolve({
          status: 'unconfigured' as const,
          message: undefined as string | undefined,
          articles: [],
        }),
    shouldNews ? runGoogleNewsWithFallback() : Promise.resolve([]),
    shouldOpenAlex
      ? runWithFullQueryFallback((q) => fetchOpenAlexWorks(q, category, lang), true)
      : Promise.resolve({ ok: true, results: [] }),
    shouldCrossref
      ? runWithFullQueryFallback((q) => fetchCrossrefWorks(q, category, lang))
      : Promise.resolve({ ok: true, results: [] }),
    shouldBooks
      ? runWithFullQueryFallback((q) => fetchOpenLibraryBooks(q, lang), true)
      : Promise.resolve({ ok: true, results: [] }),
    shouldStackExchange
      ? runWithFullQueryFallback((q) => fetchStackExchangeResults(q, lang))
      : Promise.resolve({ ok: true, results: [] }),
    shouldGithub
      ? runWithFullQueryFallback((q) => fetchGithubRepositories(q, lang), true)
      : Promise.resolve({ ok: true, results: [] }),
    shouldNominatim
      ? runWithFullQueryFallback((q) => fetchNominatimPlaces(q, lang))
      : Promise.resolve({ ok: true, results: [] }),
    shouldImages
      ? runWithFullQueryFallback((q) => fetchWikimediaImages(q, lang), true)
      : Promise.resolve({ ok: true, results: [] }),
    shouldVideos
      ? getVideos({ lang, category: 'all', query: rawQ })
      : Promise.resolve({
          videos: [],
          status: 'ok' as const,
          fetchedAt: new Date().toISOString(),
        }),
  ]);

  const rssNewsMapped: SearchResultItem[] = newsRes.articles
    .filter((a) => a.sourceDomain !== 'facebook.com')
    .map((a) => ({
      id: `news-${a.id}`,
      title: a.title,
      description: a.summary,
      url: a.sourceUrl,
      domain: a.sourceDomain,
      sourceName: a.sourceName,
      sourceKind: 'news',
      category:
        a.category === 'science'
          ? 'science'
          : a.category === 'technology'
            ? 'technology'
            : a.category === 'education'
              ? 'education'
              : 'news',
      imageUrl: a.imageUrl,
      publishedAt: a.publishedAt,
      verificationStatus: a.verificationStatus,
      relevanceScore: computeRelevance(rawQ, coreQ, a.title, a.summary, 40),
    }));

  const facebookMapped: SearchResultItem[] = fbRes.articles.map((a) => ({
    id: `fb-${a.id}`,
    title: a.title,
    description: a.summary,
    url: a.sourceUrl,
    domain: 'facebook.com',
    sourceName: a.sourceName,
    sourceKind: 'facebook',
    category: a.category === 'science' ? 'science' : 'news',
    imageUrl: a.imageUrl,
    publishedAt: a.publishedAt,
    verificationStatus: 'unverified',
    relevanceScore: computeRelevance(rawQ, coreQ, a.title, a.summary, 36),
  }));

  const newsMapped: SearchResultItem[] = [...rssNewsMapped, ...googleNewsRss];

  const videoMapped: SearchResultItem[] = videoRes.videos.map((v) => ({
    id: `vid-${v.id}`,
    title: v.title,
    description: v.description,
    url: v.sourceUrl,
    domain: 'youtube.com',
    sourceName: lang === 'ar' ? `يوتيوب · ${v.channelName}` : `YouTube · ${v.channelName}`,
    sourceKind: 'youtube',
    category: 'videos',
    imageUrl: v.thumbnailUrl,
    publishedAt: v.publishedAt,
    verificationStatus: 'verified',
    authorOrChannel: v.channelName,
    youtubeId: v.youtubeId,
    relevanceScore: computeRelevance(rawQ, coreQ, v.title, v.description, 32),
  }));

  // Intent-aware score adjustments for richer global ranking
  const boostItem = (item: SearchResultItem): SearchResultItem => {
    let bonus = 0;
    if (analysis.intents.programming && (item.sourceKind === 'stackexchange' || item.sourceKind === 'github')) {
      bonus += 14;
    }
    if (analysis.intents.science && (item.sourceKind === 'openalex' || item.sourceKind === 'crossref')) {
      bonus += 10;
    }
    if (
      analysis.intents.historyOrPerson &&
      (item.sourceKind === 'google' ||
        item.sourceKind === 'openlibrary' ||
        item.sourceKind === 'googlebooks' ||
        item.sourceKind === 'openalex')
    ) {
      bonus += 10;
    }
    if (analysis.intents.place && item.sourceKind === 'nominatim') {
      bonus += 14;
    } else if (!analysis.intents.place && item.sourceKind === 'nominatim') {
      bonus -= 12;
    }
    if (analysis.intents.books && (item.sourceKind === 'openlibrary' || item.sourceKind === 'googlebooks')) {
      bonus += 12;
    }
    if (analysis.intents.news && item.sourceKind === 'news') {
      bonus += 10;
    }
    return bonus !== 0 ? { ...item, relevanceScore: item.relevanceScore + bonus } : item;
  };

  let pool: SearchResultItem[] = [];
  if (sourceFilter === 'facebook') {
    pool = [...facebookMapped];
  } else if (sourceFilter === 'stackexchange') {
    pool = [...stackRes.results];
  } else if (sourceFilter === 'github') {
    pool = [...githubRes.results];
  } else if (sourceFilter === 'crossref') {
    pool = [...crossrefRes.results];
  } else if (sourceFilter === 'nominatim') {
    pool = [...nominatimRes.results];
  } else if (sourceFilter === 'googlebooks') {
    pool = [...googleBooksRes.results];
  } else if (category === 'images') {
    pool = [...googleRes.results, ...commonsRes.results];
  } else if (category === 'videos') {
    pool = [...videoMapped, ...googleRes.results];
  } else if (category === 'books') {
    pool = [...googleBooksRes.results, ...booksRes.results, ...googleRes.results];
  } else if (category === 'news') {
    pool = [...newsMapped, ...facebookMapped, ...googleRes.results];
  } else if (category === 'science' || category === 'technology' || category === 'education') {
    pool = [
      ...openAlexRes.results,
      ...crossrefRes.results,
      ...stackRes.results,
      ...githubRes.results,
      ...googleRes.results,
      ...newsMapped,
      ...facebookMapped,
      ...videoMapped,
      ...(category === 'education' ? [...googleBooksRes.results, ...booksRes.results] : []),
    ];
  } else {
    pool = [
      ...googleRes.results,
      ...stackRes.results,
      ...githubRes.results,
      ...nominatimRes.results,
      ...newsMapped,
      ...facebookMapped,
      ...openAlexRes.results,
      ...crossrefRes.results,
      ...googleBooksRes.results,
      ...booksRes.results,
      ...videoMapped,
    ];
  }

  if (sourceFilter !== 'all') {
    pool = pool.filter((r) => r.sourceKind === sourceFilter);
  }
  if (verifiedOnly) {
    pool = pool.filter((r) => r.verificationStatus === 'verified');
  }

  // Exclude Wikipedia/Wikidata/Wikinews domains and Israeli news sources
  pool = pool.filter((r) => {
    const dom = r.domain.toLowerCase();
    if (
      dom === 'wikipedia.org' ||
      dom.endsWith('.wikipedia.org') ||
      dom === 'wikidata.org' ||
      dom.endsWith('.wikidata.org') ||
      dom === 'wikinews.org' ||
      dom.endsWith('.wikinews.org')
    ) {
      return false;
    }
    if (r.sourceKind === 'news' || r.sourceKind === 'facebook' || r.category === 'news') {
      return !isIsraeliNewsItem(r);
    }
    if (r.sourceKind === 'google' && (dom.endsWith('.il') || isIsraeliNewsItem(r))) {
      return false;
    }
    return true;
  });

  pool = pool.map(boostItem);

  // Deduplicate by normalized URL AND normalized title+domain
  const seenUrls = new Set<string>();
  const seenTitleDomain = new Set<string>();
  const deduped: SearchResultItem[] = [];
  for (const item of pool) {
    const normUrl = normalizeUrlForDedupe(item.url);
    const titleKey = `${item.domain.toLowerCase()}::${normalizeTitleKey(item.title)}`;
    if (seenUrls.has(normUrl) || seenTitleDomain.has(titleKey)) continue;
    seenUrls.add(normUrl);
    seenTitleDomain.add(titleKey);
    deduped.push(item);
  }

  // Sort by relevance or newest
  deduped.sort((a, b) => {
    if (sort === 'newest') {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      if (tb !== ta) return tb - ta;
    }
    return b.relevanceScore - a.relevanceScore;
  });

  const sourcesStatus: SearchSourcesStatus = {
    google: googleRes.status,
    googleMessage: googleRes.message,
    ...(shouldGoogleBooks ? { googlebooks: googleBooksRes.ok ? 'ok' : 'unavailable' } : {}),
    news: newsRes.status === 'unavailable' && newsMapped.length === 0 ? 'unavailable' : 'ok',
    facebook: fbRes.status,
    facebookMessage: fbRes.message,
    openalex: openAlexRes.ok ? 'ok' : 'unavailable',
    ...(shouldCrossref ? { crossref: crossrefRes.ok ? 'ok' : 'unavailable' } : {}),
    openlibrary: booksRes.ok ? 'ok' : 'unavailable',
    ...(shouldStackExchange ? { stackexchange: stackRes.ok ? 'ok' : 'unavailable' } : {}),
    ...(shouldGithub ? { github: githubRes.ok ? 'ok' : 'unavailable' } : {}),
    ...(shouldNominatim ? { nominatim: nominatimRes.ok ? 'ok' : 'unavailable' } : {}),
    ...(shouldImages ? { wikimedia: commonsRes.ok ? 'ok' : 'unavailable' } : {}),
    videos: videoRes.status === 'unavailable' && videoRes.videos.length === 0 ? 'unavailable' : 'ok',
  };

  // Build Knowledge Panel from verified non-Wikipedia primary sources + media
  let knowledgePanel: KnowledgePanelData | null = null;
  const topCandidate =
    deduped.find((r) => r.sourceKind !== 'wikimedia' && r.sourceKind !== 'youtube') ?? deduped[0];

  if (topCandidate) {
    const factLabels =
      lang === 'fr'
        ? { source: 'Source', domain: 'Domaine', author: 'Auteur / Éditeur', published: 'Publication' }
        : lang === 'ar'
          ? { source: 'المصدر', domain: 'النطاق', author: 'المؤلف / الناشر', published: 'تاريخ النشر' }
          : { source: 'Source', domain: 'Domain', author: 'Author / Publisher', published: 'Published' };

    const facts: KnowledgePanelFact[] = [
      { label: factLabels.source, value: topCandidate.sourceName },
      { label: factLabels.domain, value: topCandidate.domain },
    ];
    if (topCandidate.authorOrChannel) {
      facts.push({ label: factLabels.author, value: topCandidate.authorOrChannel });
    }
    if (topCandidate.publishedAt) {
      facts.push({ label: factLabels.published, value: topCandidate.publishedAt.slice(0, 10) });
    }

    const panelImages = commonsRes.results.slice(0, 4).map((img) => ({
      title: img.title,
      imageUrl: img.imageUrl || '',
      pageUrl: img.url,
      sourceName: img.sourceName,
    }));

    const relatedArticles = deduped
      .filter((r) => r.id !== topCandidate.id && r.sourceKind !== 'wikimedia' && r.sourceKind !== 'youtube')
      .slice(0, 5)
      .map((r) => ({
        title: r.title,
        description: r.description,
        url: r.url,
        sourceName: r.sourceName,
      }));

    knowledgePanel = {
      title: topCandidate.title,
      subtitle: topCandidate.authorOrChannel || topCandidate.domain,
      summary: topCandidate.description,
      imageUrl: topCandidate.imageUrl || panelImages[0]?.imageUrl || null,
      sourceUrl: topCandidate.url,
      sourceLabel: topCandidate.sourceName,
      language: lang,
      facts,
      relatedArticles,
      relatedVideos: videoRes.videos.slice(0, 3),
      images: panelImages,
    };
  }

  const allResultsForAi = selectDiverseAiSources(deduped, 10);

  if (deduped.length > 0) {
    setBoundedCache(
      searchPoolCache,
      cacheKey,
      {
        timestamp: Date.now(),
        query: rawQ,
        understoodQuery: coreQ,
        isLongQuestion: analysis.isLongQuestion,
        category,
        lang,
        allResults: deduped,
        allResultsForAi,
        knowledgePanel,
        sourcesStatus,
      },
      MAX_SEARCH_CACHE
    );
  }

  const totalResults = deduped.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedResults = deduped.slice(startIdx, startIdx + pageSize);

  return {
    query: rawQ,
    understoodQuery: coreQ,
    isLongQuestion: analysis.isLongQuestion,
    category,
    lang,
    page: safePage,
    pageSize,
    totalResults,
    totalPages,
    results: pagedResults,
    allResultsForAi,
    knowledgePanel,
    sourcesStatus,
    latencyMs: Date.now() - startedAt,
  };
}
