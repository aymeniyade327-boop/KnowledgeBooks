import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Code2,
  Cpu,
  ExternalLink,
  Film,
  Globe,
  Globe2,
  GraduationCap,
  Image as ImageIcon,
  Loader2,
  Microscope,
  Newspaper,
  Play,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AiAnswerData,
  Language,
  SearchCategory,
  SearchResponse,
  SearchResultItem,
  SearchSourceKind,
  SortOrder,
  VideoItem,
} from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import { formatRelativeTime } from '../utils/formatters.ts';
import { SmartImage } from './SmartImage.tsx';
import { VerificationBadge } from './VerificationBadge.tsx';

interface SearchResultsViewProps {
  lang: Language;
  t: TranslationDictionary;
  searchResponse: SearchResponse | null;
  loading: boolean;
  loadingMore?: boolean;
  error: string | null;
  aiAnswer: AiAnswerData | null;
  loadingAi: boolean;
  category: SearchCategory;
  sort: SortOrder;
  sourceFilter: 'all' | SearchSourceKind;
  verifiedOnly: boolean;
  onCategoryChange: (cat: SearchCategory) => void;
  onSortChange: (sort: SortOrder) => void;
  onSourceFilterChange: (src: 'all' | SearchSourceKind) => void;
  onVerifiedOnlyChange: (val: boolean) => void;
  onPageChange: (page: number) => void;
  onLoadMore?: () => void;
  onRetryAi?: () => void;
  onSelectVideo: (video: VideoItem) => void;
  onQuickSearch: (query: string) => void;
}

const CATEGORIES: SearchCategory[] = [
  'all',
  'web',
  'books',
  'academic',
  'videos',
  'news',
  'programming',
  'images',
  'science',
  'education',
  'technology',
];

function getCategoryIcon(cat: SearchCategory) {
  switch (cat) {
    case 'web':
      return Globe;
    case 'academic':
      return GraduationCap;
    case 'programming':
      return Code2;
    case 'news':
      return Newspaper;
    case 'images':
      return ImageIcon;
    case 'videos':
      return Film;
    case 'science':
      return Microscope;
    case 'technology':
      return Cpu;
    case 'books':
      return BookOpen;
    default:
      return Globe2;
  }
}

function getPaginationWindow(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

function formatPublishedLabel(iso: string, lang: Language): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : lang === 'fr' ? 'fr-FR' : 'en-US';
  const dateStr = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
  const rel = formatRelativeTime(iso, lang);
  return rel ? `${dateStr} (${rel})` : dateStr;
}

export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  lang,
  t,
  searchResponse,
  loading,
  loadingMore = false,
  error,
  aiAnswer,
  loadingAi,
  category,
  sort,
  sourceFilter,
  verifiedOnly,
  onCategoryChange,
  onSortChange,
  onSourceFilterChange,
  onVerifiedOnlyChange,
  onPageChange,
  onLoadMore,
  onRetryAi,
  onSelectVideo,
  onQuickSearch,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const PrevIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const NextIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  function openResultVideo(item: SearchResultItem) {
    if (!item.youtubeId) return;
    onSelectVideo({
      id: item.id,
      youtubeId: item.youtubeId,
      title: item.title,
      description: item.description,
      category: 'education',
      language: lang,
      channelName: item.authorOrChannel || item.sourceName,
      thumbnailUrl: item.imageUrl || `https://i.ytimg.com/vi/${item.youtubeId}/hqdefault.jpg`,
      publishedAt: item.publishedAt || new Date().toISOString(),
      sourceUrl: item.url,
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Category Tabs + Advanced Filter Toggle */}
      <div className="border-b border-slate-200 pb-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {CATEGORIES.map((cat) => {
            const Icon = getCategoryIcon(cat);
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryChange(cat)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0A1628] text-white'
                    : 'text-slate-600 hover:text-[#0A1628] hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.searchEngine.categories[cat]}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setFiltersOpen((prev) => !prev)}
          aria-expanded={filtersOpen}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold self-start lg:self-auto shrink-0 transition-colors ${
            filtersOpen
              ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.searchEngine.filters.advancedFilters}</span>
        </button>
      </div>

      {/* Advanced Search Filters Drawer */}
      {filtersOpen && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <label htmlFor="sort-select" className="text-xs font-semibold text-slate-700 shrink-0">
              {t.searchEngine.filters.sortBy}
            </label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) => onSortChange(e.target.value as SortOrder)}
              className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#0A1628]"
            >
              <option value="relevance">{t.searchEngine.filters.relevance}</option>
              <option value="newest">{t.searchEngine.filters.newest}</option>
            </select>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <label htmlFor="source-select" className="text-xs font-semibold text-slate-700 shrink-0">
              {t.searchEngine.filters.sourceLabel}
            </label>
            <select
              id="source-select"
              value={sourceFilter}
              onChange={(e) => onSourceFilterChange(e.target.value as 'all' | SearchSourceKind)}
              className="w-full sm:w-auto max-w-full min-w-0 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#0A1628]"
            >
              <option value="all">{t.searchEngine.filters.allSources}</option>
              <option value="brave">{t.searchEngine.filters.braveSource}</option>
              <option value="searxng">{t.searchEngine.filters.searxngSource}</option>
              <option value="oxford">{t.searchEngine.filters.oxfordSource}</option>
              <option value="google">{t.searchEngine.filters.google}</option>
              <option value="news">{t.searchEngine.filters.newsSource}</option>
              <option value="openalex">{t.searchEngine.filters.sciencePapers}</option>
              <option value="crossref">{t.searchEngine.filters.crossrefSource}</option>
              <option value="googlebooks">{t.searchEngine.filters.googleBooksSource}</option>
              <option value="openlibrary">{t.searchEngine.filters.booksSource}</option>
              <option value="stackexchange">{t.searchEngine.filters.stackexchangeSource}</option>
              <option value="github">{t.searchEngine.filters.githubSource}</option>
              <option value="nominatim">{t.searchEngine.filters.nominatimSource}</option>
              <option value="youtube">{t.searchEngine.filters.videosSource}</option>
              <option value="wikimedia">{t.searchEngine.filters.imagesSource}</option>
              <option value="facebook">{t.searchEngine.filters.facebookSource}</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => onVerifiedOnlyChange(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{t.searchEngine.filters.verifiedOnly}</span>
          </label>
        </div>
      )}

      {/* Result Metrics, Smart Query Focus & Transparent Multi-Source Fallback Status */}
      {searchResponse && !loading && (() => {
        const ss = searchResponse.sourcesStatus;
        const sourceEntries: Array<{ key: string; label: string; status: string }> = [
          ...(ss.brave && ss.brave !== 'unconfigured' ? [{ key: 'brave', label: t.searchEngine.sourceShortNames.brave, status: ss.brave }] : []),
          ...(ss.searxng && ss.searxng !== 'unconfigured' ? [{ key: 'searxng', label: t.searchEngine.sourceShortNames.searxng, status: ss.searxng }] : []),
          ...(ss.oxford ? [{ key: 'oxford', label: t.searchEngine.sourceShortNames.oxford, status: ss.oxford }] : []),
          { key: 'openalex', label: t.searchEngine.sourceShortNames.openalex, status: ss.openalex },
          ...(ss.crossref ? [{ key: 'crossref', label: t.searchEngine.sourceShortNames.crossref, status: ss.crossref }] : []),
          { key: 'openlibrary', label: t.searchEngine.sourceShortNames.openlibrary, status: ss.openlibrary },
          ...(ss.googlebooks ? [{ key: 'googlebooks', label: t.searchEngine.sourceShortNames.googlebooks, status: ss.googlebooks }] : []),
          ...(ss.stackexchange ? [{ key: 'stackexchange', label: t.searchEngine.sourceShortNames.stackexchange, status: ss.stackexchange }] : []),
          ...(ss.github ? [{ key: 'github', label: t.searchEngine.sourceShortNames.github, status: ss.github }] : []),
          ...(ss.nominatim ? [{ key: 'nominatim', label: t.searchEngine.sourceShortNames.nominatim, status: ss.nominatim }] : []),
          ...(ss.google === 'ok' ? [{ key: 'google', label: t.searchEngine.sourceShortNames.google, status: ss.google }] : []),
        ];

        const unavailableList = [
          ...(ss.brave && ss.brave !== 'ok' && ss.brave !== 'unconfigured' ? [t.searchEngine.sourceShortNames.brave] : []),
          ...(ss.searxng && ss.searxng !== 'ok' && ss.searxng !== 'unconfigured' ? [t.searchEngine.sourceShortNames.searxng] : []),
          ...(ss.oxford && ss.oxford !== 'ok' ? [t.searchEngine.sourceShortNames.oxford] : []),
          ...(ss.openalex !== 'ok' ? [t.searchEngine.sourceShortNames.openalex] : []),
          ...(ss.crossref && ss.crossref !== 'ok' ? [t.searchEngine.sourceShortNames.crossref] : []),
          ...(ss.openlibrary !== 'ok' ? [t.searchEngine.sourceShortNames.openlibrary] : []),
          ...(ss.googlebooks && ss.googlebooks !== 'ok' ? [t.searchEngine.sourceShortNames.googlebooks] : []),
          ...(ss.stackexchange && ss.stackexchange !== 'ok' ? [t.searchEngine.sourceShortNames.stackexchange] : []),
          ...(ss.github && ss.github !== 'ok' ? [t.searchEngine.sourceShortNames.github] : []),
          ...(ss.nominatim && ss.nominatim !== 'ok' ? [t.searchEngine.sourceShortNames.nominatim] : []),
          ...(ss.google === 'error' || ss.google === 'rate_limited' ? [t.searchEngine.sourceShortNames.google] : []),
        ];

        const showUnderstoodChip =
          Boolean(searchResponse.isLongQuestion) &&
          Boolean(searchResponse.understoodQuery) &&
          searchResponse.understoodQuery!.toLowerCase() !== searchResponse.query.toLowerCase();

        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
              <span className="font-mono-tabular font-semibold text-[#0A1628]">
                {searchResponse.totalResults} {t.searchEngine.resultsCount}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {(searchResponse.latencyMs / 1000).toFixed(2)} {t.searchEngine.secUnit}
              </span>
              {showUnderstoodChip && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#1D4ED8] font-medium">
                    {t.searchEngine.understoodQueryLabel}: “{searchResponse.understoodQuery}”
                  </span>
                </>
              )}
              {sourceEntries.map((entry) => (
                <React.Fragment key={entry.key}>
                  <span aria-hidden="true">·</span>
                  <span className={entry.status === 'ok' ? 'text-slate-600' : 'text-amber-700'}>
                    {entry.label} ({t.searchEngine.sourceStatus[entry.status as keyof typeof t.searchEngine.sourceStatus] ?? entry.status})
                  </span>
                </React.Fragment>
              ))}
            </div>

            {unavailableList.length > 0 && searchResponse.totalResults > 0 && (
              <p className="text-xs text-amber-900 bg-amber-50/70 border border-amber-200 rounded-lg px-3.5 py-2">
                {t.searchEngine.fallbackNoticePrefix}
                {unavailableList.join(' · ')}
                {t.searchEngine.fallbackNoticeSuffix}
              </p>
            )}

            {sourceFilter === 'brave' && ss.brave && ss.brave !== 'ok' && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2">
                {ss.brave === 'unconfigured' ? t.searchEngine.braveUnconfiguredNotice : ss.braveMessage}
              </p>
            )}

            {sourceFilter === 'searxng' && ss.searxng && ss.searxng !== 'ok' && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2">
                {ss.searxng === 'unconfigured' ? t.searchEngine.searxngUnconfiguredNotice : ss.searxngMessage}
              </p>
            )}

            {sourceFilter === 'openalex' && ss.openalex !== 'ok' && Boolean(ss.openalexMessage) && (
              <p className="text-xs text-amber-900 bg-amber-50/70 border border-amber-200 rounded-lg px-3.5 py-2">
                {ss.openalexMessage}
              </p>
            )}

            {sourceFilter === 'google' && ss.google !== 'ok' && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2">
                {ss.google === 'unconfigured'
                  ? t.searchEngine.googleUnconfiguredNotice
                  : ss.googleMessage}
              </p>
            )}

            {sourceFilter === 'facebook' &&
              ss.facebook !== 'ok' &&
              Boolean(ss.facebookMessage) && (
                <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2">
                  {ss.facebook === 'unconfigured'
                    ? t.searchEngine.facebookUnconfiguredNotice
                    : ss.facebookMessage}
                </p>
              )}
          </div>
        );
      })()}

      {/* Loading State */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-5">
            <div className="h-44 bg-slate-100 rounded-2xl animate-pulse" />
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="h-3 w-1/4 bg-slate-100 rounded" />
                <div className="h-5 w-3/4 bg-slate-100 rounded" />
                <div className="h-3 w-full bg-slate-100 rounded" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-4">
            <div className="h-80 bg-slate-100 rounded-2xl animate-pulse" />
          </div>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-amber-700 mx-auto" aria-hidden="true" />
          <p className="text-sm text-slate-700">{error}</p>
        </div>
      ) : searchResponse ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* MAIN RESULTS + AI SYNTHESIS COLUMN */}
          <div className="lg:col-span-8 space-y-6">
            {/* AI KNOWLEDGE SYNTHESIS */}
            {category !== 'images' && searchResponse.allResultsForAi.length > 0 && (
              <section className="rounded-2xl border border-blue-200 bg-gradient-to-b from-blue-50/50 to-white p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                    <h2 className="font-editorial text-lg font-bold text-[#0A1628]">
                      {t.aiAnswer.title}
                    </h2>
                  </div>
                  <span className="text-xs font-medium text-[#1D4ED8]">
                    {t.aiAnswer.aiGeneratedBadge}
                  </span>
                </div>

                {loadingAi ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-500">{t.aiAnswer.loading}</p>
                    <div className="h-4 w-5/6 bg-blue-100/60 rounded animate-pulse" />
                    <div className="h-4 w-2/3 bg-blue-100/60 rounded animate-pulse" />
                  </div>
                ) : aiAnswer?.status === 'ok' ? (
                  <div className="space-y-5">
                    {/* 1. Directly Sourced Facts */}
                    {aiAnswer.sourcedFacts.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#0A1628]">
                          <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                          <span>{t.aiAnswer.sourcedFactsHeading}</span>
                          <span className="font-normal text-slate-500">
                            · {t.aiAnswer.sourcedFactsBadge}
                          </span>
                        </div>
                        <ul className="space-y-2">
                          {aiAnswer.sourcedFacts.map((item, idx) => (
                            <li
                              key={idx}
                              className="text-sm text-[#0A1628] leading-relaxed flex items-start gap-2"
                            >
                              <span className="text-[#1D4ED8] font-bold mt-0.5">•</span>
                              <span>
                                {item.fact}{' '}
                                <span className="inline-flex flex-wrap gap-1 align-baseline">
                                  {item.citationIndices.map((cIdx) => {
                                    const cit = aiAnswer.citations.find((c) => c.index === cIdx);
                                    if (!cit) return null;
                                    return (
                                      <a
                                        key={cIdx}
                                        href={cit.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={`${cit.title} (${cit.sourceName})`}
                                        className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-100 hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-white font-mono-tabular text-[11px] font-semibold transition-colors"
                                      >
                                        [{cIdx}]
                                      </a>
                                    );
                                  })}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 2. AI-Generated Synthesis Explanation */}
                    {aiAnswer.aiExplanation && (
                      <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-1.5">
                        <p className="text-xs font-semibold text-slate-500">
                          {t.aiAnswer.aiExplanationHeading} · {t.aiAnswer.aiGeneratedBadge}
                        </p>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {aiAnswer.aiExplanation}
                        </p>
                      </div>
                    )}

                    {/* 3. Clickable Citations Strip */}
                    {aiAnswer.citations.length > 0 && (
                      <div className="pt-2 border-t border-blue-100 space-y-2">
                        <p className="text-xs font-semibold text-slate-600">
                          {t.aiAnswer.citationsHeading}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {aiAnswer.citations.map((cit) => (
                            <a
                              key={cit.index}
                              href={cit.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#1D4ED8] text-xs text-[#0A1628] transition-colors max-w-xs"
                            >
                              <span className="font-mono-tabular font-bold text-[#1D4ED8]">
                                [{cit.index}]
                              </span>
                              <span className="truncate">{cit.sourceName}</span>
                              <ArrowUpRight className="w-3 h-3 shrink-0 text-slate-400" />
                            </a>
                          ))}
                        </div>
                        <p className="text-[11px] text-slate-500">{t.aiAnswer.disclaimer}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold text-[#0A1628]">{t.aiAnswer.unavailableTitle}</p>
                      <p className="leading-relaxed break-words">{aiAnswer?.errorMessage}</p>
                    </div>
                    {onRetryAi && (
                      <button
                        type="button"
                        onClick={onRetryAi}
                        disabled={loadingAi}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 bg-white hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-[#0A1628] text-xs font-semibold transition-colors shrink-0 self-start sm:self-center disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.aiAnswer.retryBtn}</span>
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* EMPTY RESULTS */}
            {searchResponse.results.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                <h3 className="font-editorial text-xl font-bold text-[#0A1628]">
                  {t.searchEngine.noResultsTitle}
                </h3>
                <p className="text-sm text-slate-600">{t.searchEngine.noResultsDesc}</p>
              </div>
            ) : category === 'images' ? (
              /* IMAGES GRID */
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {searchResponse.results.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group border border-slate-200 rounded-xl overflow-hidden bg-white hover:border-[#1D4ED8] transition-colors flex flex-col"
                  >
                    <SmartImage
                      src={item.imageUrl}
                      alt={item.title}
                      category={item.category}
                      sourceName={item.sourceName}
                      aspectClass="aspect-[4/3]"
                    />
                    <div className="p-3 space-y-1">
                      <p className="text-xs font-semibold text-[#0A1628] line-clamp-1 group-hover:text-[#1D4ED8]">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{item.sourceName}</p>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              /* STANDARD & VIDEO / NEWS / SCIENCE / BOOKS SEARCH RESULTS */
              <div className="space-y-4">
                {searchResponse.results.map((item) => (
                  <article
                    key={item.id}
                    className="border border-slate-200 rounded-xl p-5 bg-white hover:border-blue-300 transition-colors flex flex-col sm:flex-row gap-4 justify-between"
                  >
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-semibold text-[#1D4ED8]">{item.sourceName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[200px]">{item.domain}</span>
                        {item.authorOrChannel && !item.sourceName.includes(item.authorOrChannel) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[180px] text-slate-600">{item.authorOrChannel}</span>
                          </>
                        )}
                        {item.publishedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <time dateTime={item.publishedAt} className="font-mono-tabular">
                              {formatPublishedLabel(item.publishedAt, lang)}
                            </time>
                          </>
                        )}
                        {item.verificationStatus && (
                          <>
                            <span aria-hidden="true">·</span>
                            <VerificationBadge status={item.verificationStatus} t={t} />
                          </>
                        )}
                      </div>

                      <h3 className="font-editorial text-lg md:text-xl font-semibold text-[#0A1628] leading-snug break-words">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[#1D4ED8] hover:underline inline-flex items-baseline gap-1.5 max-w-full break-words"
                        >
                          <span className="min-w-0 break-words">{item.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 inline" />
                        </a>
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed line-clamp-3 break-words">
                        {item.description}
                      </p>

                      <p className="text-[11px] text-slate-400 truncate max-w-full" dir="ltr">
                        {item.url}
                      </p>

                      {item.youtubeId && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => openResultVideo(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                            <span>{t.searchEngine.watchVideo}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {item.imageUrl && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-36 md:w-44 shrink-0 rounded-lg overflow-hidden border border-slate-100 self-start"
                      >
                        <SmartImage
                          src={item.imageUrl}
                          alt={item.title}
                          category={item.category}
                          sourceName={item.sourceName}
                          aspectClass="aspect-[4/3]"
                        />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )}

            {/* LOAD MORE RESULTS */}
            {onLoadMore && searchResponse.page < searchResponse.totalPages && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={onLoadMore}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#0A1628] bg-white hover:bg-[#0A1628] text-[#0A1628] hover:text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{loadingMore ? t.searchEngine.loadingMoreBtn : t.searchEngine.loadMoreBtn}</span>
                </button>
              </div>
            )}

            {/* PAGINATION */}
            {searchResponse.totalPages > 1 && (
              <nav
                aria-label={t.searchEngine.paginationAria}
                className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 sm:gap-4"
              >
                <button
                  type="button"
                  disabled={searchResponse.page <= 1}
                  onClick={() => onPageChange(searchResponse.page - 1)}
                  className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A1628] hover:border-[#1D4ED8] disabled:opacity-40"
                >
                  <PrevIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.searchEngine.paginationPrev}</span>
                </button>

                <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
                  {getPaginationWindow(searchResponse.page, searchResponse.totalPages).map((p, idx) =>
                    p === 'ellipsis' ? (
                      <span key={`e-${idx}`} className="px-1.5 text-xs text-slate-400">
                        …
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => onPageChange(p)}
                        className={`w-8 h-8 rounded-lg font-mono-tabular text-xs font-semibold transition-colors ${
                          p === searchResponse.page
                            ? 'bg-[#0A1628] text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  disabled={searchResponse.page >= searchResponse.totalPages}
                  onClick={() => onPageChange(searchResponse.page + 1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A1628] hover:border-[#1D4ED8] disabled:opacity-40"
                >
                  <span>{t.searchEngine.paginationNext}</span>
                  <NextIcon className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>

          {/* KNOWLEDGE PANEL SIDEBAR */}
          <aside className="lg:col-span-4 space-y-6">
            {searchResponse.knowledgePanel ? (
              <div className="border border-slate-200 rounded-2xl bg-white overflow-hidden">
                <div className="bg-[#0A1628] text-white px-5 py-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                    {t.knowledgePanel.heading}
                  </span>
                  <span className="text-xs text-slate-300 truncate max-w-[160px]">
                    {searchResponse.knowledgePanel.sourceLabel}
                  </span>
                </div>

                {searchResponse.knowledgePanel.imageUrl && (
                  <SmartImage
                    src={searchResponse.knowledgePanel.imageUrl}
                    alt={searchResponse.knowledgePanel.title}
                    category="education"
                    sourceName={searchResponse.knowledgePanel.sourceLabel}
                    aspectClass="aspect-[16/10]"
                  />
                )}

                <div className="p-5 space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-editorial text-2xl font-bold text-[#0A1628]">
                      {searchResponse.knowledgePanel.title}
                    </h2>
                    {searchResponse.knowledgePanel.subtitle && (
                      <p className="text-xs font-medium text-[#1D4ED8]">
                        {searchResponse.knowledgePanel.subtitle}
                      </p>
                    )}
                  </div>

                  {/* Short Explanation */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-500">
                      {t.knowledgePanel.overview}
                    </p>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {searchResponse.knowledgePanel.summary}
                    </p>
                  </div>

                  {/* Important Facts */}
                  {searchResponse.knowledgePanel.facts.length > 0 && (
                    <div className="border-t border-slate-100 pt-4 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-500">
                        {t.knowledgePanel.importantFacts}
                      </p>
                      <dl className="divide-y divide-slate-100 text-xs">
                        {searchResponse.knowledgePanel.facts.map((f, i) => (
                          <div
                            key={i}
                            className="py-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-3"
                          >
                            <dt className="font-semibold text-slate-600 shrink-0">{f.label}</dt>
                            <dd className="text-[#0A1628] text-start sm:text-end break-words min-w-0">
                              {f.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}

                  <a
                    href={searchResponse.knowledgePanel.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
                  >
                    <span>{t.knowledgePanel.openSource}</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>

                  {/* Authorized Images */}
                  {searchResponse.knowledgePanel.images.length > 0 && (
                    <div className="border-t border-slate-100 pt-4 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-500">
                        {t.knowledgePanel.authorizedImages}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {searchResponse.knowledgePanel.images.map((img, i) => (
                          <a
                            key={i}
                            href={img.pageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={img.title}
                            className="rounded-lg overflow-hidden border border-slate-200 hover:border-[#1D4ED8]"
                          >
                            <SmartImage
                              src={img.imageUrl}
                              alt={img.title}
                              category="images"
                              sourceName={img.sourceName}
                              aspectClass="aspect-[4/3]"
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Related Articles */}
                  {searchResponse.knowledgePanel.relatedArticles.length > 0 && (
                    <div className="border-t border-slate-100 pt-4 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-500">
                        {t.knowledgePanel.relatedArticles}
                      </p>
                      <div className="space-y-2">
                        {searchResponse.knowledgePanel.relatedArticles.map((rel, i) => (
                          <div key={i} className="text-xs space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onQuickSearch(rel.title)}
                                className="font-semibold text-[#0A1628] hover:text-[#1D4ED8] text-start line-clamp-1"
                              >
                                {rel.title}
                              </button>
                              <a
                                href={rel.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={t.searchEngine.openSource}
                                className="text-slate-400 hover:text-[#1D4ED8] shrink-0"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </a>
                            </div>
                            <p className="text-[11px] text-slate-500">{rel.sourceName}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Related Educational Videos */}
                  {searchResponse.knowledgePanel.relatedVideos.length > 0 && (
                    <div className="border-t border-slate-100 pt-4 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-500">
                        {t.knowledgePanel.relatedVideos}
                      </p>
                      <div className="space-y-2.5">
                        {searchResponse.knowledgePanel.relatedVideos.map((vid) => (
                          <button
                            key={vid.id}
                            type="button"
                            onClick={() => onSelectVideo(vid)}
                            className="w-full flex items-center gap-3 text-start group"
                          >
                            <div className="relative w-24 shrink-0 rounded-lg overflow-hidden">
                              <SmartImage
                                src={vid.thumbnailUrl}
                                alt={vid.title}
                                category={vid.category}
                                sourceName={vid.channelName}
                                aspectClass="aspect-video"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                                <Play className="w-3.5 h-3.5 text-white fill-current" />
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#0A1628] group-hover:text-[#1D4ED8] line-clamp-2">
                                {vid.title}
                              </p>
                              <p className="text-[11px] text-slate-500">{vid.channelName}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-2xl p-6 bg-slate-50/70 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  {t.knowledgePanel.heading}
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {t.discover.sourceDirectoryDesc}
                </p>
              </div>
            )}
          </aside>
        </div>
      ) : null}
    </div>
  );
};
