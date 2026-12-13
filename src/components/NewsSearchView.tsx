import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Newspaper,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  CategoryItem,
  Language,
  NewsArticle,
  NewsSearchLangScope,
  NewsSearchResponse,
  NewsSearchSourceFilter,
  SortOrder,
  VerificationStatus,
} from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import { ArticleCard } from './ArticleCard.tsx';

interface NewsSearchViewProps {
  lang: Language;
  t: TranslationDictionary;
  categories: CategoryItem[];
  query: string;
  langScope: NewsSearchLangScope;
  category: string;
  sourceFilter: NewsSearchSourceFilter;
  verification: 'all' | VerificationStatus;
  sort: SortOrder;
  page: number;
  response: NewsSearchResponse | null;
  loading: boolean;
  error: string | null;
  onSubmitSearch: (nextQuery: string) => void;
  onLangScopeChange: (scope: NewsSearchLangScope) => void;
  onCategoryChange: (cat: string) => void;
  onSourceChange: (src: NewsSearchSourceFilter) => void;
  onVerificationChange: (ver: 'all' | VerificationStatus) => void;
  onSortChange: (sort: SortOrder) => void;
  onPageChange: (page: number) => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export const NewsSearchView: React.FC<NewsSearchViewProps> = ({
  lang,
  t,
  categories,
  query,
  langScope,
  category,
  sourceFilter,
  verification,
  sort,
  page,
  response,
  loading,
  error,
  onSubmitSearch,
  onLangScopeChange,
  onCategoryChange,
  onSourceChange,
  onVerificationChange,
  onSortChange,
  onPageChange,
  onResetFilters,
  onRetry,
  onSelectArticle,
}) => {
  const [draftQuery, setDraftQuery] = useState(query);

  useEffect(() => {
    setDraftQuery(query);
  }, [query]);

  const PrevIcon = lang === 'ar' ? ChevronRight : ChevronLeft;
  const NextIcon = lang === 'ar' ? ChevronLeft : ChevronRight;

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmitSearch(draftQuery.trim());
  }

  function handleClear() {
    setDraftQuery('');
    onSubmitSearch('');
  }

  const articles = response?.articles ?? [];
  const totalResults = response?.totalResults ?? 0;
  const totalPages = response?.totalPages ?? 1;
  const sourcesChecked = response?.sourcesChecked ?? [];
  const facebookStatus = response?.facebookStatus;

  return (
    <div className="pb-16">
      {/* Editorial News Search Engine Hero Band */}
      <section className="bg-gradient-to-b from-[#0A1628] via-[#0F213E] to-[#13294B] text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12 space-y-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-blue-300">
              <Newspaper className="w-4 h-4" aria-hidden="true" />
              <span>KnowledgeBooks · {t.newsSearch.navLabel}</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight headline-balance">
              {t.newsSearch.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {t.newsSearch.subtitle}
            </p>
          </div>

          {/* Dedicated All-News Search Input */}
          <form onSubmit={handleFormSubmit} className="space-y-3" role="search" aria-label={t.newsSearch.title}>
            <div className="flex items-center min-w-0 bg-white text-[#0A1628] rounded-xl border border-slate-200 shadow-lg focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-blue-400/40 px-3 sm:px-4 py-1.5 sm:py-2 gap-2 sm:gap-3">
              <Search className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={draftQuery}
                onChange={(e) => setDraftQuery(e.target.value)}
                placeholder={t.newsSearch.placeholder}
                className="flex-1 bg-transparent py-2 text-sm sm:text-base text-[#0A1628] placeholder:text-slate-400 focus:outline-none min-w-0"
              />
              {draftQuery.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="p-1.5 rounded-md text-slate-400 hover:text-[#0A1628] hover:bg-slate-100 transition-colors shrink-0"
                  aria-label={t.newsSearch.clear}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                className="px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-600 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                {t.newsSearch.searchBtn}
              </button>
            </div>

            {/* Quick News Topics */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="text-slate-400 font-medium">{t.newsSearch.quickTopicsLabel}</span>
              {t.newsSearch.quickTopics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => {
                    setDraftQuery(topic);
                    onSubmitSearch(topic);
                  }}
                  className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15 transition-colors"
                >
                  {topic}
                </button>
              ))}
            </div>
          </form>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="border-b border-slate-200 bg-slate-50/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 me-1">
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.searchEngine.filters.advancedFilters}</span>
            </div>

            {/* Language Scope */}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 max-w-full min-w-0">
              <Globe2 className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
              <span className="sr-only">{t.newsSearch.langScopeLabel}</span>
              <select
                value={langScope}
                onChange={(e) => onLangScopeChange(e.target.value as NewsSearchLangScope)}
                aria-label={t.newsSearch.langScopeLabel}
                className="max-w-full min-w-0 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#0A1628] focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="all">{t.newsSearch.langScopes.all}</option>
                <option value="en">{t.newsSearch.langScopes.en}</option>
                <option value="fr">{t.newsSearch.langScopes.fr}</option>
                <option value="ar">{t.newsSearch.langScopes.ar}</option>
              </select>
            </label>

            {/* Category */}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 max-w-full min-w-0">
              <span className="font-medium shrink-0">{t.newsSearch.categoryLabel}:</span>
              <select
                value={category}
                onChange={(e) => onCategoryChange(e.target.value)}
                aria-label={t.newsSearch.categoryLabel}
                className="max-w-full min-w-0 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#0A1628] focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="all">{t.newsSearch.allCategories}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.labels[lang] || cat.labels.en}
                  </option>
                ))}
              </select>
            </label>

            {/* News Source */}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 max-w-full min-w-0">
              <span className="font-medium shrink-0">{t.newsSearch.sourceLabel}:</span>
              <select
                value={sourceFilter}
                onChange={(e) => onSourceChange(e.target.value as NewsSearchSourceFilter)}
                aria-label={t.newsSearch.sourceLabel}
                className="max-w-full min-w-0 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#0A1628] focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="all">{t.newsSearch.sources.all}</option>
                <option value="press">{t.newsSearch.sources.press}</option>
                <option value="google_news">{t.newsSearch.sources.google_news}</option>
                <option value="facebook">{t.newsSearch.sources.facebook}</option>
              </select>
            </label>

            {/* Verification */}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 max-w-full min-w-0">
              <span className="font-medium shrink-0">{t.newsSearch.verificationLabel}:</span>
              <select
                value={verification}
                onChange={(e) => onVerificationChange(e.target.value as 'all' | VerificationStatus)}
                aria-label={t.newsSearch.verificationLabel}
                className="max-w-full min-w-0 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#0A1628] focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="all">{t.newsSearch.verifications.all}</option>
                <option value="verified">{t.newsSearch.verifications.verified}</option>
                <option value="unverified">{t.newsSearch.verifications.unverified}</option>
              </select>
            </label>

            {/* Sort */}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 max-w-full min-w-0">
              <span className="font-medium shrink-0">{t.newsSearch.sortLabel}:</span>
              <select
                value={sort}
                onChange={(e) => onSortChange(e.target.value as SortOrder)}
                aria-label={t.newsSearch.sortLabel}
                className="max-w-full min-w-0 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#0A1628] focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="relevance">{t.newsSearch.sorts.relevance}</option>
                <option value="newest">{t.newsSearch.sorts.newest}</option>
              </select>
            </label>
          </div>

          {/* Metrics & Sources Searched Strip */}
          {!loading && response && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1 border-t border-slate-200/70">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular font-semibold text-[#0A1628]">
                  {totalResults} {t.newsSearch.resultsLabel}
                </span>
                {query.trim() && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.search.resultsFor} “<strong className="text-[#0A1628]">{query}</strong>”
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {response.latencyMs} {t.searchEngine.msUnit}
                </span>
              </div>

              {sourcesChecked.length > 0 && (
                <div className="text-[11px] text-slate-500 truncate max-w-full">
                  <span className="font-semibold text-slate-600">{t.newsSearch.sourcesCheckedLabel}:</span>{' '}
                  {sourcesChecked.join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Results Region */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {sourceFilter === 'facebook' && facebookStatus && facebookStatus.status === 'error' && facebookStatus.message && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
            {facebookStatus.message}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-[#1D4ED8]">{t.newsSearch.loadingStatus}</p>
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
          </div>
        ) : error ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-10 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-amber-700 mx-auto" aria-hidden="true" />
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="font-editorial text-xl font-bold text-[#0A1628]">
                {t.states.feedUnavailableTitle}
              </h2>
              <p className="text-sm text-slate-600">{error}</p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.states.retry}</span>
            </button>
          </div>
        ) : articles.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-12 text-center space-y-4">
            <Newspaper className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="font-editorial text-xl font-bold text-[#0A1628]">
                {t.newsSearch.emptyTitle}
              </h2>
              <p className="text-sm text-slate-600">{t.newsSearch.emptyDesc}</p>
            </div>
            <button
              type="button"
              onClick={onResetFilters}
              className="px-4 py-2 rounded-lg bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
            >
              {t.newsSearch.resetFilters}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {articles.map((article) => (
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

            {totalPages > 1 && (
              <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                  className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A1628] hover:border-[#1D4ED8] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <PrevIcon className="w-4 h-4" aria-hidden="true" />
                  <span>{t.searchEngine.paginationPrev}</span>
                </button>

                <span className="font-mono-tabular text-xs font-semibold text-slate-600">
                  {t.searchEngine.pageLabel} {page} / {totalPages}
                </span>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => onPageChange(page + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A1628] hover:border-[#1D4ED8] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <span>{t.searchEngine.paginationNext}</span>
                  <NextIcon className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
