import crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';
import type {
  KnowledgePanelData,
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
  fetchWikipediaNews,
  getNewsArticles,
  getVideos,
  isIsraeliNewsItem,
  sanitizeHttpUrl,
} from './feeds.ts';

const WIKI_USER_AGENT = 'KnowledgeBooksSearch/1.0 (https://knowledgebooks.org; educational search engine)';
const rssXmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
});

function cleanSnippet(raw: unknown, maxLen = 240): string {
  if (typeof raw !== 'string') return '';
  const stripped = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length <= maxLen) return stripped;
  const cut = stripped.slice(0, maxLen);
  const idx = cut.lastIndexOf(' ');
  return `${idx > 100 ? cut.slice(0, idx) : cut}...`;
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

function computeRelevance(query: string, title: string, description: string, baseAuthority: number): number {
  const q = query.trim().toLowerCase();
  if (!q) return baseAuthority;
  const t = title.toLowerCase();
  const d = description.toLowerCase();
  let score = baseAuthority;

  if (t === q) score += 60;
  else if (t.startsWith(q)) score += 35;
  else if (t.includes(q)) score += 25;

  const tokens = q.split(/\s+/).filter((tok) => tok.length >= 2);
  for (const tok of tokens) {
    if (t.includes(tok)) score += 12;
    if (d.includes(tok)) score += 5;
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
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const endpoint = `https://${lang}.wikipedia.org/w/rest.php/v1/search/title?q=${encodeURIComponent(q)}&limit=7`;
    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { 'User-Agent': WIKI_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return { query: q, suggestions: [] };
    const data = (await res.json()) as {
      pages?: Array<{
        key: string;
        title: string;
        description?: string;
      }>;
    };
    const suggestions = (data.pages ?? []).map((p) => ({
      title: p.title,
      description: cleanSnippet(p.description ?? '', 90),
      url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(p.key)}`,
    }));
    return { query: q, suggestions };
  } catch {
    return { query: q, suggestions: [] };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWikipediaResults(
  query: string,
  lang: Language
): Promise<{
  ok: boolean;
  results: SearchResultItem[];
  topSummary: {
    title: string;
    subtitle?: string;
    summary: string;
    imageUrl: string | null;
    wikipediaUrl: string;
    facts: Array<{ label: string; value: string }>;
  } | null;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const searchUrl = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    searchUrl.searchParams.set('action', 'query');
    searchUrl.searchParams.set('generator', 'search');
    searchUrl.searchParams.set('gsrsearch', query);
    searchUrl.searchParams.set('gsrlimit', '8');
    searchUrl.searchParams.set('prop', 'extracts|pageimages|info|description');
    searchUrl.searchParams.set('exintro', '1');
    searchUrl.searchParams.set('explaintext', '1');
    searchUrl.searchParams.set('exchars', '260');
    searchUrl.searchParams.set('inprop', 'url');
    searchUrl.searchParams.set('pithumbsize', '500');
    searchUrl.searchParams.set('format', 'json');

    const directRestUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      query.trim().replace(/\s+/g, '_')
    )}`;

    const [res, directSumRes] = await Promise.all([
      fetch(searchUrl.toString(), {
        signal: controller.signal,
        headers: { 'User-Agent': WIKI_USER_AGENT, Accept: 'application/json' },
      }),
      fetch(directRestUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': WIKI_USER_AGENT, Accept: 'application/json' },
      }).catch(() => null),
    ]);

    if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
    const json = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            index?: number;
            title: string;
            description?: string;
            extract?: string;
            fullurl?: string;
            thumbnail?: { source?: string };
          }
        >;
      };
    };

    const pages = Object.values(json.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );

    const results: SearchResultItem[] = pages
      .map((p): SearchResultItem | null => {
        const url = sanitizeHttpUrl(
          p.fullurl ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/\s+/g, '_'))}`
        );
        if (!url) return null;
        const description = cleanSnippet(p.extract || p.description || p.title, 240);
        const wikiSourceName =
          lang === 'fr' ? 'Wikipédia (FR)' : lang === 'ar' ? 'ويكيبيديا (AR)' : 'Wikipedia (EN)';
        return {
          id: `wiki-${lang}-${p.pageid}`,
          title: p.title,
          description,
          url,
          domain: `${lang}.wikipedia.org`,
          sourceName: wikiSourceName,
          sourceKind: 'wikipedia',
          category: 'education',
          imageUrl: sanitizeHttpUrl(p.thumbnail?.source),
          verificationStatus: 'verified',
          relevanceScore: computeRelevance(query, p.title, description, 50 - (p.index ?? 10)),
        };
      })
      .filter((x): x is SearchResultItem => x !== null);

    let topSummary: {
      title: string;
      subtitle?: string;
      summary: string;
      imageUrl: string | null;
      wikipediaUrl: string;
      facts: Array<{ label: string; value: string }>;
    } | null = null;

    if (directSumRes && directSumRes.ok) {
      try {
        const sumJson = (await directSumRes.json()) as {
          type?: string;
          title?: string;
          description?: string;
          extract?: string;
          thumbnail?: { source?: string };
          originalimage?: { source?: string };
          content_urls?: { desktop?: { page?: string } };
          timestamp?: string;
        };
        if (sumJson.type !== 'disambiguation' && sumJson.extract) {
          const wikiUrl =
            sanitizeHttpUrl(sumJson.content_urls?.desktop?.page) ??
            `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(query.trim().replace(/\s+/g, '_'))}`;
          const factLabels =
            lang === 'fr'
              ? {
                  classification: 'Classification',
                  encyclopedia: 'Encyclopédie',
                  encyclopediaValue: 'Wikipédia (FR)',
                  lastEdited: 'Dernière modification',
                }
              : lang === 'ar'
                ? {
                    classification: 'التصنيف',
                    encyclopedia: 'الموسوعة',
                    encyclopediaValue: 'ويكيبيديا (العربية)',
                    lastEdited: 'آخر تعديل',
                  }
                : {
                    classification: 'Classification',
                    encyclopedia: 'Encyclopedia',
                    encyclopediaValue: 'EN Wikipedia',
                    lastEdited: 'Last Edited',
                  };
          const facts: Array<{ label: string; value: string }> = [];
          if (sumJson.description) {
            facts.push({ label: factLabels.classification, value: sumJson.description });
          }
          facts.push({ label: factLabels.encyclopedia, value: factLabels.encyclopediaValue });
          if (sumJson.timestamp) {
            facts.push({ label: factLabels.lastEdited, value: sumJson.timestamp.slice(0, 10) });
          }
          topSummary = {
            title: sumJson.title || query,
            subtitle: sumJson.description,
            summary: cleanSnippet(sumJson.extract, 420),
            imageUrl: sanitizeHttpUrl(sumJson.thumbnail?.source ?? sumJson.originalimage?.source),
            wikipediaUrl: wikiUrl,
            facts,
          };
        }
      } catch {
        // Fallback to top search hit below
      }
    }

    if (!topSummary && pages.length > 0) {
      const top = pages[0];
      const wikiUrl =
        sanitizeHttpUrl(top.fullurl) ??
        `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(top.title.replace(/\s+/g, '_'))}`;
      const fallbackLabels =
        lang === 'fr'
          ? {
              classification: 'Classification',
              encyclopedia: 'Encyclopédie',
              encyclopediaValue: 'Wikipédia (FR)',
            }
          : lang === 'ar'
            ? {
                classification: 'التصنيف',
                encyclopedia: 'الموسوعة',
                encyclopediaValue: 'ويكيبيديا (العربية)',
              }
            : {
                classification: 'Classification',
                encyclopedia: 'Encyclopedia',
                encyclopediaValue: 'EN Wikipedia',
              };
      topSummary = {
        title: top.title,
        subtitle: top.description,
        summary: cleanSnippet(top.extract || top.description || '', 420),
        imageUrl: sanitizeHttpUrl(top.thumbnail?.source),
        wikipediaUrl: wikiUrl,
        facts: [
          ...(top.description ? [{ label: fallbackLabels.classification, value: top.description }] : []),
          { label: fallbackLabels.encyclopedia, value: fallbackLabels.encyclopediaValue },
        ],
      };
    }

    return { ok: true, results, topSummary };
  } catch {
    return { ok: false, results: [], topSummary: null };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWikimediaImages(query: string, lang: Language): Promise<SearchResultItem[]> {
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
    url.searchParams.set('iiprop', 'url|mime|extmetadata');
    url.searchParams.set('iiurlwidth', '640');
    url.searchParams.set('inprop', 'url');
    url.searchParams.set('format', 'json');

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': WIKI_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return [];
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
          lang === 'ar'
            ? `ويكيميديا كومنز · ${license}`
            : `Wikimedia Commons · ${license}`,
        sourceKind: 'wikimedia',
        category: 'images',
        imageUrl: imgUrl,
        verificationStatus: 'verified',
        relevanceScore: computeRelevance(query, cleanTitle, desc, 30),
      });
    }
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchGoogleCustomSearch(
  query: string,
  lang: Language,
  category: SearchCategory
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
        pagemap?: { cse_thumbnail?: Array<{ src?: string }> };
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
        const description = cleanSnippet(item.snippet || item.title, 240);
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
          relevanceScore: computeRelevance(query, item.title, description, 44 - idx),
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
      'id,title,publication_year,doi,primary_location,authorships,cited_by_count'
    );

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': WIKI_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
    const data = (await res.json()) as {
      results?: Array<{
        id: string;
        title?: string;
        publication_year?: number;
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
        const citationsLabel =
          lang === 'ar' ? 'استشهاد' : 'citations';
        const citations = typeof work.cited_by_count === 'number' ? `${work.cited_by_count} ${citationsLabel}` : '';
        const fallbackDesc =
          lang === 'fr'
            ? 'Publication scientifique évaluée par les pairs (OpenAlex).'
            : lang === 'ar'
              ? 'ورقة علمية محكّمة مفهرسة عبر OpenAlex.'
              : 'Peer-reviewed scientific literature indexed by OpenAlex.';
        const desc = [authors, venue, year, citations].filter(Boolean).join(' · ');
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
          publishedAt: work.publication_year ? `${work.publication_year}-01-01T00:00:00.000Z` : undefined,
          verificationStatus: 'verified',
          authorOrChannel: authors || undefined,
          relevanceScore: computeRelevance(query, work.title, desc, 34),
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
      headers: { 'User-Agent': WIKI_USER_AGENT, Accept: 'application/json' },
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
          relevanceScore: computeRelevance(query, book.title, desc, 32),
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
        'User-Agent': WIKI_USER_AGENT,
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
        relevanceScore: computeRelevance(query, cleanTitle, desc, 41),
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

export async function fetchWikinewsSearch(
  query: string,
  lang: Language
): Promise<SearchResultItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const url = new URL(`https://${lang}.wikinews.org/w/api.php`);
    url.searchParams.set('action', 'query');
    url.searchParams.set('list', 'search');
    url.searchParams.set('srsearch', query);
    url.searchParams.set('srlimit', '6');
    url.searchParams.set('format', 'json');

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': WIKI_USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        search?: Array<{
          pageid: number;
          title: string;
          snippet?: string;
          timestamp?: string;
        }>;
      };
    };

    const results: SearchResultItem[] = [];
    for (const item of data.query?.search ?? []) {
      const pageUrl = `https://${lang}.wikinews.org/wiki/${encodeURIComponent(
        item.title.replace(/\s+/g, '_')
      )}`;
      const description = cleanSnippet(item.snippet || item.title, 220);
      const mapped: SearchResultItem = {
        id: `wikinews-${lang}-${item.pageid}`,
        title: item.title,
        description,
        url: pageUrl,
        domain: `${lang}.wikinews.org`,
        sourceName:
          lang === 'fr'
            ? 'Wikinews (FR)'
            : lang === 'ar'
              ? 'ويكي الأخبار (العربية)'
              : 'Wikinews (EN)',
        sourceKind: 'news',
        category: 'news',
        imageUrl: null,
        publishedAt: item.timestamp || undefined,
        verificationStatus: 'verified',
        relevanceScore: computeRelevance(query, item.title, description, 38),
      };
      if (!isIsraeliNewsItem(mapped)) {
        results.push(mapped);
      }
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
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
  const q = query.trim();

  const shouldWiki = sourceFilter === 'all' || sourceFilter === 'wikipedia';
  const shouldGoogle = sourceFilter === 'all' || sourceFilter === 'google';
  const shouldNews =
    (sourceFilter === 'all' || sourceFilter === 'news') &&
    (category === 'all' || category === 'news' || category === 'science' || category === 'technology' || category === 'education');
  const shouldFacebook =
    sourceFilter === 'facebook' ||
    (sourceFilter === 'all' &&
      (category === 'all' || category === 'news' || category === 'science' || category === 'technology' || category === 'education'));
  const shouldOpenAlex =
    (sourceFilter === 'all' || sourceFilter === 'openalex') &&
    (category === 'all' || category === 'science' || category === 'technology' || category === 'education');
  const shouldBooks =
    (sourceFilter === 'all' || sourceFilter === 'openlibrary') &&
    (category === 'all' || category === 'books' || category === 'education');
  const shouldImages =
    (sourceFilter === 'all' || sourceFilter === 'wikimedia') &&
    (category === 'all' || category === 'images');
  const shouldVideos =
    (sourceFilter === 'all' || sourceFilter === 'youtube') &&
    (category === 'all' || category === 'videos' || category === 'science' || category === 'education');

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

  const [wikiRes, googleRes, newsRes, fbRes, wikiNewsExtra, googleNewsRss, wikinewsRes, openAlexRes, booksRes, commonsImages, videoRes] =
    await Promise.all([
      shouldWiki ? fetchWikipediaResults(q, lang) : Promise.resolve({ ok: true, results: [], topSummary: null }),
      shouldGoogle
        ? fetchGoogleCustomSearch(q, lang, category)
        : Promise.resolve({ status: 'unconfigured' as const, message: undefined as string | undefined, results: [] }),
      shouldNews
        ? getNewsArticles({ lang, category: newsCatMap[category], query: q })
        : Promise.resolve({
            articles: [],
            status: 'ok' as const,
            fetchedAt: new Date().toISOString(),
            sourcesQueried: 0,
            sourcesSucceeded: 0,
          }),
      shouldFacebook
        ? fetchFacebookPageNews(lang, q)
        : Promise.resolve({ status: 'unconfigured' as const, message: undefined as string | undefined, articles: [] }),
      (sourceFilter === 'all' || sourceFilter === 'wikipedia') && (category === 'all' || category === 'news')
        ? fetchWikipediaNews(lang, q)
        : Promise.resolve({ status: 'ok' as const, articles: [] }),
      shouldNews ? fetchGoogleNewsRssSearch(q, lang) : Promise.resolve([]),
      shouldNews ? fetchWikinewsSearch(q, lang) : Promise.resolve([]),
      shouldOpenAlex ? fetchOpenAlexWorks(q, category, lang) : Promise.resolve({ ok: true, results: [] }),
      shouldBooks ? fetchOpenLibraryBooks(q, lang) : Promise.resolve({ ok: true, results: [] }),
      shouldImages ? fetchWikimediaImages(q, lang) : Promise.resolve([]),
      shouldVideos
        ? getVideos({ lang, category: 'all', query: q })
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
      relevanceScore: computeRelevance(q, a.title, a.summary, 40),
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
    relevanceScore: computeRelevance(q, a.title, a.summary, 36),
  }));

  const newsMapped: SearchResultItem[] = [...rssNewsMapped, ...googleNewsRss, ...wikinewsRes];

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
    relevanceScore: computeRelevance(q, v.title, v.description, 31),
  }));

  const wikiNewsForWikiFilter: SearchResultItem[] = wikiNewsExtra.articles.map((a) => ({
    id: `wikinews-filter-${a.id}`,
    title: a.title,
    description: a.summary,
    url: a.sourceUrl,
    domain: a.sourceDomain,
    sourceName: a.sourceName,
    sourceKind: 'wikipedia',
    category: 'news',
    imageUrl: a.imageUrl,
    publishedAt: a.publishedAt,
    verificationStatus: 'verified',
    relevanceScore: computeRelevance(q, a.title, a.summary, 42),
  }));

  let pool: SearchResultItem[] = [];
  if (sourceFilter === 'facebook') {
    pool = [...facebookMapped];
  } else if (sourceFilter === 'wikipedia') {
    pool = [...wikiNewsForWikiFilter, ...wikiRes.results];
  } else if (category === 'images') {
    pool = [...googleRes.results, ...commonsImages];
    // Include Wikipedia results that have images if Wikimedia/Google returned few
    const wikiWithImages = wikiRes.results
      .filter((r) => Boolean(r.imageUrl))
      .map((r) => ({ ...r, category: 'images' as SearchCategory }));
    pool.push(...wikiWithImages);
  } else if (category === 'videos') {
    pool = [...videoMapped, ...googleRes.results];
  } else if (category === 'books') {
    pool = [...booksRes.results, ...googleRes.results];
  } else if (category === 'news') {
    pool = [...newsMapped, ...wikiNewsForWikiFilter, ...facebookMapped, ...googleRes.results];
  } else if (category === 'science' || category === 'technology' || category === 'education') {
    pool = [
      ...wikiRes.results,
      ...openAlexRes.results,
      ...googleRes.results,
      ...newsMapped,
      ...facebookMapped,
      ...videoMapped,
      ...(category === 'education' ? booksRes.results : []),
    ];
  } else {
    pool = [
      ...wikiRes.results,
      ...googleRes.results,
      ...newsMapped,
      ...facebookMapped,
      ...openAlexRes.results,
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
  // Exclude Israeli news sources and Israel-related news items
  pool = pool.filter((r) => {
    if (r.sourceKind === 'news' || r.sourceKind === 'facebook' || r.category === 'news') {
      return !isIsraeliNewsItem(r);
    }
    if (r.sourceKind === 'google' && (r.domain.endsWith('.il') || isIsraeliNewsItem(r))) {
      return false;
    }
    return true;
  });

  // Deduplicate by normalized URL
  const seenUrls = new Set<string>();
  const deduped: SearchResultItem[] = [];
  for (const item of pool) {
    if (seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);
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

  const totalResults = deduped.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedResults = deduped.slice(startIdx, startIdx + pageSize);

  const sourcesStatus: SearchSourcesStatus = {
    wikipedia: wikiRes.ok ? 'ok' : 'unavailable',
    google: googleRes.status,
    googleMessage: googleRes.message,
    news:
      newsRes.status === 'unavailable' && newsMapped.length === 0
        ? 'unavailable'
        : 'ok',
    facebook: fbRes.status,
    facebookMessage: fbRes.message,
    openalex: openAlexRes.ok ? 'ok' : 'unavailable',
    openlibrary: booksRes.ok ? 'ok' : 'unavailable',
    videos: videoRes.status === 'unavailable' && videoRes.videos.length === 0 ? 'unavailable' : 'ok',
  };

  // Build Knowledge Panel from Wikipedia + retrieved news/articles/videos/images
  let knowledgePanel: KnowledgePanelData | null = null;
  if (wikiRes.topSummary) {
    const relatedArticles = [
      ...newsMapped.slice(0, 3),
      ...wikiRes.results.slice(1, 3),
      ...openAlexRes.results.slice(0, 2),
    ]
      .slice(0, 5)
      .map((r) => ({
        title: r.title,
        description: r.description,
        url: r.url,
        sourceName: r.sourceName,
      }));

    const panelImages = commonsImages.slice(0, 4).map((img) => ({
      title: img.title,
      imageUrl: img.imageUrl || '',
      pageUrl: img.url,
      sourceName: img.sourceName,
    }));

    knowledgePanel = {
      title: wikiRes.topSummary.title,
      subtitle: wikiRes.topSummary.subtitle,
      summary: wikiRes.topSummary.summary,
      imageUrl: wikiRes.topSummary.imageUrl || panelImages[0]?.imageUrl || null,
      wikipediaUrl: wikiRes.topSummary.wikipediaUrl,
      language: lang,
      facts: wikiRes.topSummary.facts,
      relatedArticles,
      relatedVideos: videoRes.videos.slice(0, 3),
      images: panelImages,
    };
  }

  const allResultsForAi = deduped.slice(0, 8).map((item, idx) => ({
    index: idx + 1,
    title: item.title,
    description: item.description,
    sourceName: item.sourceName,
    url: item.url,
  }));

  return {
    query: q,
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
