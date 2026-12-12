import type {
  FacebookFeedStatus,
  Language,
  NewsArticle,
  NewsSearchLangScope,
  NewsSearchResponse,
  NewsSearchSourceFilter,
  SortOrder,
  VerificationStatus,
} from '../src/types.ts';
import {
  fetchFacebookPageNews,
  fetchWikipediaNews,
  getNewsArticles,
  isIsraeliNewsItem,
} from './feeds.ts';
import { fetchGoogleNewsRssSearch, fetchWikinewsSearch } from './search.ts';

const TRUSTED_PRESS_DOMAINS = [
  'bbc.com',
  'bbc.co.uk',
  'reuters.com',
  'apnews.com',
  'aljazeera.com',
  'aljazeera.net',
  'france24.com',
  'lemonde.fr',
  'rfi.fr',
  'npr.org',
  'nasa.gov',
  'who.int',
  'theguardian.com',
  'arstechnica.com',
  'cnbc.com',
  'sciencedaily.com',
  'theconversation.com',
  'futura-sciences.com',
  'natgeotv.com',
  'nationalgeographic.com',
];

function isTrustedPressDomain(domain: string): boolean {
  const lower = domain.toLowerCase();
  return TRUSTED_PRESS_DOMAINS.some((d) => lower === d || lower.endsWith(`.${d}`));
}

function scoreArticleRelevance(article: NewsArticle, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;

  const title = article.title.toLowerCase();
  const summary = article.summary.toLowerCase();
  const source = article.sourceName.toLowerCase();

  let score = article.verificationStatus === 'verified' ? 15 : 5;
  if (title === q) score += 80;
  else if (title.includes(q)) score += 45;
  if (summary.includes(q)) score += 20;
  if (source.includes(q)) score += 10;

  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  for (const tok of tokens) {
    if (title.includes(tok)) score += 16;
    if (summary.includes(tok)) score += 7;
  }
  return score;
}

export async function runAllNewsSearch(params: {
  query: string;
  langScope: NewsSearchLangScope;
  uiLang?: Language;
  category: string;
  sourceFilter: NewsSearchSourceFilter;
  verification: 'all' | VerificationStatus;
  sort: SortOrder;
  page: number;
  pageSize: number;
}): Promise<NewsSearchResponse> {
  const startedAt = Date.now();
  const { query, langScope, uiLang, category, sourceFilter, verification, sort, page, pageSize } = params;
  const activeUiLang: Language = uiLang ?? (langScope === 'all' ? 'en' : langScope);
  const q = query.trim();

  const targetLangs: Language[] = langScope === 'all' ? ['en', 'fr', 'ar'] : [langScope];
  const fetchPress = sourceFilter === 'all' || sourceFilter === 'press';
  const fetchGoogleNews = (sourceFilter === 'all' || sourceFilter === 'google_news') && q.length > 0;
  const fetchWiki = sourceFilter === 'all' || sourceFilter === 'wikipedia';
  const fetchFb = sourceFilter === 'all' || sourceFilter === 'facebook';

  const [newsFeedsPerLang, googleNewsPerLang, wikiNewsPerLang, wikinewsSearchPerLang, fbPerLang] =
    await Promise.all([
      fetchPress
        ? Promise.all(targetLangs.map((l) => getNewsArticles({ lang: l, category, query: q })))
        : Promise.resolve([]),
      fetchGoogleNews
        ? Promise.all(
            targetLangs.map(async (l) => ({
              lang: l,
              items: await fetchGoogleNewsRssSearch(q, l),
            }))
          )
        : Promise.resolve([]),
      fetchWiki
        ? Promise.all(targetLangs.map((l) => fetchWikipediaNews(l, q)))
        : Promise.resolve([]),
      fetchWiki && q.length > 0
        ? Promise.all(
            targetLangs.map(async (l) => ({
              lang: l,
              items: await fetchWikinewsSearch(q, l),
            }))
          )
        : Promise.resolve([]),
      fetchFb
        ? Promise.all(targetLangs.map((l) => fetchFacebookPageNews(l, q)))
        : Promise.resolve([]),
    ]);

  const combined: NewsArticle[] = [];
  const sourcesChecked = new Set<string>();
  let anySuccess = false;
  let fbStatus: FacebookFeedStatus | undefined;

  for (const feedRes of newsFeedsPerLang) {
    if (feedRes.sourcesSucceeded > 0) anySuccess = true;
    for (const art of feedRes.articles) {
      if (art.sourceDomain === 'facebook.com' || art.sourceDomain.endsWith('wikipedia.org')) {
        continue;
      }
      sourcesChecked.add(art.sourceName);
      combined.push(art);
    }
  }

  const googleNewsLabel =
    activeUiLang === 'fr'
      ? 'Google Actualités'
      : activeUiLang === 'ar'
        ? 'أخبار جوجل'
        : 'Google News';

  for (const gBlock of googleNewsPerLang) {
    if (gBlock.items.length > 0) anySuccess = true;
    for (const item of gBlock.items) {
      const trusted = isTrustedPressDomain(item.domain);
      sourcesChecked.add(googleNewsLabel);
      combined.push({
        id: item.id,
        title: item.title,
        summary: item.description,
        category: category !== 'all' ? category : 'world',
        language: gBlock.lang,
        sourceName: item.sourceName,
        sourceDomain: item.domain,
        sourceUrl: item.url,
        imageUrl: item.imageUrl,
        publishedAt: item.publishedAt || new Date().toISOString(),
        verificationStatus: trusted ? 'verified' : 'unverified',
        verificationReason: trusted
          ? gBlock.lang === 'fr'
            ? 'Publié par un média d’information international reconnu.'
            : gBlock.lang === 'ar'
              ? 'صادر عن مؤسسة إخبارية دولية معتمدة.'
              : 'Published by an established international news organization.'
          : gBlock.lang === 'fr'
            ? 'Dépêche externe via Google Actualités — vérifiez l’éditeur d’origine avant de citer.'
            : gBlock.lang === 'ar'
              ? 'خبر خارجي عبر أخبار جوجل — يُرجى مراجعة الناشر الأصلي قبل الاستشهاد.'
              : 'External news wire dispatch via Google News — inspect primary publisher before citing.',
      });
    }
  }

  for (const wRes of wikiNewsPerLang) {
    if (wRes.status === 'ok') anySuccess = true;
    for (const art of wRes.articles) {
      sourcesChecked.add(art.sourceName);
      combined.push(art);
    }
  }

  for (const wnBlock of wikinewsSearchPerLang) {
    if (wnBlock.items.length > 0) anySuccess = true;
    for (const item of wnBlock.items) {
      sourcesChecked.add(item.sourceName);
      combined.push({
        id: item.id,
        title: item.title,
        summary: item.description,
        category: 'world',
        language: wnBlock.lang,
        sourceName: item.sourceName,
        sourceDomain: item.domain,
        sourceUrl: item.url,
        imageUrl: item.imageUrl,
        publishedAt: item.publishedAt || new Date().toISOString(),
        verificationStatus: 'verified',
        verificationReason:
          wnBlock.lang === 'fr'
            ? 'Publié sur Wikinews sous révision éditoriale.'
            : wnBlock.lang === 'ar'
              ? 'منشور في ويكي الأخبار وفق المراجعة التحريرية.'
              : 'Published on Wikinews under editorial review.',
      });
    }
  }

  for (const fbRes of fbPerLang) {
    if (!fbStatus) {
      fbStatus = {
        status: fbRes.status,
        message: fbRes.message,
        count: fbRes.articles.length,
      };
    } else if (fbRes.status === 'ok') {
      fbStatus.status = 'ok';
      fbStatus.count += fbRes.articles.length;
    }
    if (fbRes.status === 'ok') anySuccess = true;
    for (const art of fbRes.articles) {
      sourcesChecked.add(art.sourceName);
      combined.push(art);
    }
  }

  // Filter out Israeli news, apply category, verification, and deduplication
  const seen = new Set<string>();
  const filtered: NewsArticle[] = [];

  for (const art of combined) {
    if (isIsraeliNewsItem(art)) continue;
    if (category !== 'all' && art.category !== category) continue;
    if (verification !== 'all' && art.verificationStatus !== verification) continue;

    const dedupeKey = `${art.sourceUrl.toLowerCase()}::${art.title.toLowerCase().slice(0, 64)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    filtered.push(art);
  }

  // Sort by relevance or newest
  filtered.sort((a, b) => {
    if (sort === 'newest' || !q) {
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    }
    const diff = scoreArticleRelevance(b, q) - scoreArticleRelevance(a, q);
    if (diff !== 0) return diff;
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  });

  // When browsing All News Sources without an explicit newest-only filter, surface Wikipedia News on page 1 alongside press
  let ordered = filtered;
  if (sourceFilter === 'all' && !q && sort === 'relevance') {
    const wikiItems = filtered.filter((a) => a.sourceDomain.endsWith('wikipedia.org'));
    const otherItems = filtered.filter((a) => !a.sourceDomain.endsWith('wikipedia.org'));
    if (wikiItems.length > 0 && otherItems.length > 0) {
      const promoted = wikiItems.slice(0, 3);
      const restWiki = wikiItems.slice(3);
      const merged: NewsArticle[] = [];
      const slots = new Set([2, 6, 10]);
      let oi = 0;
      let wi = 0;
      while (oi < otherItems.length || wi < promoted.length) {
        if (wi < promoted.length && (slots.has(merged.length) || oi >= otherItems.length)) {
          merged.push(promoted[wi++]);
        } else if (oi < otherItems.length) {
          merged.push(otherItems[oi++]);
        }
      }
      if (restWiki.length > 0) {
        merged.push(...restWiki);
      }
      ordered = merged;
    }
  }

  const totalResults = ordered.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedArticles = ordered.slice(startIdx, startIdx + pageSize);

  return {
    query: q,
    category,
    langScope,
    sourceFilter,
    verification,
    sort,
    page: safePage,
    pageSize,
    totalResults,
    totalPages,
    articles: pagedArticles,
    sourcesChecked: Array.from(sourcesChecked).slice(0, 12),
    status: anySuccess ? 'ok' : 'unavailable',
    latencyMs: Date.now() - startedAt,
    facebookStatus: fbStatus,
  };
}
