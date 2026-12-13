import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Loader2, LogOut, Menu, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AiAnswerData,
  CategoryItem,
  Language,
  NewsArticle,
  NewsFeedResponse,
  NewsSearchLangScope,
  NewsSearchResponse,
  NewsSearchSourceFilter,
  SearchCategory,
  SearchResponse,
  SearchSourceKind,
  SortOrder,
  VerificationStatus,
  VideoFeedResponse,
  VideoItem,
} from './types.ts';
import { TRANSLATIONS } from './i18n.ts';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { KnowledgeBooksLogo } from './components/KnowledgeBooksLogo.tsx';
import { LoginModal } from './components/LoginModal.tsx';
import { UserMenu } from './components/UserMenu.tsx';
import { ProfileModal } from './components/ProfileModal.tsx';
import { SearchHomeHero } from './components/SearchHomeHero.tsx';
import { SearchBar } from './components/SearchBar.tsx';
import { SearchResultsView } from './components/SearchResultsView.tsx';
import { NewsSearchView } from './components/NewsSearchView.tsx';
import { HomepageSections } from './components/HomepageSections.tsx';
import { ArticleReader } from './components/ArticleReader.tsx';
import { VideoCenter } from './components/VideoCenter.tsx';
import { DiscoverView } from './components/DiscoverView.tsx';
import { PublicDashboardView } from './components/PublicDashboardView.tsx';

type PageView =
  | 'home'
  | 'search'
  | 'news'
  | 'news-search'
  | 'videos'
  | 'discover'
  | 'reader'
  | 'dashboard';

function isDashboardLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const viewParam = new URLSearchParams(window.location.search).get('view')?.toLowerCase();
  return path === '/dashboard' || hash === '#/dashboard' || viewParam === 'dashboard';
}

const HISTORY_STORAGE_KEY = 'kb_search_history_v1';

function loadSavedHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

const LANG_STORAGE_KEY = 'kb_lang_v1';

function loadSavedLang(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'fr' || saved === 'ar') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

export default function App() {
  const [lang, setLang] = useState<Language>(loadSavedLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = TRANSLATIONS[lang].documentTitle;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage quota issues
    }
  }, [lang]);

  return (
    <ErrorBoundary lang={lang}>
      <AuthProvider lang={lang}>
        <KnowledgeBooksShell lang={lang} setLang={setLang} />
      </AuthProvider>
    </ErrorBoundary>
  );
}

function KnowledgeBooksShell({
  lang,
  setLang,
}: {
  lang: Language;
  setLang: React.Dispatch<React.SetStateAction<Language>>;
}) {
  const { user, authReady, signingIn, offline, authErrorKey, signInWithGoogle, signOutUser } =
    useAuth();
  const [view, setView] = useState<PageView>(() => (isDashboardLocation() ? 'dashboard' : 'home'));
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  useEffect(() => {
    function handlePopState() {
      if (isDashboardLocation()) {
        setView('dashboard');
      } else {
        setView((prev) => (prev === 'dashboard' ? 'home' : prev));
      }
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentlyDashboard = window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/dashboard';
    if (view === 'dashboard' && !currentlyDashboard) {
      window.history.replaceState(null, '', '/dashboard');
    } else if (view !== 'dashboard' && currentlyDashboard) {
      window.history.replaceState(null, '', '/');
    }
  }, [view]);

  // Search engine state
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState<SearchCategory>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('relevance');
  const [sourceFilter, setSourceFilter] = useState<'all' | SearchSourceKind>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [searchPage, setSearchPage] = useState(1);
  const [searchHistory, setSearchHistory] = useState<string[]>(loadSavedHistory);

  const [searchResponse, setSearchResponse] = useState<SearchResponse | null>(null);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingMoreSearch, setLoadingMoreSearch] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [aiAnswer, setAiAnswer] = useState<AiAnswerData | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const aiCacheRef = useRef<Map<string, AiAnswerData>>(new Map());
  const aiAbortRef = useRef<AbortController | null>(null);

  // News & Video feeds state
  const [activeNewsCategory, setActiveNewsCategory] = useState<string>('all');
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [newsStatus, setNewsStatus] = useState<'ok' | 'partial' | 'unavailable'>('ok');
  const [newsError, setNewsError] = useState<string | null>(null);
  const [loadingNews, setLoadingNews] = useState(true);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [articleReturnView, setArticleReturnView] = useState<'news' | 'news-search'>('news');
  const [sectionsMenuOpen, setSectionsMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dedicated All-News Search Engine state
  const [newsSearchQuery, setNewsSearchQuery] = useState('');
  const [newsSearchLangScope, setNewsSearchLangScope] = useState<NewsSearchLangScope>('all');
  const [newsSearchCategory, setNewsSearchCategory] = useState('all');
  const [newsSearchSource, setNewsSearchSource] = useState<NewsSearchSourceFilter>('all');
  const [newsSearchVerification, setNewsSearchVerification] = useState<'all' | VerificationStatus>('all');
  const [newsSearchSort, setNewsSearchSort] = useState<SortOrder>('relevance');
  const [newsSearchPage, setNewsSearchPage] = useState(1);
  const [newsSearchResponse, setNewsSearchResponse] = useState<NewsSearchResponse | null>(null);
  const [loadingNewsSearch, setLoadingNewsSearch] = useState(false);
  const [newsSearchError, setNewsSearchError] = useState<string | null>(null);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(searchHistory));
    } catch {
      // Ignore storage quota issues
    }
  }, [searchHistory]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/categories');
      if (!res.ok) return;
      const data = (await res.json()) as { categories: CategoryItem[] };
      setCategories(data.categories);
    } catch {
      // Keep prior categories
    }
  }, []);

  const loadNews = useCallback(async () => {
    setLoadingNews(true);
    setNewsError(null);
    try {
      const params = new URLSearchParams({
        lang,
        category: activeNewsCategory,
        q: '',
      });
      const res = await fetch(`/api/news?${params.toString()}`);
      const data = (await res.json()) as NewsFeedResponse;
      setArticles(data.articles ?? []);
      setNewsStatus(data.status ?? 'ok');
      setNewsError(data.errorMessage ?? null);
    } catch {
      setArticles([]);
      setNewsStatus('unavailable');
      setNewsError(t.states.feedUnavailableDesc);
    } finally {
      setLoadingNews(false);
    }
  }, [lang, activeNewsCategory, t.states.feedUnavailableDesc]);

  const loadVideos = useCallback(async () => {
    setLoadingVideos(true);
    setVideoError(null);
    try {
      const params = new URLSearchParams({
        lang,
        category: 'all',
        q: '',
      });
      const res = await fetch(`/api/videos?${params.toString()}`);
      const data = (await res.json()) as VideoFeedResponse;
      setVideos(data.videos ?? []);
      setVideoError(data.errorMessage ?? null);
    } catch {
      setVideos([]);
      setVideoError(t.states.feedUnavailableDesc);
    } finally {
      setLoadingVideos(false);
    }
  }, [lang, t.states.feedUnavailableDesc]);

  useEffect(() => {
    if (!authReady || !user) return;
    loadCategories();
  }, [authReady, user, loadCategories]);

  useEffect(() => {
    if (!authReady || !user) return;
    loadNews();
  }, [authReady, user, loadNews]);

  useEffect(() => {
    if (!authReady || !user) return;
    loadVideos();
  }, [authReady, user, loadVideos]);

  const fetchAiSummary = useCallback(
    async (opts: {
      query: string;
      language: Language;
      sources: SearchResponse['allResultsForAi'];
      bypassCache?: boolean;
    }) => {
      const cleanQ = opts.query.trim();
      if (!cleanQ || opts.sources.length === 0) return;

      const cacheKey = `${opts.language}::${cleanQ.toLowerCase()}::${opts.sources
        .slice(0, 5)
        .map((s) => s.url)
        .join('|')}`;

      if (!opts.bypassCache) {
        const cached = aiCacheRef.current.get(cacheKey);
        if (cached && cached.status === 'ok') {
          setAiAnswer(cached);
          setLoadingAi(false);
          return;
        }
      }

      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
      }
      const controller = new AbortController();
      aiAbortRef.current = controller;
      const timer = window.setTimeout(() => controller.abort(), 14000);

      setLoadingAi(true);
      try {
        const aiRes = await fetch('/api/search/ai-answer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: cleanQ,
            lang: opts.language,
            sources: opts.sources,
            bypassCache: Boolean(opts.bypassCache),
          }),
        });
        if (!aiRes.ok) {
          throw new Error(`HTTP ${aiRes.status}`);
        }
        const aiData = (await aiRes.json()) as AiAnswerData;
        if (aiAbortRef.current === controller) {
          setAiAnswer(aiData);
          if (aiData.status === 'ok') {
            if (aiCacheRef.current.size >= 50) {
              const firstKey = aiCacheRef.current.keys().next().value;
              if (firstKey) aiCacheRef.current.delete(firstKey);
            }
            aiCacheRef.current.set(cacheKey, aiData);
          }
        }
      } catch (err) {
        if (aiAbortRef.current === controller) {
          const isTimeout =
            err instanceof Error &&
            (err.name === 'AbortError' || err.message.toLowerCase().includes('abort'));
          setAiAnswer({
            status: 'error',
            errorMessage: isTimeout ? t.aiAnswer.timeoutError : t.aiAnswer.unavailableTitle,
            sourcedFacts: [],
            aiExplanation: '',
            citations: [],
          });
        }
      } finally {
        window.clearTimeout(timer);
        if (aiAbortRef.current === controller) {
          setLoadingAi(false);
        }
      }
    },
    [t.aiAnswer.timeoutError, t.aiAnswer.unavailableTitle]
  );

  const executeSearch = useCallback(
    async (opts: {
      query: string;
      category: SearchCategory;
      sort: SortOrder;
      source: 'all' | SearchSourceKind;
      verified: boolean;
      page: number;
      language: Language;
    }) => {
      const cleanQ = opts.query.trim();
      if (!cleanQ) return;

      setLoadingSearch(true);
      setSearchError(null);
      if (opts.page === 1) {
        if (aiAbortRef.current) {
          aiAbortRef.current.abort();
          aiAbortRef.current = null;
        }
        setAiAnswer(null);
        setLoadingAi(false);
      }

      try {
        const res =
          cleanQ.length > 1500
            ? await fetch('/api/search', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  query: cleanQ,
                  lang: opts.language,
                  category: opts.category,
                  sort: opts.sort,
                  source: opts.source,
                  verified: opts.verified,
                  page: opts.page,
                }),
              })
            : await fetch(
                `/api/search?${new URLSearchParams({
                  q: cleanQ,
                  lang: opts.language,
                  category: opts.category,
                  sort: opts.sort,
                  source: opts.source,
                  verified: String(opts.verified),
                  page: String(opts.page),
                }).toString()}`
              );
        if (!res.ok) {
          throw new Error('Search request failed');
        }
        const data = (await res.json()) as SearchResponse;
        setSearchResponse(data);
        setLoadingSearch(false);

        // Fetch grounded AI answer for non-image searches when retrieved sources exist
        if (opts.category !== 'images' && data.allResultsForAi.length > 0 && opts.page === 1) {
          void fetchAiSummary({
            query: cleanQ,
            language: opts.language,
            sources: data.allResultsForAi,
          });
        }
      } catch {
        setSearchError(t.states.feedUnavailableDesc);
        setLoadingSearch(false);
      }
    },
    [fetchAiSummary, t.states.feedUnavailableDesc]
  );

  const handleRetryAiSummary = useCallback(() => {
    if (!activeQuery || !searchResponse || searchResponse.allResultsForAi.length === 0) return;
    void fetchAiSummary({
      query: activeQuery,
      language: lang,
      sources: searchResponse.allResultsForAi,
      bypassCache: true,
    });
  }, [activeQuery, fetchAiSummary, lang, searchResponse]);

  const executeNewsSearch = useCallback(
    async (opts: {
      query: string;
      langScope: NewsSearchLangScope;
      category: string;
      sourceFilter: NewsSearchSourceFilter;
      verification: 'all' | VerificationStatus;
      sort: SortOrder;
      page: number;
    }) => {
      setLoadingNewsSearch(true);
      setNewsSearchError(null);
      try {
        const params = new URLSearchParams({
          q: opts.query.trim(),
          lang: opts.langScope,
          uiLang: lang,
          category: opts.category,
          source: opts.sourceFilter,
          verification: opts.verification,
          sort: opts.sort,
          page: String(opts.page),
        });
        const res = await fetch(`/api/news/search?${params.toString()}`);
        if (!res.ok) {
          throw new Error('News search request failed');
        }
        const data = (await res.json()) as NewsSearchResponse;
        setNewsSearchResponse(data);
        if (data.status === 'unavailable' && data.articles.length === 0) {
          setNewsSearchError(t.states.feedUnavailableDesc);
        }
      } catch {
        setNewsSearchError(t.states.feedUnavailableDesc);
      } finally {
        setLoadingNewsSearch(false);
      }
    },
    [lang, t.states.feedUnavailableDesc]
  );

  function openNewsSearchView(initialQuery = '', initialCategory = 'all') {
    const cleanQ = initialQuery.trim();
    setNewsSearchQuery(cleanQ);
    setNewsSearchCategory(initialCategory || 'all');
    setNewsSearchPage(1);
    setView('news-search');
    setSelectedArticle(null);
    setSectionsMenuOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void executeNewsSearch({
      query: cleanQ,
      langScope: newsSearchLangScope,
      category: initialCategory || 'all',
      sourceFilter: newsSearchSource,
      verification: newsSearchVerification,
      sort: newsSearchSort,
      page: 1,
    });
  }

  function handleRunSearch(queryText: string, categoryOverride?: SearchCategory) {
    const clean = queryText.trim();
    if (!clean) return;
    const cat = categoryOverride ?? searchCategory;
    setActiveQuery(clean);
    setSearchInput(clean);
    setSearchCategory(cat);
    setSearchPage(1);
    setView('search');
    setSectionsMenuOpen(false);
    setMobileMenuOpen(false);
    setSearchHistory((prev) => [clean, ...prev.filter((h) => h.toLowerCase() !== clean.toLowerCase())].slice(0, 10));
    window.scrollTo({ top: 0, behavior: 'smooth' });

    executeSearch({
      query: clean,
      category: cat,
      sort: sortOrder,
      source: sourceFilter,
      verified: verifiedOnly,
      page: 1,
      language: lang,
    });
  }

  // Re-run active search or news search when language changes
  useEffect(() => {
    if (view === 'search' && activeQuery) {
      executeSearch({
        query: activeQuery,
        category: searchCategory,
        sort: sortOrder,
        source: sourceFilter,
        verified: verifiedOnly,
        page: searchPage,
        language: lang,
      });
    } else if (view === 'news-search') {
      void executeNewsSearch({
        query: newsSearchQuery,
        langScope: newsSearchLangScope,
        category: newsSearchCategory,
        sourceFilter: newsSearchSource,
        verification: newsSearchVerification,
        sort: newsSearchSort,
        page: newsSearchPage,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  function handleCategoryTabChange(nextCat: SearchCategory) {
    setSearchCategory(nextCat);
    setSearchPage(1);
    if (activeQuery) {
      executeSearch({
        query: activeQuery,
        category: nextCat,
        sort: sortOrder,
        source: sourceFilter,
        verified: verifiedOnly,
        page: 1,
        language: lang,
      });
    }
  }

  function handleSortChange(nextSort: SortOrder) {
    setSortOrder(nextSort);
    setSearchPage(1);
    if (activeQuery) {
      executeSearch({
        query: activeQuery,
        category: searchCategory,
        sort: nextSort,
        source: sourceFilter,
        verified: verifiedOnly,
        page: 1,
        language: lang,
      });
    }
  }

  function handleSourceFilterChange(nextSource: 'all' | SearchSourceKind) {
    setSourceFilter(nextSource);
    setSearchPage(1);
    if (activeQuery) {
      executeSearch({
        query: activeQuery,
        category: searchCategory,
        sort: sortOrder,
        source: nextSource,
        verified: verifiedOnly,
        page: 1,
        language: lang,
      });
    }
  }

  function handleVerifiedOnlyChange(val: boolean) {
    setVerifiedOnly(val);
    setSearchPage(1);
    if (activeQuery) {
      executeSearch({
        query: activeQuery,
        category: searchCategory,
        sort: sortOrder,
        source: sourceFilter,
        verified: val,
        page: 1,
        language: lang,
      });
    }
  }

  function handlePageChange(nextPage: number) {
    setSearchPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (activeQuery) {
      executeSearch({
        query: activeQuery,
        category: searchCategory,
        sort: sortOrder,
        source: sourceFilter,
        verified: verifiedOnly,
        page: nextPage,
        language: lang,
      });
    }
  }

  async function handleLoadMoreSearch() {
    if (!activeQuery || !searchResponse || loadingMoreSearch) return;
    if (searchResponse.page >= searchResponse.totalPages) return;
    const nextPage = searchResponse.page + 1;
    setLoadingMoreSearch(true);
    try {
      const cleanQ = activeQuery.trim();
      const res =
        cleanQ.length > 1500
          ? await fetch('/api/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                query: cleanQ,
                lang,
                category: searchCategory,
                sort: sortOrder,
                source: sourceFilter,
                verified: verifiedOnly,
                page: nextPage,
              }),
            })
          : await fetch(
              `/api/search?${new URLSearchParams({
                q: cleanQ,
                lang,
                category: searchCategory,
                sort: sortOrder,
                source: sourceFilter,
                verified: String(verifiedOnly),
                page: String(nextPage),
              }).toString()}`
            );
      if (!res.ok) return;
      const nextData = (await res.json()) as SearchResponse;
      setSearchPage(nextData.page);
      setSearchResponse((prev) => {
        if (!prev) return nextData;
        const seen = new Set(prev.results.map((item) => item.url.toLowerCase()));
        const appended = nextData.results.filter((item) => !seen.has(item.url.toLowerCase()));
        return {
          ...nextData,
          results: [...prev.results, ...appended],
          knowledgePanel: prev.knowledgePanel ?? nextData.knowledgePanel,
          allResultsForAi: prev.allResultsForAi.length > 0 ? prev.allResultsForAi : nextData.allResultsForAi,
        };
      });
    } finally {
      setLoadingMoreSearch(false);
    }
  }

  const relatedArticles = useMemo(() => {
    if (!selectedArticle) return [];
    return articles.filter(
      (a) => a.id !== selectedArticle.id && a.category === selectedArticle.category
    );
  }, [articles, selectedArticle]);

  function navigateHome() {
    setView('home');
    setActiveNewsCategory('all');
    setSelectedArticle(null);
    setSectionsMenuOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateNewsCategory(slug: string) {
    setView('news');
    setActiveNewsCategory(slug);
    setSelectedArticle(null);
    setSectionsMenuOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectArticle(article: NewsArticle) {
    setArticleReturnView(view === 'news-search' ? 'news-search' : 'news');
    setSelectedArticle(article);
    setView('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectVideo(video: VideoItem | null) {
    setActiveVideo(video);
    setView('videos');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSignOut() {
    setProfileModalOpen(false);
    setMobileMenuOpen(false);
    setSectionsMenuOpen(false);
    setSelectedArticle(null);
    setView('home');
    await signOutUser();
  }

  function navigatePublicDashboard() {
    setView('dashboard');
    setSelectedArticle(null);
    setSectionsMenuOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Public Dashboard is openly accessible to all visitors without signing in
  if (!user && view === 'dashboard') {
    return (
      <div className="min-h-screen flex flex-col bg-white text-[#0A1628] overflow-x-clip">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
            <button
              type="button"
              onClick={navigateHome}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-md min-w-0"
              aria-label={t.nav.homeAria}
            >
              <KnowledgeBooksLogo />
            </button>

            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <div
                className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5"
                role="group"
                aria-label={t.nav.languageAria}
              >
                {(
                  [
                    { code: 'en', label: 'EN' },
                    { code: 'fr', label: 'FR' },
                    { code: 'ar', label: 'العربية' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code)}
                    className={`px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      lang === opt.code
                        ? 'bg-[#0A1628] text-white'
                        : 'text-slate-600 hover:text-[#0A1628]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={navigateHome}
                className="px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors"
              >
                {t.publicDashboard.signInBtn}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0">
          <PublicDashboardView
            lang={lang}
            t={t}
            isAuthenticated={false}
            onBackToApp={navigateHome}
            onGoogleSignIn={() => void signInWithGoogle(lang)}
            signingIn={signingIn}
          />
        </main>

        <footer className="bg-[#0A1628] text-white border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-400">
            <p>{t.footer.copyright}</p>
            <p>{t.tagline}</p>
          </div>
        </footer>
      </div>
    );
  }

  // Strict Auth Readiness Gate — never flash or expose protected content before Firebase verifies session
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0A1628] text-white flex flex-col items-center justify-center p-6 gap-5">
        <KnowledgeBooksLogo variant="light" />
        <div className="inline-flex items-center gap-2.5 text-sm text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-blue-400" aria-hidden="true" />
          <span>{t.auth.checkingSession}</span>
        </div>
      </div>
    );
  }

  // Strict Non-Bypassable Login Gate — unauthenticated users cannot view protected sections
  if (!user) {
    return (
      <LoginModal
        lang={lang}
        onChangeLang={setLang}
        t={t}
        signingIn={signingIn}
        offline={offline}
        authErrorKey={authErrorKey}
        onGoogleSignIn={() => void signInWithGoogle(lang)}
        onOpenPublicDashboard={navigatePublicDashboard}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0A1628] overflow-x-clip">
      {/* Clean 3-Zone Top Bar (NO Admin or Login buttons) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 min-h-14 sm:min-h-16 py-2 sm:py-0 sm:h-16 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Brand Mark */}
          <button
            type="button"
            onClick={navigateHome}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-md min-w-0"
            aria-label={t.nav.homeAria}
          >
            <KnowledgeBooksLogo />
          </button>

          {/* Zone 2: Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700">
            <button
              type="button"
              onClick={navigateHome}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'home' || view === 'search'
                  ? 'border-[#1D4ED8] text-[#0A1628] font-semibold'
                  : 'border-transparent hover:text-[#0A1628]'
              }`}
            >
              {t.nav.search}
            </button>
            <button
              type="button"
              onClick={() => navigateNewsCategory('world')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'news'
                  ? 'border-[#1D4ED8] text-[#0A1628] font-semibold'
                  : 'border-transparent hover:text-[#0A1628]'
              }`}
            >
              {t.nav.news}
            </button>
            <button
              type="button"
              onClick={() => openNewsSearchView(newsSearchQuery, 'all')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'news-search'
                  ? 'border-[#1D4ED8] text-[#0A1628] font-semibold'
                  : 'border-transparent hover:text-[#0A1628]'
              }`}
            >
              {t.newsSearch.navLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('videos');
                setSectionsMenuOpen(false);
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'videos'
                  ? 'border-[#1D4ED8] text-[#0A1628] font-semibold'
                  : 'border-transparent hover:text-[#0A1628]'
              }`}
            >
              {t.nav.videos}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('discover');
                setSectionsMenuOpen(false);
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'discover'
                  ? 'border-[#1D4ED8] text-[#0A1628] font-semibold'
                  : 'border-transparent hover:text-[#0A1628]'
              }`}
            >
              {t.nav.discover}
            </button>
            <button
              type="button"
              onClick={navigatePublicDashboard}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'dashboard'
                  ? 'border-[#1D4ED8] text-[#0A1628] font-semibold'
                  : 'border-transparent hover:text-[#0A1628]'
              }`}
            >
              {t.publicDashboard.navLabel}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setSectionsMenuOpen((prev) => !prev)}
                aria-expanded={sectionsMenuOpen}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#0A1628] transition-colors"
              >
                <span>{t.nav.sections}</span>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {sectionsMenuOpen && (
                <div className="absolute top-full mt-3 end-0 w-60 rounded-xl border border-slate-200 bg-white shadow-lg p-2 z-50">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => navigateNewsCategory(cat.slug)}
                      className={`w-full text-start px-3 py-2 rounded-lg text-sm transition-colors ${
                        view === 'news' && activeNewsCategory === cat.slug
                          ? 'bg-blue-50 text-[#1D4ED8] font-semibold'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-[#0A1628]'
                      }`}
                    >
                      {cat.labels[lang] || cat.labels.en}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* Zone 3: Language Switcher (EN | FR | العربية) + Mobile Menu Trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5"
              role="group"
              aria-label={t.nav.languageAria}
            >
              {(
                [
                  { code: 'en', label: 'EN' },
                  { code: 'fr', label: 'FR' },
                  { code: 'ar', label: 'العربية' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLang(opt.code)}
                  className={`px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    lang === opt.code
                      ? 'bg-[#0A1628] text-white'
                      : 'text-slate-600 hover:text-[#0A1628]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <UserMenu
              user={user}
              t={t}
              onOpenProfile={() => setProfileModalOpen(true)}
              onSignOut={() => void handleSignOut()}
            />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-1.5 sm:p-2 rounded-lg border border-slate-200 text-[#0A1628] shrink-0"
              aria-label={t.nav.menuAria}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Always-Visible Mobile Section Navigation Strip (all sections directly accessible on mobile) */}
        <nav
          aria-label={t.nav.sections}
          className="md:hidden border-t border-slate-100 bg-slate-50/90 px-3 py-2 flex items-center gap-1.5 overflow-x-auto"
        >
          <button
            type="button"
            onClick={navigateHome}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              view === 'home' || view === 'search'
                ? 'bg-[#0A1628] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t.nav.search}
          </button>
          <button
            type="button"
            onClick={() => navigateNewsCategory('world')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              view === 'news' && activeNewsCategory === 'world'
                ? 'bg-[#0A1628] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t.nav.news}
          </button>
          <button
            type="button"
            onClick={() => openNewsSearchView(newsSearchQuery, 'all')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              view === 'news-search'
                ? 'bg-[#0A1628] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t.newsSearch.navLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              setView('videos');
              setMobileMenuOpen(false);
            }}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              view === 'videos'
                ? 'bg-[#0A1628] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t.nav.videos}
          </button>
          <button
            type="button"
            onClick={() => {
              setView('discover');
              setMobileMenuOpen(false);
            }}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              view === 'discover'
                ? 'bg-[#0A1628] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t.nav.discover}
          </button>
          <button
            type="button"
            onClick={navigatePublicDashboard}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              view === 'dashboard'
                ? 'bg-[#0A1628] text-white'
                : 'bg-white border border-slate-200 text-[#1D4ED8]'
            }`}
          >
            {t.publicDashboard.navLabel}
          </button>
          {categories.map((cat) => (
            <button
              key={`mob-strip-${cat.id}`}
              type="button"
              onClick={() => navigateNewsCategory(cat.slug)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                view === 'news' && activeNewsCategory === cat.slug
                  ? 'bg-[#0A1628] text-white'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {cat.labels[lang] || cat.labels.en}
            </button>
          ))}
        </nav>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 max-h-[calc(100dvh-7rem)] overflow-y-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0A1628] truncate">
                  {user.displayName || user.email}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setProfileModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#0A1628]"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  <span>{t.auth.profileBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.auth.signOutBtn}</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={navigateHome}
                className="text-start px-3 py-2.5 min-h-[44px] rounded-lg text-xs sm:text-sm font-medium bg-slate-50 text-[#0A1628]"
              >
                {t.nav.search}
              </button>
              <button
                type="button"
                onClick={() => navigateNewsCategory('world')}
                className="text-start px-3 py-2.5 min-h-[44px] rounded-lg text-xs sm:text-sm font-medium bg-slate-50 text-[#0A1628]"
              >
                {t.nav.news}
              </button>
              <button
                type="button"
                onClick={() => openNewsSearchView(newsSearchQuery, 'all')}
                className="text-start px-3 py-2.5 min-h-[44px] rounded-lg text-xs sm:text-sm font-semibold bg-blue-50 text-[#1D4ED8]"
              >
                {t.newsSearch.navLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('videos');
                  setMobileMenuOpen(false);
                }}
                className="text-start px-3 py-2.5 min-h-[44px] rounded-lg text-xs sm:text-sm font-medium bg-slate-50 text-[#0A1628]"
              >
                {t.nav.videos}
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('discover');
                  setMobileMenuOpen(false);
                }}
                className="text-start px-3 py-2.5 min-h-[44px] rounded-lg text-xs sm:text-sm font-medium bg-slate-50 text-[#0A1628]"
              >
                {t.nav.discover}
              </button>
              <button
                type="button"
                onClick={navigatePublicDashboard}
                className="text-start px-3 py-2.5 min-h-[44px] rounded-lg text-xs sm:text-sm font-semibold bg-blue-50 text-[#1D4ED8]"
              >
                {t.publicDashboard.navLabel}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigateNewsCategory(cat.slug)}
                  className="text-start px-3 py-2.5 min-h-[44px] rounded-lg text-xs sm:text-sm font-medium bg-slate-50 text-[#0A1628]"
                >
                  {cat.labels[lang] || cat.labels.en}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Compact Top Search Bar when on Search / News / Videos / Discover / Reader */}
      {view !== 'home' && view !== 'news-search' && view !== 'dashboard' && (
        <div className="border-b border-slate-200 bg-slate-50/70 py-3">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex-1 w-full max-w-2xl min-w-0">
              <SearchBar
                value={searchInput}
                onChange={setSearchInput}
                onSearch={(q) => handleRunSearch(q)}
                lang={lang}
                t={t}
                history={searchHistory}
                onRemoveHistoryItem={(item) =>
                  setSearchHistory((prev) => prev.filter((x) => x !== item))
                }
                onClearHistory={() => setSearchHistory([])}
                size="compact"
              />
            </div>

            {view === 'news' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 min-w-0">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigateNewsCategory(cat.slug)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      activeNewsCategory === cat.slug
                        ? 'bg-[#0A1628] text-white'
                        : 'text-slate-600 hover:text-[#0A1628] hover:bg-slate-200/60'
                    }`}
                  >
                    {cat.labels[lang] || cat.labels.en}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${view}-${activeNewsCategory}-${lang}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="min-w-0"
          >
            {view === 'search' ? (
              <SearchResultsView
                lang={lang}
                t={t}
                searchResponse={searchResponse}
                loading={loadingSearch}
                loadingMore={loadingMoreSearch}
                error={searchError}
                aiAnswer={aiAnswer}
                loadingAi={loadingAi}
                category={searchCategory}
                sort={sortOrder}
                sourceFilter={sourceFilter}
                verifiedOnly={verifiedOnly}
                onCategoryChange={handleCategoryTabChange}
                onSortChange={handleSortChange}
                onSourceFilterChange={handleSourceFilterChange}
                onVerifiedOnlyChange={handleVerifiedOnlyChange}
                onPageChange={handlePageChange}
                onLoadMore={() => void handleLoadMoreSearch()}
                onRetryAi={handleRetryAiSummary}
                onSelectVideo={handleSelectVideo}
                onQuickSearch={(q) => handleRunSearch(q)}
              />
            ) : view === 'news-search' ? (
              <NewsSearchView
                lang={lang}
                t={t}
                categories={categories}
                query={newsSearchQuery}
                langScope={newsSearchLangScope}
                category={newsSearchCategory}
                sourceFilter={newsSearchSource}
                verification={newsSearchVerification}
                sort={newsSearchSort}
                page={newsSearchPage}
                response={newsSearchResponse}
                loading={loadingNewsSearch}
                error={newsSearchError}
                onSubmitSearch={(nextQ) => {
                  setNewsSearchQuery(nextQ);
                  setNewsSearchPage(1);
                  void executeNewsSearch({
                    query: nextQ,
                    langScope: newsSearchLangScope,
                    category: newsSearchCategory,
                    sourceFilter: newsSearchSource,
                    verification: newsSearchVerification,
                    sort: newsSearchSort,
                    page: 1,
                  });
                }}
                onLangScopeChange={(scope) => {
                  setNewsSearchLangScope(scope);
                  setNewsSearchPage(1);
                  void executeNewsSearch({
                    query: newsSearchQuery,
                    langScope: scope,
                    category: newsSearchCategory,
                    sourceFilter: newsSearchSource,
                    verification: newsSearchVerification,
                    sort: newsSearchSort,
                    page: 1,
                  });
                }}
                onCategoryChange={(cat) => {
                  setNewsSearchCategory(cat);
                  setNewsSearchPage(1);
                  void executeNewsSearch({
                    query: newsSearchQuery,
                    langScope: newsSearchLangScope,
                    category: cat,
                    sourceFilter: newsSearchSource,
                    verification: newsSearchVerification,
                    sort: newsSearchSort,
                    page: 1,
                  });
                }}
                onSourceChange={(src) => {
                  setNewsSearchSource(src);
                  setNewsSearchPage(1);
                  void executeNewsSearch({
                    query: newsSearchQuery,
                    langScope: newsSearchLangScope,
                    category: newsSearchCategory,
                    sourceFilter: src,
                    verification: newsSearchVerification,
                    sort: newsSearchSort,
                    page: 1,
                  });
                }}
                onVerificationChange={(ver) => {
                  setNewsSearchVerification(ver);
                  setNewsSearchPage(1);
                  void executeNewsSearch({
                    query: newsSearchQuery,
                    langScope: newsSearchLangScope,
                    category: newsSearchCategory,
                    sourceFilter: newsSearchSource,
                    verification: ver,
                    sort: newsSearchSort,
                    page: 1,
                  });
                }}
                onSortChange={(nextSort) => {
                  setNewsSearchSort(nextSort);
                  setNewsSearchPage(1);
                  void executeNewsSearch({
                    query: newsSearchQuery,
                    langScope: newsSearchLangScope,
                    category: newsSearchCategory,
                    sourceFilter: newsSearchSource,
                    verification: newsSearchVerification,
                    sort: nextSort,
                    page: 1,
                  });
                }}
                onPageChange={(nextPage) => {
                  setNewsSearchPage(nextPage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  void executeNewsSearch({
                    query: newsSearchQuery,
                    langScope: newsSearchLangScope,
                    category: newsSearchCategory,
                    sourceFilter: newsSearchSource,
                    verification: newsSearchVerification,
                    sort: newsSearchSort,
                    page: nextPage,
                  });
                }}
                onResetFilters={() => {
                  setNewsSearchQuery('');
                  setNewsSearchLangScope('all');
                  setNewsSearchCategory('all');
                  setNewsSearchSource('all');
                  setNewsSearchVerification('all');
                  setNewsSearchSort('relevance');
                  setNewsSearchPage(1);
                  void executeNewsSearch({
                    query: '',
                    langScope: 'all',
                    category: 'all',
                    sourceFilter: 'all',
                    verification: 'all',
                    sort: 'relevance',
                    page: 1,
                  });
                }}
                onRetry={() => {
                  void executeNewsSearch({
                    query: newsSearchQuery,
                    langScope: newsSearchLangScope,
                    category: newsSearchCategory,
                    sourceFilter: newsSearchSource,
                    verification: newsSearchVerification,
                    sort: newsSearchSort,
                    page: newsSearchPage,
                  });
                }}
                onSelectArticle={handleSelectArticle}
              />
            ) : view === 'reader' && selectedArticle ? (
              <ArticleReader
                article={selectedArticle}
                relatedArticles={relatedArticles}
                categories={categories}
                lang={lang}
                t={t}
                onBack={() => {
                  setView(articleReturnView);
                  setSelectedArticle(null);
                }}
                onSelectArticle={handleSelectArticle}
              />
            ) : view === 'videos' ? (
              <VideoCenter
                videos={videos}
                loading={loadingVideos}
                error={videoError}
                lang={lang}
                t={t}
                searchQuery=""
                onRetry={loadVideos}
                activeVideo={activeVideo}
                onSelectVideo={setActiveVideo}
              />
            ) : view === 'dashboard' ? (
              <PublicDashboardView
                lang={lang}
                t={t}
                isAuthenticated={true}
                onBackToApp={navigateHome}
                onGoogleSignIn={() => void signInWithGoogle(lang)}
                signingIn={signingIn}
              />
            ) : view === 'discover' ? (
              <DiscoverView
                categories={categories}
                lang={lang}
                t={t}
                onSelectCategory={navigateNewsCategory}
                onOpenVideos={() => setView('videos')}
              />
            ) : view === 'news' ? (
              <HomepageSections
                articles={articles}
                videos={videos}
                categories={categories}
                lang={lang}
                t={t}
                activeCategory={activeNewsCategory}
                searchQuery=""
                loadingNews={loadingNews}
                loadingVideos={loadingVideos}
                newsStatus={newsStatus}
                newsError={newsError}
                onRetryNews={loadNews}
                onSelectArticle={handleSelectArticle}
                onSelectVideo={handleSelectVideo}
                onOpenVideos={() => setView('videos')}
                onOpenDiscover={() => setView('discover')}
                onSelectCategory={navigateNewsCategory}
                onOpenNewsSearch={openNewsSearchView}
              />
            ) : (
              /* HOME: Large Central Search Engine Hero + Curated Editorial Discovery Feed */
              <div>
                <SearchHomeHero
                  searchInput={searchInput}
                  onSearchInputChange={setSearchInput}
                  onRunSearch={handleRunSearch}
                  selectedCategory={searchCategory}
                  onSelectCategory={setSearchCategory}
                  lang={lang}
                  t={t}
                  history={searchHistory}
                  onRemoveHistoryItem={(item) =>
                    setSearchHistory((prev) => prev.filter((x) => x !== item))
                  }
                  onClearHistory={() => setSearchHistory([])}
                />
                <HomepageSections
                  articles={articles}
                  videos={videos}
                  categories={categories}
                  lang={lang}
                  t={t}
                  activeCategory="all"
                  searchQuery=""
                  loadingNews={loadingNews}
                  loadingVideos={loadingVideos}
                  newsStatus={newsStatus}
                  newsError={newsError}
                  onRetryNews={loadNews}
                  onSelectArticle={handleSelectArticle}
                  onSelectVideo={handleSelectVideo}
                  onOpenVideos={() => setView('videos')}
                  onOpenDiscover={() => setView('discover')}
                  onSelectCategory={navigateNewsCategory}
                  onOpenNewsSearch={openNewsSearchView}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Clean Institutional Footer (NO Admin or Login buttons) */}
      <footer className="bg-[#0A1628] text-white border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-6 space-y-3">
              <KnowledgeBooksLogo variant="light" />
              <p className="text-sm text-slate-300 leading-relaxed max-w-md">{t.footer.mission}</p>
              <div className="inline-flex items-center gap-2 text-xs text-blue-300 font-medium pt-1">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.footer.editorialPolicy}</span>
              </div>
            </div>

            <div className="md:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-slate-300">
              <button type="button" onClick={navigateHome} className="text-start py-1 hover:text-white">
                {t.nav.search}
              </button>
              <button
                type="button"
                onClick={() => openNewsSearchView('', 'all')}
                className="text-start py-1 hover:text-white"
              >
                {t.newsSearch.navLabel}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigateNewsCategory(cat.slug)}
                  className="text-start py-1 hover:text-white"
                >
                  {cat.labels[lang] || cat.labels.en}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setView('videos')}
                className="text-start py-1 hover:text-white"
              >
                {t.nav.videos}
              </button>
              <button
                type="button"
                onClick={() => setView('discover')}
                className="text-start py-1 hover:text-white"
              >
                {t.nav.discover}
              </button>
              <button
                type="button"
                onClick={navigatePublicDashboard}
                className="text-start py-1 hover:text-white"
              >
                {t.publicDashboard.navLabel}
              </button>
            </div>
          </div>

          <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-400">
            <p>{t.footer.copyright}</p>
            <p>{t.tagline}</p>
          </div>
        </div>
      </footer>

      {profileModalOpen && (
        <ProfileModal
          user={user}
          lang={lang}
          t={t}
          onClose={() => setProfileModalOpen(false)}
          onSignOut={() => void handleSignOut()}
        />
      )}
    </div>
  );
}
