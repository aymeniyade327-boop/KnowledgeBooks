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
import { fetchWithRetry } from './fetch-retry.ts';
import { fetchOpenAlexAutocompleteSuggestions, fetchOpenAlexWorks } from './openalex.ts';
import { fetchOxfordAcademicResults, translateQueryKeywordsForOxford } from './oxford.ts';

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

function isRealEnvSecret(raw: string | undefined): string {
  const val = raw?.trim() ?? '';
  if (!val) return '';
  if (/^(MY_|YOUR_|REPLACE_|CHANGE_ME|<)/i.test(val)) return '';
  return val;
}

function isSafeExternalEndpoint(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host === '169.254.169.254' ||
      host.endsWith('.internal') ||
      host.endsWith('.local') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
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
    const dropParams = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'fbclid',
      'gclid',
    ];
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

function extractYoutubeIdFromUrl(rawUrl: string): string | undefined {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts') && parts[1]) return parts[1];
    }
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) return id;
    }
  } catch {
    // Ignore parse error
  }
  return undefined;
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
    /\b(science|physics|chemistry|biology|astronomy|quantum|space|planet|dna|gene|climate|energy|math|mathematics|theorem|research|study|medicine|health|oxford|thesis|paper|academic|journal)\b/i.test(
      lower
    ) ||
    /(علوم|علم|فيزياء|كيمياء|أحياء|فلك|فضاء|كمومية|نسبية|جينات|طاقة|رياضيات|نظرية|بحث علمي|أكاديمي|جامعة|أطروحة|طب|صحة|مناخ|science|physique|chimie|biologie|astronomie|quantique|énergie|climat|recherche|université|thèse)/i.test(
      lower
    );

  const books =
    /\b(book|books|novel|author|literature|isbn|edition|read|biography|monograph)\b/i.test(lower) ||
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

  try {
    const openLibUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=3&fields=key,title,author_name`;
    const crossrefUrl = `https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=3&select=DOI,title,URL,container-title`;

    const [oaItems, olRes, crRes] = await Promise.all([
      fetchOpenAlexAutocompleteSuggestions(q).catch(() => []),
      fetchWithRetry(openLibUrl, {
        headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
        timeoutMs: 2800,
        maxRetries: 0,
      }).catch(() => null),
      fetchWithRetry(crossrefUrl, {
        headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
        timeoutMs: 2800,
        maxRetries: 0,
      }).catch(() => null),
    ]);

    const suggestions: SuggestResponse['suggestions'] = [];
    const seenTitles = new Set<string>();

    for (const item of oaItems) {
      const key = item.title.toLowerCase();
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
      suggestions.push(item);
      if (suggestions.length >= 6) break;
    }

    if (suggestions.length < 6 && olRes && olRes.ok && olRes.response) {
      const olData = (await olRes.response.json()) as {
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

    if (suggestions.length < 6 && crRes && crRes.ok && crRes.response) {
      const crData = (await crRes.response.json()) as {
        message?: { items?: Array<{ title?: string[]; URL?: string; DOI?: string; 'container-title'?: string[] }> };
      };
      for (const work of crData.message?.items ?? []) {
        const title = cleanSnippet(work.title?.[0] || '', 110);
        const url = sanitizeHttpUrl(work.URL || (work.DOI ? `https://doi.org/${work.DOI}` : ''));
        if (!title || !url) continue;
        const key = title.toLowerCase();
        if (seenTitles.has(key)) continue;
        seenTitles.add(key);
        suggestions.push({
          title,
          description: cleanSnippet(work['container-title']?.[0] || 'Crossref', 90),
          url,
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
  }
}

async function fetchBraveSearch(
  query: string,
  lang: Language,
  category: SearchCategory,
  page = 1
): Promise<{
  status: 'ok' | 'unconfigured' | 'rate_limited' | 'unavailable' | 'error';
  message?: string;
  results: SearchResultItem[];
}> {
  const apiKey = isRealEnvSecret(process.env.BRAVE_SEARCH_API_KEY);
  if (!apiKey) {
    return {
      status: 'unconfigured',
      message:
        lang === 'fr'
          ? 'Brave Search API n’est pas configuré sur ce serveur (BRAVE_SEARCH_API_KEY).'
          : lang === 'ar'
            ? 'محرك Brave Search API غير مفعّل على الخادم حالياً (يتطلب BRAVE_SEARCH_API_KEY).'
            : 'Brave Search API is not configured on this server (requires BRAVE_SEARCH_API_KEY).',
      results: [],
    };
  }

  let endpointPath = 'https://api.search.brave.com/res/v1/web/search';
  if (category === 'images') endpointPath = 'https://api.search.brave.com/res/v1/images/search';
  else if (category === 'videos') endpointPath = 'https://api.search.brave.com/res/v1/videos/search';
  else if (category === 'news') endpointPath = 'https://api.search.brave.com/res/v1/news/search';

  const endpoint = new URL(endpointPath);
  let effectiveQuery = query;
  if (category === 'academic' || category === 'science') effectiveQuery = `${query} research study`;
  else if (category === 'programming') effectiveQuery = `${query} programming documentation`;
  else if (category === 'books') effectiveQuery = `${query} book`;
  else if (category === 'education') effectiveQuery = `${query} education`;
  else if (category === 'technology') effectiveQuery = `${query} technology`;

  endpoint.searchParams.set('q', effectiveQuery);
  endpoint.searchParams.set('count', '12');
  endpoint.searchParams.set('offset', String(Math.max(0, Math.min(9, page - 1))));
  endpoint.searchParams.set('safesearch', 'moderate');
  endpoint.searchParams.set('search_lang', lang);

  const res = await fetchWithRetry(endpoint.toString(), {
    headers: {
      'Accept': 'application/json',
      'Accept-Encoding': 'gzip',
      'X-Subscription-Token': apiKey,
      'User-Agent': SEARCH_USER_AGENT,
    },
    timeoutMs: 4500,
    maxRetries: 2,
  });

  if (!res.ok || !res.response) {
    if (res.rateLimited || res.status === 429) {
      return {
        status: 'rate_limited',
        message:
          lang === 'fr'
            ? 'Brave Search API a atteint sa limite de requêtes (HTTP 429).'
            : lang === 'ar'
              ? 'بلغت واجهة Brave Search API الحد الأقصى للطلبات مؤقتاً (HTTP 429).'
              : 'Brave Search API rate limit reached (HTTP 429).',
        results: [],
      };
    }
    if (res.status === 401 || res.status === 403) {
      return {
        status: 'error',
        message:
          lang === 'fr'
            ? 'Clé Brave Search API invalide ou non autorisée.'
            : lang === 'ar'
              ? 'مفتاح Brave Search API غير صالح أو غير مصرح به على الخادم.'
              : 'Brave Search API key was rejected (HTTP 401/403).',
        results: [],
      };
    }
    return {
      status: 'unavailable',
      message:
        lang === 'fr'
          ? 'Brave Search API est momentanément indisponible.'
          : lang === 'ar'
            ? 'تعذّر الوصول إلى Brave Search API مؤقتاً.'
            : 'Brave Search API is temporarily unavailable.',
      results: [],
    };
  }

  try {
    const json = (await res.response.json()) as {
      web?: {
        results?: Array<{
          title?: string;
          url?: string;
          description?: string;
          age?: string;
          page_age?: string;
          thumbnail?: { src?: string };
        }>;
      };
      results?: Array<{
        title?: string;
        url?: string;
        description?: string;
        age?: string;
        page_age?: string;
        thumbnail?: { src?: string };
        properties?: { url?: string };
        meta_url?: { hostname?: string };
      }>;
    };

    const rawList =
      category === 'web' ||
      category === 'all' ||
      category === 'academic' ||
      category === 'programming' ||
      category === 'books' ||
      category === 'science' ||
      category === 'education' ||
      category === 'technology'
        ? json.web?.results ?? json.results ?? []
        : json.results ?? [];

    const mapped: SearchResultItem[] = rawList
      .map((item, idx): SearchResultItem | null => {
        const targetUrl = sanitizeHttpUrl(
          category === 'images' ? (item as { properties?: { url?: string } }).properties?.url || item.url : item.url
        );
        if (!targetUrl || !item.title) return null;
        const domain = getDomain(targetUrl);
        const imageUrl = sanitizeHttpUrl(
          category === 'images'
            ? item.url || item.thumbnail?.src
            : item.thumbnail?.src
        );
        const rawDate = item.page_age || item.age;
        const parsedDate =
          rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate).toISOString() : undefined;
        const desc = cleanSnippet(item.description || item.title, 250);
        const youtubeId = extractYoutubeIdFromUrl(targetUrl);

        return {
          id: `brave-${crypto.createHash('sha1').update(targetUrl).digest('hex').slice(0, 12)}`,
          title: cleanSnippet(item.title, 180),
          description: desc || item.title,
          url: targetUrl,
          domain,
          sourceName: `Brave Search · ${domain}`,
          sourceKind: 'brave',
          category: youtubeId ? 'videos' : category === 'all' ? 'web' : category,
          imageUrl,
          publishedAt: parsedDate,
          verificationStatus: 'verified',
          youtubeId,
          relevanceScore: computeRelevance(query, query, item.title, desc, 47 - idx),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { status: 'ok', results: mapped };
  } catch {
    return {
      status: 'unavailable',
      message: 'Failed to parse Brave Search API response.',
      results: [],
    };
  }
}

async function fetchSearXNG(
  query: string,
  lang: Language,
  category: SearchCategory,
  page = 1
): Promise<{
  status: 'ok' | 'unconfigured' | 'rate_limited' | 'unavailable' | 'error';
  message?: string;
  results: SearchResultItem[];
}> {
  const candidates = [
    process.env.SEARXNG_URL,
    ...(process.env.SEARXNG_URLS ? process.env.SEARXNG_URLS.split(',') : []),
  ]
    .map((u) => isRealEnvSecret(u).replace(/\/+$/, ''))
    .filter((u) => Boolean(u) && isSafeExternalEndpoint(u));

  const uniqueInstances = Array.from(new Set(candidates));
  if (uniqueInstances.length === 0) {
    return {
      status: 'unconfigured',
      message:
        lang === 'fr'
          ? 'Aucune instance SearXNG JSON n’est configurée sur ce serveur (SEARXNG_URL).'
          : lang === 'ar'
            ? 'لا يوجد خادم SearXNG مفعّل بصيغة JSON على الخادم حالياً (يتطلب SEARXNG_URL).'
            : 'No JSON-enabled SearXNG instance is configured on this server (requires SEARXNG_URL).',
      results: [],
    };
  }

  const catMap: Partial<Record<SearchCategory, string>> = {
    images: 'images',
    videos: 'videos',
    news: 'news',
    science: 'science',
    academic: 'science',
    programming: 'it',
    technology: 'it',
  };

  let lastStatus: 'rate_limited' | 'unavailable' | 'error' = 'unavailable';

  for (const baseUrl of uniqueInstances.slice(0, 3)) {
    const endpoint = new URL(`${baseUrl}/search`);
    endpoint.searchParams.set('q', query);
    endpoint.searchParams.set('format', 'json');
    endpoint.searchParams.set('language', lang);
    endpoint.searchParams.set('pageno', String(Math.max(1, page)));
    endpoint.searchParams.set('safesearch', '1');
    if (catMap[category]) {
      endpoint.searchParams.set('categories', catMap[category]!);
    }

    const res = await fetchWithRetry(endpoint.toString(), {
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
      timeoutMs: 4200,
      maxRetries: 1,
    });

    if (!res.ok || !res.response) {
      if (res.rateLimited || res.status === 429) lastStatus = 'rate_limited';
      else if (res.status === 403) lastStatus = 'error';
      continue;
    }

    try {
      const json = (await res.response.json()) as {
        results?: Array<{
          url?: string;
          title?: string;
          content?: string;
          engine?: string;
          engines?: string[];
          publishedDate?: string;
          img_src?: string;
          thumbnail?: string;
        }>;
      };

      const mapped: SearchResultItem[] = (json.results ?? [])
        .slice(0, 15)
        .map((item, idx): SearchResultItem | null => {
          const targetUrl = sanitizeHttpUrl(item.url);
          if (!targetUrl || !item.title) return null;
          const domain = getDomain(targetUrl);
          const engineLabel = item.engine || item.engines?.[0] || domain;
          const parsedDate =
            item.publishedDate && !Number.isNaN(Date.parse(item.publishedDate))
              ? new Date(item.publishedDate).toISOString()
              : undefined;
          const desc = cleanSnippet(item.content || item.title, 250);
          const imageUrl = sanitizeHttpUrl(item.img_src || item.thumbnail);
          const youtubeId = extractYoutubeIdFromUrl(targetUrl);

          return {
            id: `searx-${crypto.createHash('sha1').update(targetUrl).digest('hex').slice(0, 12)}`,
            title: cleanSnippet(item.title, 180),
            description: desc || item.title,
            url: targetUrl,
            domain,
            sourceName: `SearXNG · ${engineLabel}`,
            sourceKind: 'searxng',
            category: youtubeId ? 'videos' : category === 'all' ? 'web' : category,
            imageUrl,
            publishedAt: parsedDate,
            verificationStatus: 'verified',
            youtubeId,
            relevanceScore: computeRelevance(query, query, item.title, desc, 43 - idx),
          };
        })
        .filter((x): x is SearchResultItem => x !== null);

      return { status: 'ok', results: mapped };
    } catch {
      lastStatus = 'unavailable';
    }
  }

  return {
    status: lastStatus,
    message:
      lastStatus === 'rate_limited'
        ? 'Configured SearXNG instance is temporarily rate-limited.'
        : 'Configured SearXNG instance did not return valid JSON results.',
    results: [],
  };
}

async function fetchWikimediaImages(
  query: string,
  lang: Language
): Promise<{
  ok: boolean;
  results: SearchResultItem[];
}> {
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

  const res = await fetchWithRetry(url.toString(), {
    headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
    timeoutMs: 4500,
    maxRetries: 1,
  });
  if (!res.ok || !res.response) return { ok: false, results: [] };

  try {
    const data = (await res.response.json()) as {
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
  }
}

async function fetchGoogleCustomSearch(
  query: string,
  lang: Language,
  category: SearchCategory,
  page = 1
): Promise<{
  status: 'ok' | 'unconfigured' | 'rate_limited' | 'error';
  message?: string;
  results: SearchResultItem[];
}> {
  const apiKey =
    isRealEnvSecret(process.env.GOOGLE_API_KEY) || isRealEnvSecret(process.env.GOOGLE_CSE_API_KEY);
  const cx =
    isRealEnvSecret(process.env.GOOGLE_CSE_ID) || isRealEnvSecret(process.env.GOOGLE_CSE_CX);

  if (!apiKey || !cx) {
    const missingDesc = !apiKey && !cx
      ? 'GOOGLE_API_KEY & GOOGLE_CSE_ID'
      : !apiKey
        ? 'GOOGLE_API_KEY'
        : 'GOOGLE_CSE_ID';
    return {
      status: 'unconfigured',
      message:
        lang === 'fr'
          ? `Google Programmable Search Engine n’est pas configuré (${missingDesc}).`
          : lang === 'ar'
            ? `محرك بحث جوجل المخصص غير مفعّل على الخادم (${missingDesc}).`
            : `Google Programmable Search Engine is not configured (${missingDesc}).`,
      results: [],
    };
  }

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
  } else if (category === 'science' || category === 'academic') {
    effectiveQuery = `${query} science research`;
  } else if (category === 'education') {
    effectiveQuery = `${query} education`;
  } else if (category === 'technology' || category === 'programming') {
    effectiveQuery = `${query} technology programming`;
  } else if (category === 'books') {
    effectiveQuery = `${query} book`;
  } else if (category === 'videos') {
    effectiveQuery = `${query} video documentary`;
  }
  endpoint.searchParams.set('q', effectiveQuery);

  const res = await fetchWithRetry(endpoint.toString(), {
    headers: { Accept: 'application/json' },
    timeoutMs: 4500,
    maxRetries: 1,
  });

  if (!res.ok || !res.response) {
    if (res.rateLimited || res.status === 429) {
      return {
        status: 'rate_limited',
        message:
          lang === 'fr'
            ? 'Google Custom Search a atteint le quota quotidien (HTTP 429).'
            : lang === 'ar'
              ? 'تم بلوغ حد الحصة اليومية لبحث جوجل المخصص (HTTP 429).'
              : 'Google Custom Search quota exceeded (HTTP 429).',
        results: [],
      };
    }
    return {
      status: 'error',
      message: res.timedOut
        ? lang === 'fr'
          ? 'La requête Google Programmable Search a expiré.'
          : lang === 'ar'
            ? 'انتهت مهلة طلب بحث جوجل المخصص.'
            : 'Google Programmable Search request timed out.'
        : lang === 'fr'
          ? `Google Programmable Search a renvoyé le code HTTP ${res.status || 'network'}.`
          : lang === 'ar'
            ? `أرجع بحث جوجل المخصص رمز الحالة HTTP ${res.status || 'network'}.`
            : `Google Programmable Search returned HTTP ${res.status || 'network'}.`,
      results: [],
    };
  }

  try {
    const json = (await res.response.json()) as {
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
        const parsedDate =
          rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate).toISOString() : undefined;
        const description = cleanSnippet(item.snippet || item.title, 250);
        const youtubeId = extractYoutubeIdFromUrl(safeUrl);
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
          category: category === 'all' ? 'web' : category,
          imageUrl,
          publishedAt: parsedDate,
          verificationStatus: 'verified',
          youtubeId,
          relevanceScore: computeRelevance(query, query, item.title, description, 48 - idx),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { status: 'ok', results };
  } catch {
    return {
      status: 'error',
      message: 'Failed to parse Google Programmable Search JSON response.',
      results: [],
    };
  }
}

async function fetchGoogleBooks(
  query: string,
  lang: Language
): Promise<{ status: 'ok' | 'rate_limited' | 'unavailable'; results: SearchResultItem[] }> {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', query);
  url.searchParams.set('maxResults', '8');
  url.searchParams.set('printType', 'books');
  const apiKey =
    isRealEnvSecret(process.env.GOOGLE_BOOKS_API_KEY) ||
    isRealEnvSecret(process.env.GOOGLE_API_KEY) ||
    isRealEnvSecret(process.env.GOOGLE_CSE_API_KEY);
  if (apiKey) {
    url.searchParams.set('key', apiKey);
  }

  const res = await fetchWithRetry(url.toString(), {
    headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
    timeoutMs: 4200,
    maxRetries: 1,
  });
  if (!res.ok || !res.response) {
    return {
      status: res.rateLimited ? 'rate_limited' : 'unavailable',
      results: [],
    };
  }

  try {
    const data = (await res.response.json()) as {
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

    return { status: 'ok', results: mapped };
  } catch {
    return { status: 'unavailable', results: [] };
  }
}

async function fetchCrossrefWorks(
  query: string,
  category: SearchCategory,
  lang: Language
): Promise<{ status: 'ok' | 'rate_limited' | 'unavailable'; results: SearchResultItem[] }> {
  const candidates = await translateQueryKeywordsForOxford(query, lang);

  for (const candidateQ of candidates) {
    const url = new URL('https://api.crossref.org/works');
    url.searchParams.set('query', candidateQ);
    url.searchParams.set('rows', '8');
    url.searchParams.set(
      'select',
      'DOI,title,author,published-print,published-online,created,container-title,publisher,URL,type'
    );

    const res = await fetchWithRetry(url.toString(), {
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
      timeoutMs: 4500,
      maxRetries: 2,
    });

    if (!res.ok || !res.response) {
      if (res.rateLimited) return { status: 'rate_limited', results: [] };
      continue;
    }

    try {
      const data = (await res.response.json()) as {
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
          const link = sanitizeHttpUrl(
            item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : undefined)
          );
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
            category:
              category === 'technology' || category === 'science' ? category : 'academic',
            imageUrl: null,
            publishedAt,
            verificationStatus: 'verified',
            authorOrChannel: authors || item.publisher,
            relevanceScore: computeRelevance(query, candidateQ, title, desc, 35 - idx),
          };
        })
        .filter((x): x is SearchResultItem => x !== null);

      if (mapped.length > 0 || candidateQ === candidates[candidates.length - 1]) {
        return { status: 'ok', results: mapped };
      }
    } catch {
      continue;
    }
  }

  return { status: 'unavailable', results: [] };
}

async function fetchOpenLibraryBooks(
  query: string,
  lang: Language
): Promise<{ status: 'ok' | 'rate_limited' | 'unavailable'; results: SearchResultItem[] }> {
  const candidates = await translateQueryKeywordsForOxford(query, lang);

  for (const candidateQ of candidates) {
    const url = new URL('https://openlibrary.org/search.json');
    url.searchParams.set('q', candidateQ);
    url.searchParams.set('limit', '10');
    url.searchParams.set('fields', 'key,title,author_name,first_publish_year,cover_i,subject,edition_count');

    const res = await fetchWithRetry(url.toString(), {
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
      timeoutMs: 4500,
      maxRetries: 2,
    });

    if (!res.ok || !res.response) {
      if (res.rateLimited) return { status: 'rate_limited', results: [] };
      continue;
    }

    try {
      const json = (await res.response.json()) as {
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
            relevanceScore: computeRelevance(query, candidateQ, book.title, desc, 34),
          };
        })
        .filter((x): x is SearchResultItem => x !== null);

      if (mapped.length > 0 || candidateQ === candidates[candidates.length - 1]) {
        return { status: 'ok', results: mapped };
      }
    } catch {
      continue;
    }
  }

  return { status: 'unavailable', results: [] };
}

async function fetchStackExchangeResults(
  query: string,
  lang: Language
): Promise<{ status: 'ok' | 'rate_limited' | 'unavailable'; results: SearchResultItem[] }> {
  const candidates = await translateQueryKeywordsForOxford(query, lang);

  for (const candidateQ of candidates) {
    const url = new URL('https://api.stackexchange.com/2.3/search/advanced');
    url.searchParams.set('order', 'desc');
    url.searchParams.set('sort', 'relevance');
    url.searchParams.set('site', 'stackoverflow');
    url.searchParams.set('pagesize', '8');
    url.searchParams.set('q', candidateQ);

    const res = await fetchWithRetry(url.toString(), {
      headers: { 'User-Agent': SEARCH_USER_AGENT, Accept: 'application/json' },
      timeoutMs: 4000,
      maxRetries: 1,
    });

    if (!res.ok || !res.response) {
      if (res.rateLimited) return { status: 'rate_limited', results: [] };
      continue;
    }

    try {
      const data = (await res.response.json()) as {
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
            category: 'programming',
            imageUrl: null,
            publishedAt: item.creation_date
              ? new Date(item.creation_date * 1000).toISOString()
              : undefined,
            verificationStatus: item.is_answered ? 'verified' : 'unverified',
            authorOrChannel: item.owner?.display_name,
            relevanceScore: computeRelevance(query, candidateQ, cleanTitle, desc, 39 - idx),
          };
        })
        .filter((x): x is SearchResultItem => x !== null);

      if (mapped.length > 0 || candidateQ === candidates[candidates.length - 1]) {
        return { status: 'ok', results: mapped };
      }
    } catch {
      continue;
    }
  }

  return { status: 'unavailable', results: [] };
}

async function fetchGithubRepositories(
  query: string,
  lang: Language
): Promise<{ status: 'ok' | 'rate_limited' | 'unavailable'; results: SearchResultItem[] }> {
  const ghToken = isRealEnvSecret(process.env.GITHUB_TOKEN);
  const candidates = await translateQueryKeywordsForOxford(query, lang);

  for (const candidateQ of candidates) {
    const url = new URL('https://api.github.com/search/repositories');
    url.searchParams.set('q', candidateQ);
    url.searchParams.set('per_page', '8');
    url.searchParams.set('sort', 'stars');

    const res = await fetchWithRetry(url.toString(), {
      headers: {
        'User-Agent': SEARCH_USER_AGENT,
        Accept: 'application/vnd.github+json',
        ...(ghToken ? { Authorization: `Bearer ${ghToken}` } : {}),
      },
      timeoutMs: 4200,
      maxRetries: 1,
    });

    if (!res.ok || !res.response) {
      if (res.rateLimited || res.status === 403) return { status: 'rate_limited', results: [] };
      continue;
    }

    try {
      const data = (await res.response.json()) as {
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
              (lang === 'ar'
                ? 'مستودع برمجي مفتوح المصدر على GitHub.'
                : 'Open-source repository on GitHub.'),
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
            category: 'programming',
            imageUrl: null,
            publishedAt: repo.updated_at || undefined,
            verificationStatus: 'verified',
            authorOrChannel: repo.owner?.login,
            relevanceScore: computeRelevance(query, candidateQ, repo.full_name, desc, 38 - idx),
          };
        })
        .filter((x): x is SearchResultItem => x !== null);

      if (mapped.length > 0 || candidateQ === candidates[candidates.length - 1]) {
        return { status: 'ok', results: mapped };
      }
    } catch {
      continue;
    }
  }

  return { status: 'unavailable', results: [] };
}

async function fetchNominatimPlaces(
  query: string,
  lang: Language
): Promise<{ ok: boolean; results: SearchResultItem[] }> {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '4');

  const res = await fetchWithRetry(url.toString(), {
    headers: {
      'User-Agent': SEARCH_USER_AGENT,
      'Accept-Language': lang,
      Accept: 'application/json',
    },
    timeoutMs: 3800,
    maxRetries: 1,
  });
  if (!res.ok || !res.response) return { ok: false, results: [] };

  try {
    const data = (await res.response.json()) as Array<{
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
          category: 'web',
          imageUrl: null,
          verificationStatus: 'verified',
          relevanceScore: computeRelevance(query, query, title, desc, 34 - idx * 2),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    return { ok: true, results: mapped };
  } catch {
    return { ok: false, results: [] };
  }
}

async function fetchYouTubePublicSearch(
  query: string,
  lang: Language
): Promise<SearchResultItem[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=${lang}`;
  const res = await fetchWithRetry(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept-Language': lang === 'ar' ? 'ar,en;q=0.8' : lang === 'fr' ? 'fr,en;q=0.8' : 'en-US,en;q=0.9',
      Accept: 'text/html,application/xhtml+xml',
    },
    timeoutMs: 4200,
    maxRetries: 1,
  });
  if (!res.ok || !res.response) return [];

  try {
    const html = await res.response.text();
    const marker = 'var ytInitialData = ';
    const startIdx = html.indexOf(marker);
    if (startIdx === -1) return [];
    const jsonStart = startIdx + marker.length;
    const endIdx = html.indexOf(';</script>', jsonStart);
    if (endIdx === -1) return [];

    const data = JSON.parse(html.slice(jsonStart, endIdx)) as {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: {
              contents?: Array<{
                itemSectionRenderer?: {
                  contents?: Array<{
                    videoRenderer?: {
                      videoId?: string;
                      title?: { runs?: Array<{ text?: string }> };
                      ownerText?: { runs?: Array<{ text?: string }> };
                      publishedTimeText?: { simpleText?: string };
                      detailedMetadataSnippets?: Array<{
                        snippetText?: { runs?: Array<{ text?: string }> };
                      }>;
                      lengthText?: { simpleText?: string };
                      thumbnail?: { thumbnails?: Array<{ url?: string }> };
                    };
                  }>;
                };
              }>;
            };
          };
        };
      };
    };

    const sections =
      data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ??
      [];
    const items: SearchResultItem[] = [];
    const seenIds = new Set<string>();

    for (const sec of sections) {
      for (const entry of sec.itemSectionRenderer?.contents ?? []) {
        const vr = entry.videoRenderer;
        const videoId = vr?.videoId;
        const title = vr?.title?.runs?.map((r) => r.text || '').join('').trim();
        if (!videoId || !title || seenIds.has(videoId) || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
          continue;
        }
        seenIds.add(videoId);
        const channel = vr?.ownerText?.runs?.[0]?.text?.trim() || 'YouTube';
        const snippetRuns = vr?.detailedMetadataSnippets?.[0]?.snippetText?.runs ?? [];
        const snippetText = snippetRuns.map((r) => r.text || '').join('').trim();
        const duration = vr?.lengthText?.simpleText?.trim() || '';
        const pubRel = vr?.publishedTimeText?.simpleText?.trim() || '';
        const desc = cleanSnippet(
          [channel, duration, pubRel, snippetText].filter(Boolean).join(' · ') || title,
          230
        );
        const thumb = sanitizeHttpUrl(
          vr?.thumbnail?.thumbnails?.[vr.thumbnail.thumbnails.length - 1]?.url ||
            `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
        );

        items.push({
          id: `ytsearch-${videoId}`,
          title: cleanSnippet(title, 180),
          description: desc,
          url: `https://www.youtube.com/watch?v=${videoId}`,
          domain: 'youtube.com',
          sourceName: lang === 'ar' ? `يوتيوب · ${channel}` : `YouTube · ${channel}`,
          sourceKind: 'youtube',
          category: 'videos',
          imageUrl: thumb,
          verificationStatus: 'verified',
          authorOrChannel: channel,
          youtubeId: videoId,
          relevanceScore: computeRelevance(query, query, title, desc, 41 - items.length),
        });
        if (items.length >= 10) break;
      }
      if (items.length >= 10) break;
    }

    return items;
  } catch {
    return [];
  }
}

async function fetchYouTubeApiVideos(query: string, lang: Language): Promise<SearchResultItem[]> {
  const apiKey = isRealEnvSecret(process.env.YOUTUBE_API_KEY);
  if (!apiKey) {
    return fetchYouTubePublicSearch(query, lang);
  }

  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('safeSearch', 'moderate');
  url.searchParams.set('maxResults', '8');
  url.searchParams.set('relevanceLanguage', lang);
  url.searchParams.set('q', query);
  url.searchParams.set('key', apiKey);

  const res = await fetchWithRetry(url.toString(), {
    headers: { Accept: 'application/json' },
    timeoutMs: 4000,
    maxRetries: 1,
  });
  if (!res.ok || !res.response) {
    return fetchYouTubePublicSearch(query, lang);
  }

  try {
    const json = (await res.response.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          description?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
        };
      }>;
    };

    const mapped = (json.items ?? [])
      .map((item, idx): SearchResultItem | null => {
        const videoId = item.id?.videoId;
        const snippet = item.snippet;
        if (!videoId || !snippet?.title) return null;
        const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
        const thumbUrl = sanitizeHttpUrl(
          snippet.thumbnails?.high?.url ||
            snippet.thumbnails?.medium?.url ||
            `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
        );
        const desc = cleanSnippet(snippet.description || snippet.title, 220);
        const channel = snippet.channelTitle || 'YouTube';
        return {
          id: `ytapi-${videoId}`,
          title: cleanSnippet(snippet.title, 180),
          description: desc,
          url: videoUrl,
          domain: 'youtube.com',
          sourceName: lang === 'ar' ? `يوتيوب · ${channel}` : `YouTube · ${channel}`,
          sourceKind: 'youtube',
          category: 'videos',
          imageUrl: thumbUrl,
          publishedAt: snippet.publishedAt || undefined,
          verificationStatus: 'verified',
          authorOrChannel: channel,
          youtubeId: videoId,
          relevanceScore: computeRelevance(query, query, snippet.title, desc, 40 - idx),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);
    return mapped.length > 0 ? mapped : fetchYouTubePublicSearch(query, lang);
  } catch {
    return fetchYouTubePublicSearch(query, lang);
  }
}

export async function fetchGoogleNewsRssSearch(
  query: string,
  lang: Language
): Promise<SearchResultItem[]> {
  const localeCfg: Record<Language, { hl: string; gl: string; ceid: string }> = {
    en: { hl: 'en-US', gl: 'US', ceid: 'US:en' },
    fr: { hl: 'fr', gl: 'FR', ceid: 'FR:fr' },
    ar: { hl: 'ar', gl: 'EG', ceid: 'EG:ar' },
  };
  const cfg = localeCfg[lang];
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${cfg.hl}&gl=${cfg.gl}&ceid=${cfg.ceid}`;
  const res = await fetchWithRetry(url, {
    headers: {
      'User-Agent': SEARCH_USER_AGENT,
      Accept: 'application/rss+xml, application/xml, text/xml',
    },
    timeoutMs: 4500,
    maxRetries: 1,
  });
  if (!res.ok || !res.response) return [];

  try {
    const xml = await res.response.text();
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
  }
}

function selectDiverseAiSources(items: SearchResultItem[], limit = 10): SearchResponse['allResultsForAi'] {
  const picked: SearchResultItem[] = [];
  const seenIds = new Set<string>();
  const countByKind = new Map<SearchSourceKind, number>();

  for (const item of items) {
    if (picked.length >= limit) break;
    const count = countByKind.get(item.sourceKind) ?? 0;
    if (count < 3) {
      picked.push(item);
      seenIds.add(item.id);
      countByKind.set(item.sourceKind, count + 1);
    }
  }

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

  const hasGoogleCse = Boolean(
    (isRealEnvSecret(process.env.GOOGLE_API_KEY) || isRealEnvSecret(process.env.GOOGLE_CSE_API_KEY)) &&
      (isRealEnvSecret(process.env.GOOGLE_CSE_ID) || isRealEnvSecret(process.env.GOOGLE_CSE_CX))
  );
  const hasBrave = Boolean(isRealEnvSecret(process.env.BRAVE_SEARCH_API_KEY));
  const hasSearxng = Boolean(
    isRealEnvSecret(process.env.SEARXNG_URL) || isRealEnvSecret(process.env.SEARXNG_URLS)
  );
  const isRemoteSingleSource =
    (sourceFilter === 'google' && hasGoogleCse) ||
    (sourceFilter === 'brave' && hasBrave) ||
    (sourceFilter === 'searxng' && hasSearxng);
  const remotePageKey = isRemoteSingleSource ? page : 1;

  const cacheKey = `${lang}|${category}|${sort}|${sourceFilter}|${verifiedOnly}|p${remotePageKey}|${rawQ.toLowerCase()}`;

  const cachedPool = searchPoolCache.get(cacheKey);
  if (cachedPool && Date.now() - cachedPool.timestamp < SEARCH_TTL_MS) {
    const totalResults = cachedPool.allResults.length;
    const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const startIdx = isRemoteSingleSource ? 0 : (safePage - 1) * pageSize;
    return {
      query: rawQ,
      understoodQuery: cachedPool.understoodQuery,
      isLongQuestion: cachedPool.isLongQuestion,
      category,
      lang,
      page: isRemoteSingleSource ? page : safePage,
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

  const shouldBrave = sourceFilter === 'all' || sourceFilter === 'brave';
  const shouldSearxng = sourceFilter === 'all' || sourceFilter === 'searxng';
  const shouldGoogle = sourceFilter === 'all' || sourceFilter === 'google';

  const shouldOxford =
    sourceFilter === 'oxford' ||
    (sourceFilter === 'all' &&
      (category === 'all' ||
        category === 'web' ||
        category === 'academic' ||
        category === 'science' ||
        category === 'education' ||
        category === 'books' ||
        category === 'technology' ||
        analysis.intents.science ||
        analysis.intents.books ||
        analysis.intents.historyOrPerson));

  const shouldNews =
    sourceFilter === 'news' ||
    (sourceFilter === 'all' &&
      (category === 'all' ||
        category === 'web' ||
        category === 'news' ||
        category === 'science' ||
        category === 'technology' ||
        category === 'education'));

  const shouldFacebook =
    sourceFilter === 'facebook' ||
    (sourceFilter === 'all' &&
      (category === 'all' ||
        category === 'web' ||
        category === 'news' ||
        category === 'science' ||
        category === 'technology' ||
        category === 'education'));

  const shouldOpenAlex =
    sourceFilter === 'openalex' ||
    (sourceFilter === 'all' &&
      (category === 'all' ||
        category === 'web' ||
        category === 'academic' ||
        category === 'science' ||
        category === 'technology' ||
        category === 'education'));

  const shouldCrossref =
    sourceFilter === 'crossref' ||
    (sourceFilter === 'all' &&
      (category === 'academic' ||
        category === 'science' ||
        category === 'education' ||
        category === 'technology' ||
        ((category === 'all' || category === 'web') &&
          (analysis.intents.science || analysis.intents.historyOrPerson || analysis.isLongQuestion))));

  const shouldBooks =
    sourceFilter === 'openlibrary' ||
    (sourceFilter === 'all' &&
      (category === 'all' ||
        category === 'web' ||
        category === 'books' ||
        category === 'academic' ||
        category === 'education'));

  const shouldGoogleBooks =
    sourceFilter === 'googlebooks' ||
    (sourceFilter === 'all' &&
      (category === 'books' || category === 'education' || analysis.intents.books));

  const shouldStackExchange =
    sourceFilter === 'stackexchange' ||
    (sourceFilter === 'all' &&
      (category === 'programming' ||
        category === 'technology' ||
        ((category === 'all' || category === 'web') && analysis.intents.programming)));

  const shouldGithub =
    sourceFilter === 'github' ||
    (sourceFilter === 'all' &&
      (category === 'programming' ||
        category === 'technology' ||
        ((category === 'all' || category === 'web') && analysis.intents.programming)));

  const shouldNominatim =
    sourceFilter === 'nominatim' ||
    (sourceFilter === 'all' &&
      (category === 'all' || category === 'web') &&
      (analysis.intents.place ||
        (coreQ.split(/\s+/).length <= 2 &&
          !analysis.intents.programming &&
          !analysis.intents.historyOrPerson &&
          !analysis.intents.science &&
          !analysis.intents.books)));

  const shouldImages =
    sourceFilter === 'wikimedia' ||
    (sourceFilter === 'all' && (category === 'all' || category === 'web' || category === 'images'));

  const shouldVideos =
    sourceFilter === 'youtube' ||
    (sourceFilter === 'all' &&
      (category === 'all' ||
        category === 'web' ||
        category === 'videos' ||
        category === 'science' ||
        category === 'education'));

  const newsCatMap: Record<SearchCategory, string> = {
    all: 'all',
    web: 'all',
    academic: 'science',
    books: 'education',
    videos: 'all',
    news: 'all',
    programming: 'technology',
    images: 'all',
    science: 'science',
    education: 'education',
    technology: 'technology',
  };

  async function runQueryVariants<T extends { status: string; results: SearchResultItem[] }>(
    fetcher: (q: string) => Promise<T>,
    allowOrExpansion = false
  ): Promise<T> {
    const primary = await fetcher(rawQ);
    if (primary.results.length > 0 || primary.status === 'rate_limited' || primary.status === 'unconfigured') {
      return primary;
    }
    if (coreQ && coreQ !== rawQ) {
      const secondary = await fetcher(coreQ);
      if (secondary.results.length > 0 || secondary.status === 'rate_limited') return secondary;
    }
    if (allowOrExpansion) {
      const terms = coreQ.split(/\s+/).filter((t) => t.length >= 2);
      if (terms.length >= 4) {
        const tertiary = await fetcher(terms.join(' OR '));
        if (tertiary.results.length > 0) return tertiary;
      }
    }
    return primary;
  }

  async function runSimpleVariants<T extends { ok: boolean; results: SearchResultItem[] }>(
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
        const tertiary = await fetcher(terms.join(' OR '));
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

  const settled = await Promise.allSettled([
    shouldBrave
      ? fetchBraveSearch(rawQ, lang, category, remotePageKey)
      : Promise.resolve({
          status: 'unconfigured' as const,
          message: undefined as string | undefined,
          results: [] as SearchResultItem[],
        }),
    shouldSearxng
      ? fetchSearXNG(rawQ, lang, category, remotePageKey)
      : Promise.resolve({
          status: 'unconfigured' as const,
          message: undefined as string | undefined,
          results: [] as SearchResultItem[],
        }),
    shouldOxford
      ? fetchOxfordAcademicResults({
          rawQuery: rawQ,
          coreQuery: coreQ,
          category,
          lang,
          computeScore: (title, desc, base) => computeRelevance(rawQ, coreQ, title, desc, base),
        })
      : Promise.resolve({ ok: true, results: [] as SearchResultItem[] }),
    shouldGoogle
      ? fetchGoogleCustomSearch(rawQ, lang, category, remotePageKey)
      : Promise.resolve({
          status: 'unconfigured' as const,
          message: undefined as string | undefined,
          results: [] as SearchResultItem[],
        }),
    shouldGoogleBooks
      ? runQueryVariants((q) => fetchGoogleBooks(q, lang))
      : Promise.resolve({ status: 'ok' as const, results: [] as SearchResultItem[] }),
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
    shouldNews ? runGoogleNewsWithFallback() : Promise.resolve([] as SearchResultItem[]),
    shouldOpenAlex
      ? fetchOpenAlexWorks({
          query: rawQ,
          coreQuery: coreQ,
          category,
          lang,
          computeScore: (title, desc, base) => computeRelevance(rawQ, coreQ, title, desc, base),
        })
      : Promise.resolve({
          status: 'ok' as const,
          message: undefined as string | undefined,
          results: [] as SearchResultItem[],
        }),
    shouldCrossref
      ? runQueryVariants((q) => fetchCrossrefWorks(q, category, lang))
      : Promise.resolve({ status: 'ok' as const, results: [] as SearchResultItem[] }),
    shouldBooks
      ? runQueryVariants((q) => fetchOpenLibraryBooks(q, lang), true)
      : Promise.resolve({ status: 'ok' as const, results: [] as SearchResultItem[] }),
    shouldStackExchange
      ? runQueryVariants((q) => fetchStackExchangeResults(q, lang))
      : Promise.resolve({ status: 'ok' as const, results: [] as SearchResultItem[] }),
    shouldGithub
      ? runQueryVariants((q) => fetchGithubRepositories(q, lang), true)
      : Promise.resolve({ status: 'ok' as const, results: [] as SearchResultItem[] }),
    shouldNominatim
      ? runSimpleVariants((q) => fetchNominatimPlaces(q, lang))
      : Promise.resolve({ ok: true, results: [] as SearchResultItem[] }),
    shouldImages
      ? runSimpleVariants((q) => fetchWikimediaImages(q, lang), true)
      : Promise.resolve({ ok: true, results: [] as SearchResultItem[] }),
    shouldVideos
      ? getVideos({ lang, category: 'all', query: rawQ })
      : Promise.resolve({
          videos: [],
          status: 'ok' as const,
          fetchedAt: new Date().toISOString(),
        }),
    shouldVideos ? fetchYouTubeApiVideos(rawQ, lang) : Promise.resolve([] as SearchResultItem[]),
  ]);

  const unwrap = <T>(res: PromiseSettledResult<T>, fallback: T): T =>
    res.status === 'fulfilled' ? res.value : fallback;

  const braveRes = unwrap(settled[0], {
    status: 'unavailable' as const,
    message: undefined,
    results: [],
  });
  const searxngRes = unwrap(settled[1], {
    status: 'unavailable' as const,
    message: undefined,
    results: [],
  });
  const oxfordRes = unwrap(settled[2], { ok: false, results: [] });
  const googleRes = unwrap(settled[3], {
    status: 'error' as const,
    message: undefined,
    results: [],
  });
  const googleBooksRes = unwrap(settled[4], { status: 'unavailable' as const, results: [] });
  const newsRes = unwrap(settled[5], {
    articles: [],
    status: 'unavailable' as const,
    fetchedAt: new Date().toISOString(),
    sourcesQueried: 0,
    sourcesSucceeded: 0,
  });
  const fbRes = unwrap(settled[6], {
    status: 'error' as const,
    message: undefined,
    articles: [],
  });
  const googleNewsRss = unwrap(settled[7], []);
  const openAlexRes = unwrap(settled[8], {
    status: 'unavailable' as const,
    message: undefined,
    results: [],
  });
  const crossrefRes = unwrap(settled[9], { status: 'unavailable' as const, results: [] });
  const booksRes = unwrap(settled[10], { status: 'unavailable' as const, results: [] });
  const stackRes = unwrap(settled[11], { status: 'unavailable' as const, results: [] });
  const githubRes = unwrap(settled[12], { status: 'unavailable' as const, results: [] });
  const nominatimRes = unwrap(settled[13], { ok: false, results: [] });
  const commonsRes = unwrap(settled[14], { ok: false, results: [] });
  const videoRes = unwrap(settled[15], {
    videos: [],
    status: 'unavailable' as const,
    fetchedAt: new Date().toISOString(),
  });
  const ytApiRes = unwrap(settled[16], []);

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

  const rssVideosMapped: SearchResultItem[] = videoRes.videos.map((v) => ({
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
  const videoMapped: SearchResultItem[] = [...ytApiRes, ...rssVideosMapped];

  const boostItem = (item: SearchResultItem): SearchResultItem => {
    let bonus = 0;
    if (
      analysis.intents.programming &&
      (item.sourceKind === 'stackexchange' || item.sourceKind === 'github')
    ) {
      bonus += 14;
    }
    if (
      (analysis.intents.science || category === 'academic') &&
      (item.sourceKind === 'oxford' || item.sourceKind === 'openalex' || item.sourceKind === 'crossref')
    ) {
      bonus += 12;
    }
    if (
      analysis.intents.historyOrPerson &&
      (item.sourceKind === 'brave' ||
        item.sourceKind === 'searxng' ||
        item.sourceKind === 'google' ||
        item.sourceKind === 'oxford' ||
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
    if (
      analysis.intents.books &&
      (item.sourceKind === 'openlibrary' || item.sourceKind === 'googlebooks' || item.sourceKind === 'oxford')
    ) {
      bonus += 12;
    }
    if (analysis.intents.news && item.sourceKind === 'news') {
      bonus += 10;
    }
    return bonus !== 0 ? { ...item, relevanceScore: item.relevanceScore + bonus } : item;
  };

  let pool: SearchResultItem[] = [];
  if (sourceFilter === 'brave') {
    pool = [...braveRes.results];
  } else if (sourceFilter === 'searxng') {
    pool = [...searxngRes.results];
  } else if (sourceFilter === 'oxford') {
    pool = [...oxfordRes.results];
  } else if (sourceFilter === 'google') {
    pool = [...googleRes.results];
  } else if (sourceFilter === 'facebook') {
    pool = [...facebookMapped];
  } else if (sourceFilter === 'stackexchange') {
    pool = [...stackRes.results];
  } else if (sourceFilter === 'github') {
    pool = [...githubRes.results];
  } else if (sourceFilter === 'crossref') {
    pool = [...crossrefRes.results];
  } else if (sourceFilter === 'openalex') {
    pool = [...openAlexRes.results];
  } else if (sourceFilter === 'openlibrary') {
    pool = [...booksRes.results];
  } else if (sourceFilter === 'googlebooks') {
    pool = [...googleBooksRes.results];
  } else if (sourceFilter === 'nominatim') {
    pool = [...nominatimRes.results];
  } else if (sourceFilter === 'wikimedia') {
    pool = [...commonsRes.results];
  } else if (sourceFilter === 'youtube') {
    pool = [...videoMapped];
  } else if (sourceFilter === 'news') {
    pool = [...newsMapped];
  } else if (category === 'images') {
    pool = [...braveRes.results, ...searxngRes.results, ...googleRes.results, ...commonsRes.results];
  } else if (category === 'videos') {
    pool = [...videoMapped, ...braveRes.results, ...searxngRes.results, ...googleRes.results];
  } else if (category === 'books') {
    pool = [
      ...booksRes.results,
      ...googleBooksRes.results,
      ...oxfordRes.results,
      ...braveRes.results,
      ...searxngRes.results,
      ...googleRes.results,
    ];
  } else if (category === 'news') {
    pool = [...newsMapped, ...facebookMapped, ...braveRes.results, ...searxngRes.results, ...googleRes.results];
  } else if (category === 'programming') {
    pool = [
      ...stackRes.results,
      ...githubRes.results,
      ...braveRes.results,
      ...searxngRes.results,
      ...googleRes.results,
    ];
  } else if (category === 'academic' || category === 'science' || category === 'education') {
    pool = [
      ...oxfordRes.results,
      ...openAlexRes.results,
      ...crossrefRes.results,
      ...braveRes.results,
      ...searxngRes.results,
      ...googleRes.results,
      ...(category === 'academic' ? [] : [...stackRes.results, ...githubRes.results, ...newsMapped, ...videoMapped]),
      ...(category === 'education' || category === 'academic'
        ? [...googleBooksRes.results, ...booksRes.results]
        : []),
    ];
  } else if (category === 'technology') {
    pool = [
      ...stackRes.results,
      ...githubRes.results,
      ...braveRes.results,
      ...searxngRes.results,
      ...googleRes.results,
      ...oxfordRes.results,
      ...openAlexRes.results,
      ...crossrefRes.results,
      ...newsMapped,
      ...videoMapped,
    ];
  } else {
    // 'all' and 'web'
    pool = [
      ...braveRes.results,
      ...searxngRes.results,
      ...googleRes.results,
      ...oxfordRes.results,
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
    if (
      (r.sourceKind === 'google' || r.sourceKind === 'brave' || r.sourceKind === 'searxng') &&
      (dom.endsWith('.il') || isIsraeliNewsItem(r))
    ) {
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
    const domainLower = item.domain.toLowerCase();
    const titleKey = `${domainLower}::${normalizeTitleKey(item.title)}`;
    if (seenUrls.has(normUrl)) continue;
    if (domainLower !== 'doi.org' && seenTitleDomain.has(titleKey)) continue;
    seenUrls.add(normUrl);
    if (domainLower !== 'doi.org') seenTitleDomain.add(titleKey);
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
    ...(shouldBrave ? { brave: braveRes.status, braveMessage: braveRes.message } : {}),
    ...(shouldSearxng ? { searxng: searxngRes.status, searxngMessage: searxngRes.message } : {}),
    ...(shouldOxford ? { oxford: oxfordRes.ok ? 'ok' : 'unavailable' } : {}),
    google: googleRes.status,
    googleMessage: googleRes.message,
    ...(shouldGoogleBooks ? { googlebooks: googleBooksRes.status } : {}),
    news: newsRes.status === 'unavailable' && newsMapped.length === 0 ? 'unavailable' : 'ok',
    facebook: fbRes.status,
    facebookMessage: fbRes.message,
    openalex: shouldOpenAlex ? openAlexRes.status : 'ok',
    ...(openAlexRes.message ? { openalexMessage: openAlexRes.message } : {}),
    ...(shouldCrossref ? { crossref: crossrefRes.status } : {}),
    openlibrary: shouldBooks ? booksRes.status : 'ok',
    ...(shouldStackExchange ? { stackexchange: stackRes.status } : {}),
    ...(shouldGithub ? { github: githubRes.status } : {}),
    ...(shouldNominatim ? { nominatim: nominatimRes.ok ? 'ok' : 'unavailable' } : {}),
    ...(shouldImages ? { wikimedia: commonsRes.ok ? 'ok' : 'unavailable' } : {}),
    videos: videoRes.status === 'unavailable' && videoMapped.length === 0 ? 'unavailable' : 'ok',
  };

  // Build Knowledge Panel from verified primary sources + media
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
  const startIdx = isRemoteSingleSource ? 0 : (safePage - 1) * pageSize;
  const pagedResults = deduped.slice(startIdx, startIdx + pageSize);

  return {
    query: rawQ,
    understoodQuery: coreQ,
    isLongQuestion: analysis.isLongQuestion,
    category,
    lang,
    page: isRemoteSingleSource ? page : safePage,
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
