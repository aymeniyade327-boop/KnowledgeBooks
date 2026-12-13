import type { Language } from './types.ts';

export interface TranslationDictionary {
  documentTitle: string;
  languageName: string;
  tagline: string;
  nav: {
    homeAria: string;
    menuAria: string;
    languageAria: string;
    search: string;
    news: string;
    world: string;
    technology: string;
    science: string;
    sports: string;
    business: string;
    health: string;
    entertainment: string;
    education: string;
    videos: string;
    discover: string;
    sections: string;
  };
  searchEngine: {
    heroTitle: string;
    heroSubtitle: string;
    placeholder: string;
    searchBtn: string;
    clear: string;
    recentSearches: string;
    clearHistory: string;
    suggestions: string;
    quickTopicsLabel: string;
    quickTopics: string[];
    categories: {
      all: string;
      web: string;
      news: string;
      images: string;
      videos: string;
      academic: string;
      programming: string;
      science: string;
      education: string;
      technology: string;
      books: string;
    };
    filters: {
      advancedFilters: string;
      sortBy: string;
      relevance: string;
      newest: string;
      sourceLabel: string;
      allSources: string;
      braveSource: string;
      searxngSource: string;
      oxfordSource: string;
      google: string;
      googleBooksSource: string;
      newsSource: string;
      facebookSource: string;
      sciencePapers: string;
      crossrefSource: string;
      booksSource: string;
      stackexchangeSource: string;
      githubSource: string;
      nominatimSource: string;
      videosSource: string;
      imagesSource: string;
      verifiedOnly: string;
    };
    resultsCount: string;
    noResultsTitle: string;
    noResultsDesc: string;
    braveUnconfiguredNotice: string;
    searxngUnconfiguredNotice: string;
    googleUnconfiguredNotice: string;
    facebookUnconfiguredNotice: string;
    understoodQueryLabel: string;
    fallbackNoticePrefix: string;
    fallbackNoticeSuffix: string;
    searchingStatus: string;
    loadMoreBtn: string;
    loadingMoreBtn: string;
    paginationPrev: string;
    paginationNext: string;
    paginationAria: string;
    pageLabel: string;
    msUnit: string;
    secUnit: string;
    watchVideo: string;
    openSource: string;
    sourceShortNames: {
      brave: string;
      searxng: string;
      oxford: string;
      openalex: string;
      crossref: string;
      openlibrary: string;
      googlebooks: string;
      stackexchange: string;
      github: string;
      nominatim: string;
      google: string;
      facebook: string;
    };
    sourceStatus: {
      ok: string;
      unconfigured: string;
      rate_limited: string;
      unavailable: string;
      error: string;
    };
  };
  knowledgePanel: {
    heading: string;
    overview: string;
    importantFacts: string;
    openSource: string;
    relatedArticles: string;
    relatedVideos: string;
    authorizedImages: string;
  };
  aiAnswer: {
    title: string;
    loading: string;
    sourcedFactsHeading: string;
    sourcedFactsBadge: string;
    aiExplanationHeading: string;
    aiGeneratedBadge: string;
    citationsHeading: string;
    disclaimer: string;
    unavailableTitle: string;
    retryBtn: string;
    timeoutError: string;
  };
  search: {
    placeholder: string;
    button: string;
    clear: string;
    resultsFor: string;
    noResults: string;
  };
  filters: {
    allCategories: string;
    allReports: string;
    verifiedOnly: string;
    unverifiedOnly: string;
    refresh: string;
  };
  newsSearch: {
    navLabel: string;
    title: string;
    subtitle: string;
    placeholder: string;
    searchBtn: string;
    clear: string;
    quickTopicsLabel: string;
    quickTopics: string[];
    langScopeLabel: string;
    langScopes: {
      all: string;
      en: string;
      fr: string;
      ar: string;
    };
    categoryLabel: string;
    allCategories: string;
    sourceLabel: string;
    sources: {
      all: string;
      press: string;
      google_news: string;
      facebook: string;
    };
    verificationLabel: string;
    verifications: {
      all: string;
      verified: string;
      unverified: string;
    };
    sortLabel: string;
    sorts: {
      relevance: string;
      newest: string;
    };
    resultsLabel: string;
    sourcesCheckedLabel: string;
    loadingStatus: string;
    emptyTitle: string;
    emptyDesc: string;
    resetFilters: string;
    openDedicatedBtn: string;
  };
  verification: {
    verifiedLabel: string;
    unverifiedLabel: string;
    explanationTitle: string;
    verifiedDesc: string;
    unverifiedDesc: string;
  };
  sections: {
    breakingKicker: string;
    topHeadlines: string;
    latestNews: string;
    trendingStories: string;
    featuredVideos: string;
    popularDocumentaries: string;
    scienceTech: string;
    recommendedArticles: string;
    viewAllVideos: string;
    exploreDiscover: string;
    reportSingular: string;
    reportPlural: string;
  };
  states: {
    loadingNews: string;
    loadingVideos: string;
    feedUnavailableTitle: string;
    feedUnavailableDesc: string;
    partialFeedNotice: string;
    retry: string;
    noArticlesCategory: string;
    noVideosCategory: string;
  };
  reader: {
    backToFeed: string;
    publishedOn: string;
    sourceLabel: string;
    copyrightNotice: string;
    readOriginal: string;
    readArticle: string;
    relatedStories: string;
    verificationPanel: string;
  };
  videos: {
    centerTitle: string;
    centerSubtitle: string;
    allVideos: string;
    education: string;
    documentary: string;
    science: string;
    world: string;
    watchOnYoutube: string;
    youtubeShort: string;
    closePlayer: string;
    nowPlaying: string;
  };
  discover: {
    title: string;
    subtitle: string;
    pillarsTitle: string;
    pillarWorldTitle: string;
    pillarWorldDesc: string;
    pillarScienceTitle: string;
    pillarScienceDesc: string;
    pillarDocsTitle: string;
    pillarDocsDesc: string;
    sourceDirectoryTitle: string;
    sourceDirectoryDesc: string;
    browseTopic: string;
  };
  footer: {
    mission: string;
    editorialPolicy: string;
    copyright: string;
  };
  auth: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    continueWithGoogle: string;
    signingIn: string;
    checkingSession: string;
    protectedNotice: string;
    profileBtn: string;
    signOutBtn: string;
    profileTitle: string;
    accountDetails: string;
    providerLabel: string;
    emailVerifiedLabel: string;
    verifiedYes: string;
    verifiedNo: string;
    languageLabel: string;
    closeBtn: string;
    offlineError: string;
    popupClosedError: string;
    popupBlockedError: string;
    unauthorizedDomainError: string;
    notConfiguredError: string;
    providerDisabledError: string;
    invalidConfigError: string;
    userDisabledError: string;
    missingVarsLabel: string;
    fallbackReader: string;
    genericAuthError: string;
  };
  errorBoundary: {
    message: string;
    reload: string;
  };
  publicDashboard: {
    navLabel: string;
    openBtn: string;
    title: string;
    subtitle: string;
    metricHeading: string;
    metricCaption: string;
    liveLabel: string;
    lastUpdatedLabel: string;
    noTimestampLabel: string;
    refreshBtn: string;
    refreshingBtn: string;
    lastCheckedLabel: string;
    privacyTitle: string;
    privacyDesc: string;
    atomicTitle: string;
    atomicDesc: string;
    backToAppBtn: string;
    signInBtn: string;
    unavailableError: string;
    offlineRefreshError: string;
    notFoundError: string;
    serverError: string;
    firebasePermissionError: string;
    firebaseConfigError: string;
    timeoutError: string;
    networkOrCorsError: string;
    refreshSuccessMsg: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  en: {
    documentTitle: 'KnowledgeBooks — Discover the world. Understand everything.',
    languageName: 'English',
    tagline: 'Discover the world. Understand everything.',
    nav: {
      homeAria: 'KnowledgeBooks Home',
      menuAria: 'Menu',
      languageAria: 'Language',
      search: 'Search',
      news: 'News',
      world: 'World News',
      technology: 'Technology',
      science: 'Science',
      sports: 'Sports',
      business: 'Business',
      health: 'Health',
      entertainment: 'Entertainment',
      education: 'Education',
      videos: 'Videos',
      discover: 'Discover',
      sections: 'Sections',
    },
    searchEngine: {
      heroTitle: 'Discover the world. Understand everything.',
      heroSubtitle:
        'Search verified encyclopedia entries, international journalism, peer-reviewed research, books, imagery, and educational cinema in one unified index.',
      placeholder: 'Search people, places, science, coding, history, books — or ask a full question...',
      searchBtn: 'Search',
      clear: 'Clear',
      recentSearches: 'Recent searches',
      clearHistory: 'Clear history',
      suggestions: 'Search suggestions',
      quickTopicsLabel: 'Explore topics:',
      quickTopics: ['James Webb Space Telescope', 'Quantum Computing', 'Climate Change', 'Renewable Energy', 'Ibn Khaldun'],
      categories: {
        all: 'All',
        web: 'Web',
        academic: 'Academic',
        books: 'Books',
        videos: 'Videos',
        news: 'News',
        programming: 'Programming',
        images: 'Images',
        science: 'Science',
        education: 'Education',
        technology: 'Technology',
      },
      filters: {
        advancedFilters: 'Filters',
        sortBy: 'Sort',
        relevance: 'Relevance',
        newest: 'Newest',
        sourceLabel: 'Source',
        allSources: 'All Sources',
        braveSource: 'Brave Search API',
        searxngSource: 'SearXNG Metasearch',
        oxfordSource: 'University of Oxford (ORA)',
        google: 'Google',
        googleBooksSource: 'Google Books',
        newsSource: 'International News',
        facebookSource: 'Facebook Pages',
        sciencePapers: 'Science Papers (OpenAlex)',
        crossrefSource: 'Academic Research (Crossref)',
        booksSource: 'Books (Open Library)',
        stackexchangeSource: 'Programming Q&A (Stack Overflow)',
        githubSource: 'Open Source Code (GitHub)',
        nominatimSource: 'Places & Maps (OpenStreetMap)',
        videosSource: 'Videos (YouTube)',
        imagesSource: 'Images (Wikimedia)',
        verifiedOnly: 'Verified sources only',
      },
      resultsCount: 'results',
      noResultsTitle: 'No matching verified records found',
      noResultsDesc:
        'Try broadening your search terms, switching to All categories, or changing language edition.',
      braveUnconfiguredNotice:
        'Brave Search API is not configured on this server (add BRAVE_SEARCH_API_KEY in server environment variables).',
      searxngUnconfiguredNotice:
        'SearXNG JSON metasearch is not configured on this server (add SEARXNG_URL in server environment variables).',
      googleUnconfiguredNotice:
        'Google Programmable Search API is not configured on this server. Displaying live verified results from University of Oxford, Crossref, Open Library, Stack Overflow, GitHub, OpenStreetMap, International News, and YouTube.',
      facebookUnconfiguredNotice:
        'Facebook Page news feed is not configured on this server (requires FACEBOOK_ACCESS_TOKEN in server Secrets).',
      understoodQueryLabel: 'Smart query focus',
      fallbackNoticePrefix: 'Some sources could not be reached right now (',
      fallbackNoticeSuffix: '); showing live results from available global indexes.',
      searchingStatus: 'Searching global knowledge indexes...',
      loadMoreBtn: 'Load More Results',
      loadingMoreBtn: 'Loading more...',
      paginationPrev: 'Previous',
      paginationNext: 'Next',
      paginationAria: 'Pagination',
      pageLabel: 'Page',
      msUnit: 'ms',
      secUnit: 's',
      watchVideo: 'Watch Video',
      openSource: 'Open Source',
      sourceShortNames: {
        brave: 'Brave Search',
        searxng: 'SearXNG',
        oxford: 'University of Oxford',
        openalex: 'OpenAlex',
        crossref: 'Crossref',
        openlibrary: 'Open Library',
        googlebooks: 'Google Books',
        stackexchange: 'Stack Overflow',
        github: 'GitHub',
        nominatim: 'OpenStreetMap',
        google: 'Google Search',
        facebook: 'Facebook',
      },
      sourceStatus: {
        ok: 'ok',
        unconfigured: 'unconfigured',
        rate_limited: 'rate-limited',
        unavailable: 'unavailable',
        error: 'error',
      },
    },
    knowledgePanel: {
      heading: 'Knowledge Panel',
      overview: 'Overview',
      importantFacts: 'Key Facts',
      openSource: 'Open primary source',
      relatedArticles: 'Related Articles',
      relatedVideos: 'Related Educational Videos',
      authorizedImages: 'Authorized Media',
    },
    aiAnswer: {
      title: 'AI Knowledge Synthesis',
      loading: 'Synthesizing retrieved sources with citations...',
      sourcedFactsHeading: 'Sourced Facts',
      sourcedFactsBadge: 'Verified from retrieved sources',
      aiExplanationHeading: 'AI Overview',
      aiGeneratedBadge: 'AI-generated explanation',
      citationsHeading: 'Referenced Sources',
      disclaimer:
        'Sourced facts cite retrieved records directly. The overview is AI-generated strictly from those sources—click any citation to inspect the primary publisher.',
      unavailableTitle: 'AI synthesis unavailable',
      retryBtn: 'Retry Summary',
      timeoutError: 'AI synthesis timed out. Original search results remain available below.',
    },
    search: {
      placeholder: 'Search world news, science, documentaries...',
      button: 'Search',
      clear: 'Clear',
      resultsFor: 'Results for',
      noResults: 'No matching reports or videos found. Try another keyword or clear filters.',
    },
    filters: {
      allCategories: 'All Sections',
      allReports: 'All Reports',
      verifiedOnly: 'Verified Sources',
      unverifiedOnly: 'Unverified Reports',
      refresh: 'Refresh Feeds',
    },
    newsSearch: {
      navLabel: 'News Search',
      title: 'All-News Search Engine',
      subtitle:
        'Search across all global news — international press feeds and Google News in English, French, and Arabic.',
      placeholder: 'Search any news topic, country, economy, sport, science, or breaking event...',
      searchBtn: 'Search News',
      clear: 'Clear',
      quickTopicsLabel: 'Trending news topics:',
      quickTopics: ['Global Economy', 'Climate Summit', 'Artificial Intelligence', 'Space Exploration', 'Football', 'Medical Breakthrough'],
      langScopeLabel: 'Languages',
      langScopes: {
        all: 'All Languages (EN · FR · AR)',
        en: 'English',
        fr: 'Français',
        ar: 'العربية',
      },
      categoryLabel: 'Category',
      allCategories: 'All Categories',
      sourceLabel: 'News Source',
      sources: {
        all: 'All News Sources',
        press: 'International Press (RSS)',
        google_news: 'Google News',
        facebook: 'Facebook Pages',
      },
      verificationLabel: 'Verification',
      verifications: {
        all: 'All Reports',
        verified: 'Verified Only',
        unverified: 'Unverified Only',
      },
      sortLabel: 'Sort',
      sorts: {
        relevance: 'Relevance',
        newest: 'Newest',
      },
      resultsLabel: 'news articles',
      sourcesCheckedLabel: 'Sources searched',
      loadingStatus: 'Searching across all global news sources...',
      emptyTitle: 'No news matched this search',
      emptyDesc:
        'Try another keyword, switch to All Languages, or broaden your source and category filters.',
      resetFilters: 'Reset filters',
      openDedicatedBtn: 'Search All News',
    },
    verification: {
      verifiedLabel: 'Verified Source',
      unverifiedLabel: 'Unverified Report',
      explanationTitle: 'Source Verification Standard',
      verifiedDesc:
        'Published by an established international broadcaster, scientific agency, encyclopedia, or peer-reviewed repository.',
      unverifiedDesc:
        'External report pending independent international corroboration. Inspect the primary source before citing.',
    },
    sections: {
      breakingKicker: 'Breaking & Lead Dispatch',
      topHeadlines: 'Top International Headlines',
      latestNews: 'Latest News',
      trendingStories: 'Trending Stories',
      featuredVideos: 'Featured Educational Videos',
      popularDocumentaries: 'Popular Documentaries',
      scienceTech: 'Science & Technology Discoveries',
      recommendedArticles: 'Recommended Articles',
      viewAllVideos: 'Open Video Center',
      exploreDiscover: 'Explore Knowledge Atlas',
      reportSingular: 'report',
      reportPlural: 'reports',
    },
    states: {
      loadingNews: 'Fetching live dispatches from international sources...',
      loadingVideos: 'Loading authorized educational channels...',
      feedUnavailableTitle: 'Live feed temporarily unavailable',
      feedUnavailableDesc:
        'Upstream international feeds could not be reached right now. KnowledgeBooks never displays fabricated results. Please retry shortly.',
      partialFeedNotice: 'Some upstream sources timed out; showing available dispatches.',
      retry: 'Retry',
      noArticlesCategory: 'No articles matched this category and filter.',
      noVideosCategory: 'No videos available in this category right now.',
    },
    reader: {
      backToFeed: 'Back to KnowledgeBooks',
      publishedOn: 'Published',
      sourceLabel: 'Original Publisher',
      copyrightNotice:
        'To respect copyright and support independent journalism, KnowledgeBooks presents a concise summary and attribution. Read the complete article on the publisher website.',
      readOriginal: 'Read Full Article on Publisher Site',
      readArticle: 'Read article',
      relatedStories: 'Related Coverage',
      verificationPanel: 'Verification Assessment',
    },
    videos: {
      centerTitle: 'KnowledgeBooks Video Center',
      centerSubtitle: 'Authorized educational lectures, science explainers, documentaries, and global briefings.',
      allVideos: 'All Videos',
      education: 'Educational',
      documentary: 'Documentaries',
      science: 'Science & Tech',
      world: 'World News',
      watchOnYoutube: 'Watch on YouTube',
      youtubeShort: 'YouTube',
      closePlayer: 'Close Player',
      nowPlaying: 'Now Playing',
    },
    discover: {
      title: 'Discover KnowledgeBooks',
      subtitle: 'Curated pathways into global journalism, scientific inquiry, and documentary cinema.',
      pillarsTitle: 'Knowledge Pillars',
      pillarWorldTitle: 'Global Affairs & Context',
      pillarWorldDesc: 'Cross-border reporting from public broadcasters across Europe, the Middle East, Africa, and the Americas.',
      pillarScienceTitle: 'Observatory & Frontier Science',
      pillarScienceDesc: 'Primary dispatches from space agencies, research institutes, and science desks.',
      pillarDocsTitle: 'Documentary Cinema Archive',
      pillarDocsDesc: 'Long-form visual investigations and educational series from authorized broadcasters.',
      sourceDirectoryTitle: 'Trusted Source Directory & Verification Policy',
      sourceDirectoryDesc:
        'KnowledgeBooks distinguishes established editorial institutions from unverified reports and links directly to original publishers.',
      browseTopic: 'Explore Section',
    },
    footer: {
      mission: 'Discover the world. Understand everything. Global knowledge search & multilingual journalism with direct publisher attribution.',
      editorialPolicy: 'University of Oxford · Crossref · OpenAlex · Open Library · GitHub · International Press · EN / FR / AR',
      copyright: 'KnowledgeBooks Global Search & Media Platform',
    },
    auth: {
      welcomeTitle: 'Welcome to KnowledgeBooks',
      welcomeSubtitle: 'Discover the world. Understand everything. Sign in with your Google account to access verified news, global research, and documentaries.',
      continueWithGoogle: 'Continue with Google',
      signingIn: 'Signing in with Google...',
      checkingSession: 'Verifying session...',
      protectedNotice: 'Protected platform · Sign in required to browse KnowledgeBooks',
      profileBtn: 'Profile',
      signOutBtn: 'Sign Out',
      profileTitle: 'Account Profile',
      accountDetails: 'Signed in via Google Authentication',
      providerLabel: 'Authentication Provider',
      emailVerifiedLabel: 'Email Status',
      verifiedYes: 'Verified Account',
      verifiedNo: 'Pending Verification',
      languageLabel: 'Interface Language',
      closeBtn: 'Close',
      offlineError: 'You appear to be offline. Please check your internet connection and try again.',
      popupClosedError: 'Google account selection was cancelled before completion. Click Continue with Google to try again.',
      popupBlockedError: 'Pop-up window was blocked by your browser. Please allow pop-ups for this site and try again.',
      unauthorizedDomainError: 'This domain is not yet authorized in Firebase Authentication. Add this domain under Firebase Console -> Authentication -> Settings -> Authorized domains.',
      notConfiguredError: 'Firebase Authentication is not configured yet. Please add your VITE_FIREBASE_* environment variables.',
      providerDisabledError: 'Google Sign-In is not enabled in Firebase Authentication. Enable the Google provider in Firebase Console -> Authentication -> Sign-in method.',
      invalidConfigError: 'Firebase Authentication credentials appear invalid. Please verify your VITE_FIREBASE_* environment variables.',
      userDisabledError: 'This account has been disabled in Firebase Authentication.',
      missingVarsLabel: 'Missing environment variables',
      fallbackReader: 'Reader',
      genericAuthError: 'Unable to complete Google sign-in right now. Please try again.',
    },
    errorBoundary: {
      message: 'Something went wrong while loading this view. Please reload the page to continue.',
      reload: 'Reload',
    },
    publicDashboard: {
      navLabel: 'Public Dashboard',
      openBtn: 'Open Public Dashboard',
      title: 'Public Dashboard',
      subtitle:
        'Open transparency overview accessible to all KnowledgeBooks visitors without signing in.',
      metricHeading: 'Total Registered Accounts',
      metricCaption: 'Real verified KnowledgeBooks user accounts synced live from Firebase.',
      liveLabel: 'Live auto-updating counter',
      lastUpdatedLabel: 'Last account update',
      noTimestampLabel: 'Synced live with Firebase',
      refreshBtn: 'Refresh',
      refreshingBtn: 'Refreshing...',
      lastCheckedLabel: 'Checked live at',
      privacyTitle: 'Strict Privacy Protection',
      privacyDesc:
        'Only the aggregate numeric total is published. User names, email addresses, UIDs, and personal profile records are never exposed.',
      atomicTitle: 'Verified Real-Time Accounting',
      atomicDesc:
        'Each verified account registration atomically increments this counter once through Firestore Security Rules—no test or dummy figures.',
      backToAppBtn: 'Back to KnowledgeBooks',
      signInBtn: 'Sign In with Google',
      unavailableError:
        'Unable to read the live account count right now. Please check your connection and retry.',
      offlineRefreshError:
        'Your device is offline. Reconnect to the internet and try again.',
      notFoundError:
        'Stats API endpoint not found (HTTP 404). Verify /api/public-stats/accounts is deployed.',
      serverError:
        'The server encountered an internal error (HTTP 500) while reading account statistics.',
      firebasePermissionError:
        'Firebase denied permission to read public account statistics (HTTP 403).',
      firebaseConfigError:
        'Firebase project configuration is missing or invalid on the server.',
      timeoutError:
        'The request timed out while waiting for the server response. Please retry.',
      networkOrCorsError:
        'Your device is online, but the browser could not reach the server API (network or CORS failure).',
      refreshSuccessMsg: 'Updated live from server successfully.',
    },
  },
  fr: {
    documentTitle: 'KnowledgeBooks — Découvrir le monde. Tout comprendre.',
    languageName: 'Français',
    tagline: 'Découvrir le monde. Tout comprendre.',
    nav: {
      homeAria: 'Accueil KnowledgeBooks',
      menuAria: 'Menu',
      languageAria: 'Langue',
      search: 'Recherche',
      news: 'Actualités',
      world: 'Monde',
      technology: 'Technologie',
      science: 'Sciences',
      sports: 'Sports',
      business: 'Économie',
      health: 'Santé',
      entertainment: 'Culture',
      education: 'Éducation',
      videos: 'Vidéos',
      discover: 'Découvrir',
      sections: 'Rubriques',
    },
    searchEngine: {
      heroTitle: 'Découvrir le monde. Tout comprendre.',
      heroSubtitle:
        'Interrogez le web mondial, la presse internationale, la recherche scientifique, les livres, les images et les documentaires éducatifs dans un moteur unifié.',
      placeholder: 'Rechercher personnes, lieux, sciences, code, histoire, livres — ou poser une question...',
      searchBtn: 'Rechercher',
      clear: 'Effacer',
      recentSearches: 'Recherches récentes',
      clearHistory: 'Effacer l’historique',
      suggestions: 'Suggestions de recherche',
      quickTopicsLabel: 'Sujets à explorer :',
      quickTopics: ['Télescope James-Webb', 'Informatique quantique', 'Changement climatique', 'Énergie renouvelable', 'Ibn Khaldoun'],
      categories: {
        all: 'Tout',
        web: 'Web',
        academic: 'Académique',
        books: 'Livres',
        videos: 'Vidéos',
        news: 'Actualités',
        programming: 'Programmation',
        images: 'Images',
        science: 'Sciences',
        education: 'Éducation',
        technology: 'Technologie',
      },
      filters: {
        advancedFilters: 'Filtres',
        sortBy: 'Trier',
        relevance: 'Pertinence',
        newest: 'Plus récents',
        sourceLabel: 'Source',
        allSources: 'Toutes les sources',
        braveSource: 'Brave Search API',
        searxngSource: 'Métamoteur SearXNG',
        oxfordSource: 'Université d’Oxford (ORA)',
        google: 'Google',
        googleBooksSource: 'Google Livres',
        newsSource: 'Presse internationale',
        facebookSource: 'Pages Facebook',
        sciencePapers: 'Articles scientifiques (OpenAlex)',
        crossrefSource: 'Publications académiques (Crossref)',
        booksSource: 'Livres (Open Library)',
        stackexchangeSource: 'Programmation (Stack Overflow)',
        githubSource: 'Code Open Source (GitHub)',
        nominatimSource: 'Lieux & Cartes (OpenStreetMap)',
        videosSource: 'Vidéos (YouTube)',
        imagesSource: 'Images (Wikimedia)',
        verifiedOnly: 'Sources vérifiées uniquement',
      },
      resultsCount: 'résultats',
      noResultsTitle: 'Aucun résultat vérifié correspondant',
      noResultsDesc:
        'Essayez d’élargir vos mots-clés, de sélectionner Tout ou de changer de langue.',
      braveUnconfiguredNotice:
        'Brave Search API n’est pas configuré sur ce serveur (ajoutez BRAVE_SEARCH_API_KEY dans les variables serveur).',
      searxngUnconfiguredNotice:
        'Aucune instance SearXNG JSON n’est configurée sur ce serveur (ajoutez SEARXNG_URL dans les variables serveur).',
      googleUnconfiguredNotice:
        'Google Programmable Search n’est pas configuré sur ce serveur. Affichage des résultats en direct depuis l’Université d’Oxford, Crossref, Open Library, Stack Overflow, GitHub, OpenStreetMap, Presse internationale et YouTube.',
      facebookUnconfiguredNotice:
        'Le flux d’actualités des Pages Facebook n’est pas configuré sur ce serveur (requiert FACEBOOK_ACCESS_TOKEN dans les Secrets).',
      understoodQueryLabel: 'Mots-clés analysés',
      fallbackNoticePrefix: 'Certaines sources sont momentanément inaccessibles (',
      fallbackNoticeSuffix: ') ; affichage des résultats en direct depuis les autres index mondiaux disponibles.',
      searchingStatus: 'Recherche dans les index mondiaux...',
      loadMoreBtn: 'Charger plus de résultats',
      loadingMoreBtn: 'Chargement...',
      paginationPrev: 'Précédent',
      paginationNext: 'Suivant',
      paginationAria: 'Pagination',
      pageLabel: 'Page',
      msUnit: 'ms',
      secUnit: 's',
      watchVideo: 'Regarder',
      openSource: 'Ouvrir la source',
      sourceShortNames: {
        brave: 'Brave Search',
        searxng: 'SearXNG',
        oxford: 'Université d’Oxford',
        openalex: 'OpenAlex',
        crossref: 'Crossref',
        openlibrary: 'Open Library',
        googlebooks: 'Google Livres',
        stackexchange: 'Stack Overflow',
        github: 'GitHub',
        nominatim: 'OpenStreetMap',
        google: 'Recherche Google',
        facebook: 'Facebook',
      },
      sourceStatus: {
        ok: 'actif',
        unconfigured: 'non configuré',
        rate_limited: 'limité (quota)',
        unavailable: 'indisponible',
        error: 'erreur',
      },
    },
    knowledgePanel: {
      heading: 'Panneau de connaissances',
      overview: 'Aperçu',
      importantFacts: 'Faits clés',
      openSource: 'Ouvrir la source principale',
      relatedArticles: 'Articles associés',
      relatedVideos: 'Vidéos éducatives associées',
      authorizedImages: 'Médias autorisés',
    },
    aiAnswer: {
      title: 'Synthèse IA des connaissances',
      loading: 'Synthèse des sources récupérées avec citations...',
      sourcedFactsHeading: 'Faits sourcés',
      sourcedFactsBadge: 'Vérifié d’après les sources récupérées',
      aiExplanationHeading: 'Aperçu généré par l’IA',
      aiGeneratedBadge: 'Explication générée par l’IA',
      citationsHeading: 'Sources citées',
      disclaimer:
        'Les faits sourcés citent directement les documents récupérés. L’aperçu est généré par l’IA à partir de ces seules sources.',
      unavailableTitle: 'Synthèse IA indisponible',
      retryBtn: 'Réessayer la synthèse',
      timeoutError: 'La synthèse IA a expiré. Les résultats de recherche restent disponibles ci-dessous.',
    },
    search: {
      placeholder: 'Rechercher actualités, sciences, documentaires...',
      button: 'Rechercher',
      clear: 'Effacer',
      resultsFor: 'Résultats pour',
      noResults: 'Aucun article ou vidéo ne correspond à votre recherche.',
    },
    filters: {
      allCategories: 'Toutes les rubriques',
      allReports: 'Tous les articles',
      verifiedOnly: 'Sources vérifiées',
      unverifiedOnly: 'Rapports non vérifiés',
      refresh: 'Actualiser',
    },
    newsSearch: {
      navLabel: 'Moteur d’actualités',
      title: 'Moteur de recherche sur toute l’actualité',
      subtitle:
        'Recherchez dans toute l’actualité mondiale — presse internationale et Google Actualités en anglais, français et arabe.',
      placeholder: 'Rechercher un sujet d’actualité, pays, économie, sport, sciences...',
      searchBtn: 'Rechercher',
      clear: 'Effacer',
      quickTopicsLabel: 'Sujets d’actualité :',
      quickTopics: ['Économie mondiale', 'Climat', 'Intelligence artificielle', 'Espace', 'Football', 'Santé'],
      langScopeLabel: 'Langues',
      langScopes: {
        all: 'Toutes les langues (EN · FR · AR)',
        en: 'Anglais (EN)',
        fr: 'Français (FR)',
        ar: 'Arabe (AR)',
      },
      categoryLabel: 'Rubrique',
      allCategories: 'Toutes les rubriques',
      sourceLabel: 'Source d’actualités',
      sources: {
        all: 'Toutes les sources',
        press: 'Presse internationale (RSS)',
        google_news: 'Google Actualités',
        facebook: 'Pages Facebook',
      },
      verificationLabel: 'Vérification',
      verifications: {
        all: 'Tous les articles',
        verified: 'Sources vérifiées uniquement',
        unverified: 'Rapports non vérifiés uniquement',
      },
      sortLabel: 'Trier',
      sorts: {
        relevance: 'Pertinence',
        newest: 'Plus récents',
      },
      resultsLabel: 'articles d’actualité',
      sourcesCheckedLabel: 'Sources interrogées',
      loadingStatus: 'Recherche en direct dans toutes les sources d’actualités...',
      emptyTitle: 'Aucune actualité ne correspond à cette recherche',
      emptyDesc:
        'Essayez d’autres mots-clés, sélectionnez Toutes les langues ou élargissez vos filtres.',
      resetFilters: 'Réinitialiser les filtres',
      openDedicatedBtn: 'Rechercher dans toute l’actualité',
    },
    verification: {
      verifiedLabel: 'Source vérifiée',
      unverifiedLabel: 'Rapport non vérifié',
      explanationTitle: 'Norme de vérification',
      verifiedDesc:
        'Publié par un média public international, une encyclopédie, une agence scientifique ou une revue reconnue.',
      unverifiedDesc:
        'Signalement externe en attente de corroboration internationale indépendante.',
    },
    sections: {
      breakingKicker: 'À la une & Dernière heure',
      topHeadlines: 'Grands titres internationaux',
      latestNews: 'Dernières actualités',
      trendingStories: 'Tendances',
      featuredVideos: 'Vidéos éducatives à la une',
      popularDocumentaries: 'Documentaires populaires',
      scienceTech: 'Découvertes scientifiques et technologiques',
      recommendedArticles: 'Articles recommandés',
      viewAllVideos: 'Ouvrir la vidéothèque',
      exploreDiscover: 'Explorer l’Atlas',
      reportSingular: 'article',
      reportPlural: 'articles',
    },
    states: {
      loadingNews: 'Chargement des dépêches internationales en direct...',
      loadingVideos: 'Chargement des chaînes éducatives autorisées...',
      feedUnavailableTitle: 'Flux en direct temporairement indisponible',
      feedUnavailableDesc:
        'Les sources d’information internationales ne répondent pas actuellement. KnowledgeBooks ne génère jamais de faux résultats.',
      partialFeedNotice: 'Certaines sources ont expiré ; affichage des dépêches disponibles.',
      retry: 'Réessayer',
      noArticlesCategory: 'Aucun article dans cette rubrique avec ce filtre.',
      noVideosCategory: 'Aucune vidéo disponible dans cette catégorie.',
    },
    reader: {
      backToFeed: 'Retour à KnowledgeBooks',
      publishedOn: 'Publié le',
      sourceLabel: 'Éditeur d’origine',
      copyrightNotice:
        'Pour respecter le droit d’auteur et soutenir le journalisme original, KnowledgeBooks propose un résumé concis et renvoie vers l’éditeur.',
      readOriginal: 'Lire l’article complet chez l’éditeur',
      readArticle: 'Lire l’article',
      relatedStories: 'À lire également',
      verificationPanel: 'Évaluation de la source',
    },
    videos: {
      centerTitle: 'Vidéothèque KnowledgeBooks',
      centerSubtitle: 'Conférences éducatives, vulgarisation scientifique, documentaires et journaux internationaux.',
      allVideos: 'Toutes les vidéos',
      education: 'Éducation',
      documentary: 'Documentaires',
      science: 'Sciences & Tech',
      world: 'Monde',
      watchOnYoutube: 'Regarder sur YouTube',
      youtubeShort: 'YouTube',
      closePlayer: 'Fermer le lecteur',
      nowPlaying: 'Lecture en cours',
    },
    discover: {
      title: 'Découvrir KnowledgeBooks',
      subtitle: 'Parcours éditoriaux à travers l’actualité mondiale, la recherche scientifique et le cinéma documentaire.',
      pillarsTitle: 'Piliers de connaissance',
      pillarWorldTitle: 'Affaires mondiales',
      pillarWorldDesc: 'Couverture internationale issue de rédactions publiques en Europe, au Moyen-Orient et dans le monde.',
      pillarScienceTitle: 'Sciences & Observatoire',
      pillarScienceDesc: 'Publications d’agences spatiales, laboratoires et journaux scientifiques.',
      pillarDocsTitle: 'Archives documentaires',
      pillarDocsDesc: 'Grands formats d’enquête et séries éducatives issus de chaînes autorisées.',
      sourceDirectoryTitle: 'Répertoire des sources et charte de vérification',
      sourceDirectoryDesc:
        'KnowledgeBooks distingue clairement les sources éditoriales vérifiées des rapports non confirmés.',
      browseTopic: 'Explorer la rubrique',
    },
    footer: {
      mission: 'Découvrir le monde. Tout comprendre. Moteur de recherche mondial et agrégation multilingue.',
      editorialPolicy: 'Université d’Oxford · Crossref · OpenAlex · Open Library · GitHub · Presse internationale · EN / FR / AR',
      copyright: 'Plateforme mondiale KnowledgeBooks',
    },
    auth: {
      welcomeTitle: 'Bienvenue sur KnowledgeBooks',
      welcomeSubtitle: 'Découvrir le monde. Tout comprendre. Connectez-vous avec votre compte Google pour accéder aux actualités vérifiées, aux recherches et aux documentaires.',
      continueWithGoogle: 'Continuer avec Google',
      signingIn: 'Connexion avec Google en cours...',
      checkingSession: 'Vérification de la session...',
      protectedNotice: 'Plateforme protégée · Connexion requise pour accéder à KnowledgeBooks',
      profileBtn: 'Profil',
      signOutBtn: 'Déconnexion',
      profileTitle: 'Profil du compte',
      accountDetails: 'Connecté via Google',
      providerLabel: 'Fournisseur d’authentification',
      emailVerifiedLabel: 'Statut de l’e-mail',
      verifiedYes: 'Compte vérifié',
      verifiedNo: 'Vérification en attente',
      languageLabel: 'Langue de l’interface',
      closeBtn: 'Fermer',
      offlineError: 'Vous semblez être hors ligne. Vérifiez votre connexion Internet et réessayez.',
      popupClosedError: 'La fenêtre de sélection Google a été fermée avant la fin. Cliquez sur Continuer avec Google pour réessayer.',
      popupBlockedError: 'La fenêtre contextuelle a été bloquée par votre navigateur. Veuillez autoriser les pop-ups pour ce site.',
      unauthorizedDomainError: 'Ce domaine n’est pas encore autorisé dans Firebase Authentication. Ajoutez-le dans Firebase Console -> Authentication -> Settings -> Authorized domains.',
      notConfiguredError: 'Firebase Authentication n’est pas encore configuré. Veuillez définir les variables d’environnement VITE_FIREBASE_*.',
      providerDisabledError: 'La connexion Google n’est pas activée dans Firebase Authentication. Activez le fournisseur Google dans Firebase Console -> Authentication -> Sign-in method.',
      invalidConfigError: 'Les identifiants Firebase Authentication semblent invalides. Vérifiez les variables d’environnement VITE_FIREBASE_*.',
      userDisabledError: 'Ce compte a été désactivé dans Firebase Authentication.',
      missingVarsLabel: 'Variables d’environnement manquantes',
      fallbackReader: 'Lecteur',
      genericAuthError: 'Impossible de finaliser la connexion Google pour le moment. Veuillez réessayer.',
    },
    errorBoundary: {
      message: 'Une erreur est survenue lors du chargement de cette vue. Veuillez recharger la page pour continuer.',
      reload: 'Recharger',
    },
    publicDashboard: {
      navLabel: 'Public Dashboard',
      openBtn: 'Ouvrir le Public Dashboard',
      title: 'Public Dashboard',
      subtitle:
        'Tableau de transparence ouvert à tous les visiteurs de KnowledgeBooks sans connexion requise.',
      metricHeading: 'Total Registered Accounts',
      metricCaption: 'Nombre réel de comptes KnowledgeBooks vérifiés synchronisés en direct depuis Firebase.',
      liveLabel: 'Mise à jour automatique en direct',
      lastUpdatedLabel: 'Dernière mise à jour',
      noTimestampLabel: 'Synchronisé en direct avec Firebase',
      refreshBtn: 'Actualiser',
      refreshingBtn: 'Actualisation...',
      lastCheckedLabel: 'Vérifié en direct à',
      privacyTitle: 'Protection stricte des données',
      privacyDesc:
        'Seul le total numérique agrégé est publié. Aucun nom, adresse e-mail ou identifiant personnel n’est jamais exposé.',
      atomicTitle: 'Comptage réel vérifié',
      atomicDesc:
        'Chaque inscription vérifiée incrémente ce compteur de manière atomique via les règles de sécurité Firestore — aucun chiffre fictif.',
      backToAppBtn: 'Retour à KnowledgeBooks',
      signInBtn: 'Se connecter avec Google',
      unavailableError:
        'Impossible de lire le compteur en direct actuellement. Vérifiez votre connexion et réessayez.',
      offlineRefreshError:
        'Votre appareil est hors ligne. Reconnectez-vous à Internet et réessayez.',
      notFoundError:
        'Route API introuvable (HTTP 404). Vérifiez le déploiement de /api/public-stats/accounts.',
      serverError:
        'Erreur interne du serveur (HTTP 500) lors de la lecture du compteur.',
      firebasePermissionError:
        'Firebase a refusé l’autorisation de lecture des statistiques publiques (HTTP 403).',
      firebaseConfigError:
        'La configuration Firebase est manquante ou invalide sur le serveur.',
      timeoutError:
        'Délai d’attente dépassé lors de la requête serveur. Veuillez réessayer.',
      networkOrCorsError:
        'Appareil connecté, mais impossible de joindre l’API serveur (erreur réseau ou CORS).',
      refreshSuccessMsg: 'Compteur actualisé avec succès depuis le serveur.',
    },
  },
  ar: {
    documentTitle: 'KnowledgeBooks — اكتشف العالم. افهم كل شيء.',
    languageName: 'العربية',
    tagline: 'اكتشف العالم. افهم كل شيء.',
    nav: {
      homeAria: 'الصفحة الرئيسية لـ KnowledgeBooks',
      menuAria: 'القائمة',
      languageAria: 'اللغة',
      search: 'بحث',
      news: 'الأخبار',
      world: 'أخبار العالم',
      technology: 'تكنولوجيا',
      science: 'علوم',
      sports: 'رياضة',
      business: 'أعمال واقتصاد',
      health: 'صحة',
      entertainment: 'ثقافة وفنون',
      education: 'تعليم',
      videos: 'فيديو',
      discover: 'اكتشف',
      sections: 'الأقسام',
    },
    searchEngine: {
      heroTitle: 'اكتشف العالم. افهم كل شيء.',
      heroSubtitle:
        'محرك بحث معرفي عالمي يجمع نتائج الويب والصحافة الدولية والأبحاث العلمية المحكمة والكتب والصور والفيديوهات التعليمية في مكان واحد.',
      placeholder: 'ابحث عن الأشخاص، الأماكن، العلوم، التاريخ، البرمجة، الكتب — أو اطرح سؤالاً كاملاً...',
      searchBtn: 'بحث',
      clear: 'مسح',
      recentSearches: 'عمليات البحث الأخيرة',
      clearHistory: 'مسح السجل',
      suggestions: 'اقتراحات البحث',
      quickTopicsLabel: 'مواضيع مقترحة:',
      quickTopics: ['تلسكوب جيمس ويب', 'الحوسبة الكمومية', 'التغير المناخي', 'ابن خلدون', 'الطاقة المتجددة'],
      categories: {
        all: 'الكل',
        web: 'الويب',
        academic: 'الأبحاث الأكاديمية',
        books: 'الكتب',
        videos: 'الفيديو',
        news: 'الأخبار',
        programming: 'البرمجة',
        images: 'الصور',
        science: 'العلوم',
        education: 'التعليم',
        technology: 'التكنولوجيا',
      },
      filters: {
        advancedFilters: 'تصفية متقدمة',
        sortBy: 'الترتيب',
        relevance: 'الأكثر صلة',
        newest: 'الأحدث',
        sourceLabel: 'المصدر',
        allSources: 'جميع المصادر',
        braveSource: 'محرك Brave Search',
        searxngSource: 'محرك SearXNG الجامع',
        oxfordSource: 'جامعة أكسفورد (ORA)',
        google: 'جوجل',
        googleBooksSource: 'كتب جوجل',
        newsSource: 'الأخبار الدولية',
        facebookSource: 'صفحات فيسبوك',
        sciencePapers: 'أوراق علمية (OpenAlex)',
        crossrefSource: 'أبحاث أكاديمية (Crossref)',
        booksSource: 'الكتب (Open Library)',
        stackexchangeSource: 'أسئلة البرمجة (Stack Overflow)',
        githubSource: 'مشاريع البرمجة (GitHub)',
        nominatimSource: 'الأماكن والخرائط (OpenStreetMap)',
        videosSource: 'الفيديو (YouTube)',
        imagesSource: 'الصور (Wikimedia)',
        verifiedOnly: 'المصادر الموثقة فقط',
      },
      resultsCount: 'نتيجة',
      noResultsTitle: 'لم يتم العثور على نتائج مطابقة',
      noResultsDesc:
        'جرّب استخدام كلمات بحث أوسع أو الانتقال إلى فئة الكل أو تغيير لغة البحث.',
      braveUnconfiguredNotice:
        'محرك Brave Search API غير مفعّل على الخادم حالياً (يتطلب إضافة BRAVE_SEARCH_API_KEY في متغيرات البيئة).',
      searxngUnconfiguredNotice:
        'خادم SearXNG غير مفعّل على الخادم حالياً (يتطلب إضافة SEARXNG_URL في متغيرات البيئة).',
      googleUnconfiguredNotice:
        'بحث جوجل المخصص غير مفعّل على الخادم حالياً. يتم عرض نتائج حية من جامعة أكسفورد وCrossref والمكتبة المفتوحة وStack Overflow وGitHub وOpenStreetMap والأخبار الدولية ويوتيوب.',
      facebookUnconfiguredNotice:
        'خلاصة أخبار صفحات فيسبوك غير مفعّلة على الخادم حالياً (تتطلب إضافة FACEBOOK_ACCESS_TOKEN في إعدادات الأسرار على الخادم).',
      understoodQueryLabel: 'محور البحث المستخرج',
      fallbackNoticePrefix: 'تعذّر الوصول مؤقتاً إلى بعض المصادر (',
      fallbackNoticeSuffix: ')؛ يتم عرض النتائج الحية من المصادر العالمية الأخرى المتاحة.',
      searchingStatus: 'جاري البحث في الفهارس المعرفية العالمية...',
      loadMoreBtn: 'تحميل المزيد من النتائج',
      loadingMoreBtn: 'جارٍ التحميل...',
      paginationPrev: 'السابق',
      paginationNext: 'التالي',
      paginationAria: 'ترقيم الصفحات',
      pageLabel: 'صفحة',
      msUnit: 'مللي ثانية',
      secUnit: 'ث',
      watchVideo: 'مشاهدة الفيديو',
      openSource: 'فتح المصدر',
      sourceShortNames: {
        brave: 'Brave Search',
        searxng: 'SearXNG',
        oxford: 'جامعة أكسفورد',
        openalex: 'أوبن أليكس',
        crossref: 'Crossref',
        openlibrary: 'المكتبة المفتوحة',
        googlebooks: 'كتب جوجل',
        stackexchange: 'Stack Overflow',
        github: 'GitHub',
        nominatim: 'OpenStreetMap',
        google: 'بحث جوجل',
        facebook: 'فيسبوك',
      },
      sourceStatus: {
        ok: 'نشط',
        unconfigured: 'غير مفعّل',
        rate_limited: 'تجاوز الحد مؤقتاً',
        unavailable: 'غير متاح',
        error: 'خطأ',
      },
    },
    knowledgePanel: {
      heading: 'لوحة المعرفة',
      overview: 'نبذة مختصرة',
      importantFacts: 'حقائق أساسية',
      openSource: 'فتح المصدر الرئيسي',
      relatedArticles: 'مقالات ذات صلة',
      relatedVideos: 'فيديوهات تعليمية ذات صلة',
      authorizedImages: 'صور مرخصة',
    },
    aiAnswer: {
      title: 'ملخص المعرفة بالذكاء الاصطناعي',
      loading: 'جاري تلخيص المصادر المسترجعة مع توثيق المراجع...',
      sourcedFactsHeading: 'حقائق موثقة من المصادر',
      sourcedFactsBadge: 'مستخلصة مباشرة من المصادر',
      aiExplanationHeading: 'شرح الذكاء الاصطناعي',
      aiGeneratedBadge: 'توليف بالذكاء الاصطناعي',
      citationsHeading: 'المصادر المستشهد بها',
      disclaimer:
        'تستند الحقائق أعلاه مباشرة إلى المصادر المسترجعة، بينما يُعد الشرح العام صياغة بالذكاء الاصطناعي بالاعتماد عليها فقط. انقر على أي مرجع للتحقق من الناشر الأصلي.',
      unavailableTitle: 'ملخص الذكاء الاصطناعي غير متاح',
      retryBtn: 'إعادة محاولة التلخيص',
      timeoutError: 'انتهت مهلة إنشاء ملخص الذكاء الاصطناعي. نتائج البحث الأصلية معروضة بشكل طبيعي أدناه.',
    },
    search: {
      placeholder: 'ابحث في الأخبار العالمية، العلوم، الوثائقيات...',
      button: 'بحث',
      clear: 'مسح',
      resultsFor: 'نتائج البحث عن',
      noResults: 'لم يتم العثور على تقارير أو مقاطع فيديو مطابقة.',
    },
    filters: {
      allCategories: 'جميع الأقسام',
      allReports: 'كل التقارير',
      verifiedOnly: 'مصادر موثقة',
      unverifiedOnly: 'تقارير غير مؤكدة',
      refresh: 'تحديث المصادر',
    },
    newsSearch: {
      navLabel: 'بحث كل الأخبار',
      title: 'محرك البحث الشامل في كل الأخبار',
      subtitle:
        'ابحث في جميع الأخبار العالمية — وكالات الصحافة الدولية وأخبار جوجل بالعربية والفرنسية والإنجليزية.',
      placeholder: 'ابحث عن أي خبر، دولة، اقتصاد، رياضة، علوم، أو حدث عاجل...',
      searchBtn: 'ابحث في الأخبار',
      clear: 'مسح',
      quickTopicsLabel: 'مواضيع إخبارية مقترحة:',
      quickTopics: ['الاقتصاد العالمي', 'المناخ', 'الذكاء الاصطناعي', 'استكشاف الفضاء', 'كرة القدم', 'الصحة والطب'],
      langScopeLabel: 'اللغات',
      langScopes: {
        all: 'كل اللغات (العربية · الفرنسية · الإنجليزية)',
        en: 'الإنجليزية',
        fr: 'الفرنسية',
        ar: 'العربية',
      },
      categoryLabel: 'القسم',
      allCategories: 'كل الأقسام',
      sourceLabel: 'مصدر الأخبار',
      sources: {
        all: 'جميع مصادر الأخبار',
        press: 'الصحافة الدولية (RSS)',
        google_news: 'أخبار جوجل (Google News)',
        facebook: 'صفحات فيسبوك',
      },
      verificationLabel: 'التحقق',
      verifications: {
        all: 'كل التقارير',
        verified: 'المصادر الموثقة فقط',
        unverified: 'التقارير غير المؤكدة فقط',
      },
      sortLabel: 'الترتيب',
      sorts: {
        relevance: 'الأكثر صلة',
        newest: 'الأحدث',
      },
      resultsLabel: 'خبر وتقرير',
      sourcesCheckedLabel: 'المصادر المفحوصة',
      loadingStatus: 'جاري البحث في جميع مصادر الأخبار العالمية...',
      emptyTitle: 'لم يتم العثور على أخبار مطابقة',
      emptyDesc:
        'جرّب كلمات بحث مختلفة، أو اختر كل اللغات، أو وسّع نطاق المصادر والأقسام.',
      resetFilters: 'إعادة ضبط الفلاتر',
      openDedicatedBtn: 'ابحث في كل الأخبار',
    },
    verification: {
      verifiedLabel: 'مصدر موثق',
      unverifiedLabel: 'تقرير غير مؤكد',
      explanationTitle: 'معيار التحقق من المصادر',
      verifiedDesc:
        'صادر عن هيئة إعلامية دولية معتمدة أو موسوعة أو وكالة علمية رسمية تخضع لمعايير التدقيق.',
      unverifiedDesc:
        'تقرير خارجي بانتظار التحقق المستقل. يُرجى مراجعة المصدر الأصلي قبل الاستشهاد.',
    },
    sections: {
      breakingKicker: 'عاجل والتغطية الرئيسية',
      topHeadlines: 'أبرز العناوين الدولية',
      latestNews: 'أحدث الأخبار',
      trendingStories: 'الأكثر تداولاً',
      featuredVideos: 'فيديوهات تعليمية مختارة',
      popularDocumentaries: 'أفلام وثائقية رائجة',
      scienceTech: 'اكتشافات العلوم والتكنولوجيا',
      recommendedArticles: 'مقالات موصى بها',
      viewAllVideos: 'فتح مكتبة الفيديو',
      exploreDiscover: 'استكشاف أطلس المعرفة',
      reportSingular: 'تقرير',
      reportPlural: 'تقارير',
    },
    states: {
      loadingNews: 'جاري جلب التقارير الحية من المصادر الدولية...',
      loadingVideos: 'جاري تحميل القنوات التعليمية المعتمدة...',
      feedUnavailableTitle: 'الخلاصات الحية غير متاحة مؤقتاً',
      feedUnavailableDesc:
        'تعذر الوصول إلى المصادر الدولية حالياً. منصة KnowledgeBooks لا تنشر نتائج وهمية أبداً. يُرجى المحاولة مجدداً.',
      partialFeedNotice: 'تعذر الوصول إلى بعض المصادر؛ يتم عرض التقارير المتاحة.',
      retry: 'إعادة المحاولة',
      noArticlesCategory: 'لا توجد مقالات مطابقة في هذا القسم حالياً.',
      noVideosCategory: 'لا تتوفر مقاطع فيديو في هذا التصنيف حالياً.',
    },
    reader: {
      backToFeed: 'العودة إلى KnowledgeBooks',
      publishedOn: 'تاريخ النشر',
      sourceLabel: 'الناشر الأصلي',
      copyrightNotice:
        'احتراماً لحقوق النشر ودعماً للصحافة الأصلية، تعرض KnowledgeBooks ملخصاً موجزاً مع رابط مباشر للمقال الكامل لدى الناشر.',
      readOriginal: 'اقرأ المقال كاملاً في المصدر الأصلي',
      readArticle: 'اقرأ المقال',
      relatedStories: 'تغطيات ذات صلة',
      verificationPanel: 'تقييم الموثوقية',
    },
    videos: {
      centerTitle: 'مركز فيديو KnowledgeBooks',
      centerSubtitle: 'محاضرات تعليمية، شروحات علمية، أفلام وثائقية، وتقارير إخبارية دولية مرخصة.',
      allVideos: 'كل الفيديوهات',
      education: 'تعليم',
      documentary: 'وثائقيات',
      science: 'علوم وتقنية',
      world: 'أخبار العالم',
      watchOnYoutube: 'المشاهدة على يوتيوب',
      youtubeShort: 'يوتيوب',
      closePlayer: 'إغلاق المشغل',
      nowPlaying: 'يعمل الآن',
    },
    discover: {
      title: 'اكتشف KnowledgeBooks',
      subtitle: 'مسارات معرفية منظمة في الصحافة العالمية، البحث العلمي، والسينما الوثائقية.',
      pillarsTitle: 'ركائز المعرفة',
      pillarWorldTitle: 'الشؤون الدولية والسياق العالمي',
      pillarWorldDesc: 'تغطية عابرة للحدود من هيئات البث العامة والمؤسسات الإعلامية الموثوقة.',
      pillarScienceTitle: 'المرصد والاكتشافات العلمية',
      pillarScienceDesc: 'بيانات أولية من وكالات الفضاء ومراكز الأبحاث العالمية.',
      pillarDocsTitle: 'أرشيف الوثائقيات المعرفية',
      pillarDocsDesc: 'تحقيقات مرئية وسلاسل تعليمية من قنوات وثائقية معتمدة.',
      sourceDirectoryTitle: 'دليل المصادر الموثوقة وسياسة التحقق',
      sourceDirectoryDesc:
        'تميّز KnowledgeBooks بوضوح بين المصادر التحريرية الموثقة والتقارير غير المؤكدة مع الإحالة المباشرة للناشر.',
      browseTopic: 'تصفح القسم',
    },
    footer: {
      mission: 'اكتشف العالم. افهم كل شيء. محرك بحث معرفي عالمي وإعلام متعدد اللغات يحيل دائماً للمصادر الأصلية.',
      editorialPolicy: 'جامعة أكسفورد · Crossref · أوبن أليكس · المكتبة المفتوحة · GitHub · الصحافة الدولية · عربي / فرنسي / إنجليزي',
      copyright: 'منصة KnowledgeBooks العالمية للبحث والمعرفة',
    },
    auth: {
      welcomeTitle: 'مرحبًا بكم في KnowledgeBooks',
      welcomeSubtitle: 'اكتشف العالم. افهم كل شيء. سجّل الدخول بحساب Google للوصول إلى الأخبار الموثوقة والأبحاث العالمية والأفلام الوثائقية.',
      continueWithGoogle: 'المتابعة باستخدام Google',
      signingIn: 'جاري تسجيل الدخول عبر Google...',
      checkingSession: 'جاري التحقق من الجلسة...',
      protectedNotice: 'محتوى محمي · يجب تسجيل الدخول للوصول إلى منصة KnowledgeBooks',
      profileBtn: 'الملف الشخصي',
      signOutBtn: 'تسجيل الخروج',
      profileTitle: 'الملف الشخصي',
      accountDetails: 'تم تسجيل الدخول عبر مصادقة Google',
      providerLabel: 'مزوّد المصادقة',
      emailVerifiedLabel: 'حالة البريد الإلكتروني',
      verifiedYes: 'حساب موثّق',
      verifiedNo: 'بانتظار التوثيق',
      languageLabel: 'لغة الواجهة',
      closeBtn: 'إغلاق',
      offlineError: 'يبدو أنك غير متصل بالإنترنت. يرجى التحقق من الاتصال والمحاولة مرة أخرى.',
      popupClosedError: 'تم إغلاق نافذة اختيار حساب Google قبل إتمام الدخول. اضغط على المتابعة باستخدام Google للمحاولة مجدداً.',
      popupBlockedError: 'تم حظر النافذة المنبثقة من قِبل المتصفح. يرجى السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة.',
      unauthorizedDomainError: 'هذا النطاق غير مصرح به بعد في Firebase Authentication. أضفه في Firebase Console -> Authentication -> Settings -> Authorized domains.',
      notConfiguredError: 'لم يتم إعداد Firebase Authentication بعد. يرجى إضافة متغيرات البيئة VITE_FIREBASE_* المطلوبة.',
      providerDisabledError: 'تسجيل الدخول عبر Google غير مفعّل في Firebase Authentication. فعّل مزوّد Google من Firebase Console -> Authentication -> Sign-in method.',
      invalidConfigError: 'بيانات إعداد Firebase Authentication غير صالحة. يرجى التحقق من متغيرات البيئة VITE_FIREBASE_*.',
      userDisabledError: 'تم تعطيل هذا الحساب في Firebase Authentication.',
      missingVarsLabel: 'متغيرات البيئة الناقصة',
      fallbackReader: 'قارئ',
      genericAuthError: 'تعذّر إتمام تسجيل الدخول عبر Google حالياً. يرجى المحاولة مرة أخرى.',
    },
    errorBoundary: {
      message: 'حدث خطأ أثناء تحميل هذه الصفحة. يرجى إعادة تحميل الصفحة للمتابعة.',
      reload: 'إعادة التحميل',
    },
    publicDashboard: {
      navLabel: 'Public Dashboard',
      openBtn: 'عرض لوحة Public Dashboard',
      title: 'Public Dashboard',
      subtitle:
        'لوحة إحصاءات عامة متاحة لجميع زوار منصة KnowledgeBooks دون الحاجة إلى تسجيل الدخول.',
      metricHeading: 'Total Registered Accounts',
      metricCaption: 'العدد الإجمالي الحقيقي للحسابات الموثقة والمسجلة في KnowledgeBooks مباشرة من Firebase.',
      liveLabel: 'تحديث تلقائي مباشر عند تسجيل أي حساب جديد',
      lastUpdatedLabel: 'آخر تحديث للعداد',
      noTimestampLabel: 'متصل مباشرة بقاعدة Firebase',
      refreshBtn: 'تحديث',
      refreshingBtn: 'جارٍ التحديث...',
      lastCheckedLabel: 'تم الفحص من الخادم في',
      privacyTitle: 'حماية تامة للخصوصية',
      privacyDesc:
        'تُعرض القيمة الإجمالية فقط دون إظهار أي أسماء مستخدمين أو عناوين بريد إلكتروني أو بيانات شخصية.',
      atomicTitle: 'احتساب حقيقي وموثق',
      atomicDesc:
        'يتم تحديث العداد تلقائياً ومرة واحدة لكل حساب موثق عبر قواعد أمان Firestore دون أي أرقام وهمية أو تجريبية.',
      backToAppBtn: 'العودة إلى KnowledgeBooks',
      signInBtn: 'تسجيل الدخول عبر Google',
      unavailableError:
        'تعذّر قراءة العدد المباشر للحسابات حالياً. يرجى المحاولة مجدداً.',
      offlineRefreshError:
        'جهازك غير متصل بالإنترنت حاليًا. يرجى إعادة الاتصال بالشبكة والمحاولة مجدداً.',
      notFoundError:
        'مسار API الخاص بعدد الحسابات غير موجود (خطأ 404). تأكد من نشر المسار /api/public-stats/accounts.',
      serverError:
        'حدث خطأ داخلي في الخادم (خطأ 500) أثناء جلب عدد الحسابات من Firebase.',
      firebasePermissionError:
        'رفضت قواعد صلاحيات Firebase قراءة إحصائيات الحسابات العامة (خطأ 403).',
      firebaseConfigError:
        'إعدادات مشروع Firebase أو قاعدة البيانات غير مكتملة على الخادم (تحقق من متغيرات البيئة في Vercel).',
      timeoutError:
        'انتهت مهلة الطلب أثناء انتظار استجابة الخادم. يرجى المحاولة مرة أخرى.',
      networkOrCorsError:
        'جهازك متصل بالإنترنت، لكن تعذّر الوصول إلى واجهة الخادم (خطأ شبكة أو CORS أو حظر الاتصال).',
      refreshSuccessMsg: 'تم تحديث العدد بنجاح من الخادم.',
    },
  },
};
