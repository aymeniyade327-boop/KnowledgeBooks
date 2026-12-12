import React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { CategoryItem, FacebookFeedStatus, Language, NewsArticle, VideoItem } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import { formatRelativeTime, getCategoryLabel } from '../utils/formatters.ts';
import { ArticleCard } from './ArticleCard.tsx';
import { SmartImage } from './SmartImage.tsx';
import { VerificationBadge } from './VerificationBadge.tsx';

interface HomepageSectionsProps {
  articles: NewsArticle[];
  videos: VideoItem[];
  categories: CategoryItem[];
  lang: Language;
  t: TranslationDictionary;
  activeCategory: string;
  searchQuery: string;
  loadingNews: boolean;
  loadingVideos: boolean;
  newsStatus: 'ok' | 'partial' | 'unavailable';
  newsError: string | null;
  facebookStatus?: FacebookFeedStatus;
  wikiOnly?: boolean;
  onWikiOnlyChange?: (val: boolean) => void;
  onOpenWikipediaNews?: () => void;
  onRetryNews: () => void;
  onSelectArticle: (article: NewsArticle) => void;
  onSelectVideo: (video: VideoItem) => void;
  onOpenVideos: () => void;
  onOpenDiscover: () => void;
  onSelectCategory: (slug: string) => void;
  onOpenNewsSearch?: (initialQuery?: string, category?: string) => void;
}

export const HomepageSections: React.FC<HomepageSectionsProps> = ({
  articles,
  videos,
  categories,
  lang,
  t,
  activeCategory,
  searchQuery,
  loadingNews,
  loadingVideos,
  newsStatus,
  newsError,
  facebookStatus,
  wikiOnly = false,
  onWikiOnlyChange,
  onOpenWikipediaNews,
  onRetryNews,
  onSelectArticle,
  onSelectVideo,
  onOpenVideos,
  onOpenDiscover,
  onSelectCategory,
  onOpenNewsSearch,
}) => {
  const [inlineNewsQuery, setInlineNewsQuery] = React.useState('');
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;
  const wikipediaNewsArticles = articles.filter((a) => a.sourceDomain.endsWith('wikipedia.org'));

  // Filtered Category or Search View
  if (wikiOnly || activeCategory !== 'all' || searchQuery.trim().length > 0) {
    const activeCatLabel = wikiOnly
      ? t.sections.wikipediaNews
      : activeCategory === 'all'
        ? t.filters.allCategories
        : getCategoryLabel(activeCategory, categories, lang);
    const displayedArticles = wikiOnly ? wikipediaNewsArticles : articles;

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
              {searchQuery.trim() ? `${t.search.resultsFor} “${searchQuery.trim()}”` : activeCatLabel}
            </p>
            <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#0A1628]">
              {activeCatLabel}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onOpenNewsSearch && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onOpenNewsSearch(inlineNewsQuery.trim(), activeCategory);
                }}
                className="flex items-center rounded-lg border border-slate-200 bg-white focus-within:border-[#1D4ED8] px-2.5 py-1 gap-2"
              >
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={inlineNewsQuery}
                  onChange={(e) => setInlineNewsQuery(e.target.value)}
                  placeholder={t.newsSearch.placeholder}
                  aria-label={t.newsSearch.openDedicatedBtn}
                  className="w-44 sm:w-56 text-xs text-[#0A1628] placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-[#1D4ED8] hover:bg-blue-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {t.newsSearch.searchBtn}
                </button>
              </form>
            )}
            {onWikiOnlyChange && (
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => onWikiOnlyChange(false)}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                    !wikiOnly ? 'bg-[#0A1628] text-white' : 'text-slate-600 hover:text-[#0A1628]'
                  }`}
                >
                  {t.sections.wikipediaFilterAll}
                </button>
                <button
                  type="button"
                  onClick={() => onWikiOnlyChange(true)}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                    wikiOnly ? 'bg-[#1D4ED8] text-white' : 'text-slate-600 hover:text-[#0A1628]'
                  }`}
                >
                  {t.sections.wikipediaFilterOnly}
                </button>
              </div>
            )}
            <p className="font-mono-tabular text-xs text-slate-500">
              {displayedArticles.length}{' '}
              {displayedArticles.length === 1 ? t.sections.reportSingular : t.sections.reportPlural}
            </p>
          </div>
        </div>

        {newsStatus === 'partial' && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-3 text-xs text-[#0A1628] flex items-center justify-between gap-3">
            <span>{t.states.partialFeedNotice}</span>
            <button
              type="button"
              onClick={onRetryNews}
              className="font-semibold text-[#1D4ED8] hover:underline shrink-0"
            >
              {t.states.retry}
            </button>
          </div>
        )}

        {facebookStatus && facebookStatus.status !== 'ok' && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
            {facebookStatus.status === 'unconfigured'
              ? t.states.facebookUnconfiguredNewsNotice
              : facebookStatus.message}
          </div>
        )}

        {loadingNews ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="aspect-[16/10] bg-slate-100 animate-pulse" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/3 bg-slate-100 rounded" />
                  <div className="h-5 w-4/5 bg-slate-100 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : newsError && displayedArticles.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-10 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-amber-700 mx-auto" aria-hidden="true" />
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="font-editorial text-xl font-bold text-[#0A1628]">
                {t.states.feedUnavailableTitle}
              </h2>
              <p className="text-sm text-slate-600">{newsError}</p>
            </div>
            <button
              type="button"
              onClick={onRetryNews}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.states.retry}</span>
            </button>
          </div>
        ) : displayedArticles.length === 0 ? (
          <div className="rounded-xl border border-slate-200 p-12 text-center text-sm text-slate-600">
            {searchQuery.trim() ? t.search.noResults : t.states.noArticlesCategory}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedArticles.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                categories={categories}
                lang={lang}
                t={t}
                onSelect={onSelectArticle}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Full 8-Section Editorial Homepage
  const leadStory = articles.find((a) => a.isBreaking) ?? articles[0] ?? null;
  const sideDispatch = articles.filter((a) => a.id !== leadStory?.id).slice(0, 4);
  const topHeadlines = articles.slice(1, 5);
  const latestWithImages = articles.filter((a) => a.id !== leadStory?.id).slice(0, 6);
  const trendingStories = articles.slice(0, 6);

  const sciTechArticles = articles
    .filter((a) => a.category === 'science' || a.category === 'technology')
    .slice(0, 4);
  const recommendedArticles = articles
    .filter(
      (a) =>
        a.category === 'education' ||
        a.category === 'health' ||
        a.category === 'business' ||
        a.isFeatured
    )
    .slice(0, 4);
  const fallbackRecommended =
    recommendedArticles.length > 0 ? recommendedArticles : articles.slice(4, 8);

  const featuredEducationalVideos = videos
    .filter((v) => v.category === 'education' || v.category === 'science')
    .slice(0, 3);
  const documentaryVideos = videos
    .filter((v) => v.category === 'documentary' || v.isFeaturedDocumentary)
    .slice(0, 3);
  const displayDocs =
    documentaryVideos.length > 0 ? documentaryVideos : videos.slice(0, 3);

  return (
    <div className="space-y-16 pb-16">
      {/* Status Banner if partial or Facebook unconfigured */}
      {(newsStatus === 'partial' || (facebookStatus && facebookStatus.status !== 'ok')) && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-2">
          {newsStatus === 'partial' && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-[#0A1628] flex items-center justify-between gap-3">
              <span>{t.states.partialFeedNotice}</span>
              <button
                type="button"
                onClick={onRetryNews}
                className="font-semibold text-[#1D4ED8] hover:underline shrink-0"
              >
                {t.states.retry}
              </button>
            </div>
          )}
          {facebookStatus && facebookStatus.status !== 'ok' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
              {facebookStatus.status === 'unconfigured'
                ? t.states.facebookUnconfiguredNewsNotice
                : facebookStatus.message}
            </div>
          )}
        </div>
      )}

      {/* 1. BREAKING NEWS & LEAD DISPATCH */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {loadingNews ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 border-b border-slate-200 pb-12">
            <div className="lg:col-span-8 space-y-4">
              <div className="aspect-[16/9] bg-slate-100 rounded-xl animate-pulse" />
              <div className="h-8 w-3/4 bg-slate-100 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
            </div>
            <div className="lg:col-span-4 space-y-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-24 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
        ) : newsError && !leadStory ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-12 text-center space-y-4">
            <AlertCircle className="w-9 h-9 text-amber-700 mx-auto" aria-hidden="true" />
            <div className="space-y-2 max-w-lg mx-auto">
              <h1 className="font-editorial text-2xl font-bold text-[#0A1628]">
                {t.states.feedUnavailableTitle}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t.states.feedUnavailableDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={onRetryNews}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{t.states.retry}</span>
            </button>
          </div>
        ) : leadStory ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-slate-200 pb-12">
            {/* Lead Story */}
            <article className="lg:col-span-8 group flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-[#1D4ED8]">
                      {t.sections.breakingKicker}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-semibold text-[#0A1628]">
                      {getCategoryLabel(leadStory.category, categories, lang)}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-600">{leadStory.sourceName}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <time dateTime={leadStory.publishedAt} className="font-mono-tabular text-slate-500">
                      {formatRelativeTime(leadStory.publishedAt, lang)}
                    </time>
                  </div>
                  <VerificationBadge status={leadStory.verificationStatus} t={t} />
                </div>

                <button
                  type="button"
                  onClick={() => onSelectArticle(leadStory)}
                  className="block w-full rounded-2xl overflow-hidden border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                >
                  <SmartImage
                    src={leadStory.imageUrl}
                    alt={leadStory.title}
                    category={leadStory.category}
                    sourceName={leadStory.sourceName}
                    aspectClass="aspect-[16/9]"
                  />
                </button>

                <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[2.65rem] font-bold text-[#0A1628] leading-[1.13] headline-balance">
                  <button
                    type="button"
                    onClick={() => onSelectArticle(leadStory)}
                    className="text-start hover:text-[#1D4ED8] transition-colors"
                  >
                    {leadStory.title}
                  </button>
                </h1>

                <p className="text-base md:text-lg text-slate-600 leading-relaxed max-w-3xl">
                  {leadStory.summary}
                </p>
              </div>

              <div className="pt-4 flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => onSelectArticle(leadStory)}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A1628] hover:text-[#1D4ED8] transition-colors"
                >
                  <span>{t.reader.readArticle}</span>
                  <ArrowIcon className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href={leadStory.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#1D4ED8]"
                >
                  <span>{leadStory.sourceDomain}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </article>

            {/* Side Editorial Wire */}
            <div className="lg:col-span-4 flex flex-col justify-between border-t lg:border-t-0 lg:border-s border-slate-200 pt-6 lg:pt-0 lg:ps-8 divide-y divide-slate-200">
              {sideDispatch.map((item) => (
                <article key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#1D4ED8]">
                      {getCategoryLabel(item.category, categories, lang)}
                    </span>
                    <time dateTime={item.publishedAt} className="font-mono-tabular">
                      {formatRelativeTime(item.publishedAt, lang)}
                    </time>
                  </div>
                  <h2 className="font-editorial text-lg font-semibold text-[#0A1628] leading-snug headline-balance">
                    <button
                      type="button"
                      onClick={() => onSelectArticle(item)}
                      className="text-start hover:text-[#1D4ED8] transition-colors"
                    >
                      {item.title}
                    </button>
                  </h2>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 truncate">{item.sourceName}</span>
                    <VerificationBadge status={item.verificationStatus} t={t} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* 2. TOP INTERNATIONAL HEADLINES */}
      {topHeadlines.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0A1628]">
              {t.sections.topHeadlines}
            </h2>
            <div className="flex items-center gap-4">
              {onOpenNewsSearch && (
                <button
                  type="button"
                  onClick={() => onOpenNewsSearch('', 'all')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.newsSearch.openDedicatedBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectCategory('world')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
              >
                <span>{t.nav.world}</span>
                <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {topHeadlines.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                categories={categories}
                lang={lang}
                t={t}
                onSelect={onSelectArticle}
                compact
              />
            ))}
          </div>
        </section>
      )}

      {/* WIKIPEDIA · IN THE NEWS DISPATCHES */}
      {wikipediaNewsArticles.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="space-y-1">
              <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0A1628]">
                {t.sections.wikipediaNews}
              </h2>
              <p className="text-xs text-slate-600">{t.sections.wikipediaNewsSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onOpenWikipediaNews) onOpenWikipediaNews();
                else onSelectCategory('world');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
            >
              <span>{t.sections.wikipediaFilterOnly}</span>
              <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {wikipediaNewsArticles.slice(0, 4).map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                categories={categories}
                lang={lang}
                t={t}
                onSelect={onSelectArticle}
                compact
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. LATEST NEWS WITH IMAGES + 4. TRENDING STORIES */}
      {latestWithImages.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Latest News with Images */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0A1628]">
                {t.sections.latestNews}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {latestWithImages.map((article) => (
                <ArticleCard
                  key={article.id}
                  article={article}
                  categories={categories}
                  lang={lang}
                  t={t}
                  onSelect={onSelectArticle}
                />
              ))}
            </div>
          </div>

          {/* 4. Trending Stories */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="font-editorial text-2xl font-bold text-[#0A1628]">
                {t.sections.trendingStories}
              </h2>
            </div>
            <ol className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-slate-50/50 px-5">
              {trendingStories.map((item, idx) => (
                <li key={item.id} className="py-4 flex items-start gap-4">
                  <span className="font-mono-tabular text-lg font-bold text-[#1D4ED8] leading-none pt-0.5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#0A1628]">
                        {getCategoryLabel(item.category, categories, lang)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.sourceName}</span>
                    </div>
                    <h3 className="font-editorial text-base font-semibold text-[#0A1628] leading-snug">
                      <button
                        type="button"
                        onClick={() => onSelectArticle(item)}
                        className="text-start hover:text-[#1D4ED8] transition-colors"
                      >
                        {item.title}
                      </button>
                    </h3>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </section>
      )}

      {/* 5. FEATURED EDUCATIONAL VIDEOS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0A1628]">
            {t.sections.featuredVideos}
          </h2>
          <button
            type="button"
            onClick={onOpenVideos}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{t.sections.viewAllVideos}</span>
            <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {loadingVideos ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="aspect-video bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : featuredEducationalVideos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredEducationalVideos.map((video) => (
              <article
                key={video.id}
                className="group border border-slate-200 rounded-xl overflow-hidden bg-white hover:border-blue-300 transition-colors flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectVideo(video)}
                  className="relative block w-full text-start"
                >
                  <SmartImage
                    src={video.thumbnailUrl}
                    alt={video.title}
                    category={video.category}
                    sourceName={video.channelName}
                    aspectClass="aspect-video"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0A1628]/90 text-white text-xs font-semibold">
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>{video.channelName}</span>
                    </span>
                  </span>
                </button>
                <div className="p-5 space-y-2">
                  <p className="text-xs font-semibold text-[#1D4ED8]">
                    {video.category === 'education'
                      ? t.videos.education
                      : video.category === 'science'
                        ? t.videos.science
                        : video.category === 'documentary'
                          ? t.videos.documentary
                          : t.videos.world}
                  </p>
                  <h3 className="font-editorial text-lg font-semibold text-[#0A1628] leading-snug">
                    <button
                      type="button"
                      onClick={() => onSelectVideo(video)}
                      className="text-start hover:text-[#1D4ED8] transition-colors"
                    >
                      {video.title}
                    </button>
                  </h3>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
            {t.states.noVideosCategory}
          </div>
        )}
      </section>

      {/* 6. POPULAR DOCUMENTARIES (DARK NAVY BAND) */}
      <section className="bg-[#0A1628] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-white/10 pb-8">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
                {t.videos.documentary}
              </p>
              <h2 className="font-editorial text-3xl md:text-4xl font-bold headline-balance">
                {t.sections.popularDocumentaries}
              </h2>
              <p className="text-sm md:text-base text-slate-300 max-w-2xl leading-relaxed">
                {t.discover.pillarDocsDesc}
              </p>
            </div>
            <div className="lg:col-span-5 flex lg:justify-end">
              <button
                type="button"
                onClick={onOpenVideos}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white text-sm font-semibold transition-colors"
              >
                <span>{t.sections.viewAllVideos}</span>
                <ArrowIcon className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 rounded-xl overflow-hidden border border-white/10 bg-[#13223B] flex flex-col justify-between">
              <img
                src="/src/assets/images/documentary_archive_cinema_1796983921010.jpg"
                alt={t.sections.popularDocumentaries}
                loading="lazy"
                className="w-full aspect-[16/10] object-cover"
              />
              <div className="p-6 space-y-3">
                <h3 className="font-editorial text-xl font-bold text-white">
                  {t.discover.pillarDocsTitle}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {t.videos.centerSubtitle}
                </p>
                <button
                  type="button"
                  onClick={onOpenDiscover}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:underline"
                >
                  <span>{t.sections.exploreDiscover}</span>
                  <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              {displayDocs.map((doc) => (
                <article
                  key={doc.id}
                  className="group flex flex-col sm:flex-row gap-4 p-4 rounded-xl bg-[#13223B] border border-white/10 hover:border-blue-400/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectVideo(doc)}
                    className="relative sm:w-52 shrink-0 rounded-lg overflow-hidden"
                  >
                    <SmartImage
                      src={doc.thumbnailUrl}
                      alt={doc.title}
                      category={doc.category}
                      sourceName={doc.channelName}
                      aspectClass="aspect-video"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/10 transition-colors">
                      <span className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                  <div className="flex flex-col justify-between min-w-0 space-y-2">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-blue-300">{doc.channelName}</p>
                      <h3 className="font-editorial text-lg font-bold text-white leading-snug">
                        <button
                          type="button"
                          onClick={() => onSelectVideo(doc)}
                          className="text-start hover:text-blue-300 transition-colors"
                        >
                          {doc.title}
                        </button>
                      </h3>
                      <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                        {doc.description}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. SCIENCE AND TECHNOLOGY DISCOVERIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0A1628]">
            {t.sections.scienceTech}
          </h2>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onSelectCategory('science')}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
            >
              {t.nav.science}
            </button>
            <button
              type="button"
              onClick={() => onSelectCategory('technology')}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
            >
              {t.nav.technology}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 bg-[#0A1628] text-white flex flex-col">
            <img
              src="/src/assets/images/science_observatory_study_1796983920851.jpg"
              alt={t.sections.scienceTech}
              loading="lazy"
              className="w-full aspect-[4/3] object-cover"
            />
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-blue-300">{t.discover.pillarScienceTitle}</p>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {t.discover.pillarScienceDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('science')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:underline"
              >
                <span>{t.discover.browseTopic}</span>
                <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {sciTechArticles.length > 0 ? (
              sciTechArticles.map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  categories={categories}
                  lang={lang}
                  t={t}
                  onSelect={onSelectArticle}
                  compact
                />
              ))
            ) : (
              <div className="sm:col-span-2 rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600 flex items-center justify-center">
                {t.states.noArticlesCategory}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 8. RECOMMENDED ARTICLES */}
      {fallbackRecommended.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="font-editorial text-2xl md:text-3xl font-bold text-[#0A1628]">
              {t.sections.recommendedArticles}
            </h2>
            <button
              type="button"
              onClick={() => onSelectCategory('education')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
            >
              <span>{t.nav.education}</span>
              <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {fallbackRecommended.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                categories={categories}
                lang={lang}
                t={t}
                onSelect={onSelectArticle}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
