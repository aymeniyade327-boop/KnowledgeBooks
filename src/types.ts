export type Language = 'en' | 'fr' | 'ar';

export type VerificationStatus = 'verified' | 'unverified';

export type SearchCategory =
  | 'all'
  | 'web'
  | 'academic'
  | 'books'
  | 'videos'
  | 'news'
  | 'programming'
  | 'images'
  | 'science'
  | 'education'
  | 'technology';

export type SearchSourceKind =
  | 'brave'
  | 'searxng'
  | 'oxford'
  | 'google'
  | 'googlebooks'
  | 'news'
  | 'facebook'
  | 'openalex'
  | 'crossref'
  | 'openlibrary'
  | 'stackexchange'
  | 'github'
  | 'nominatim'
  | 'wikimedia'
  | 'youtube';

export type SortOrder = 'relevance' | 'newest';

export interface CategoryItem {
  id: string;
  slug: string;
  labels: {
    en: string;
    fr: string;
    ar: string;
  };
  enabled: boolean;
  isBuiltIn: boolean;
  order: number;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  category: string;
  language: Language;
  sourceName: string;
  sourceDomain: string;
  sourceUrl: string;
  imageUrl: string | null;
  publishedAt: string;
  verificationStatus: VerificationStatus;
  verificationReason: string;
  isBreaking?: boolean;
  isFeatured?: boolean;
}

export interface VideoItem {
  id: string;
  youtubeId: string;
  title: string;
  description: string;
  category: string;
  language: Language;
  channelName: string;
  thumbnailUrl: string;
  publishedAt: string;
  sourceUrl: string;
  isFeaturedDocumentary?: boolean;
}

export interface FacebookFeedStatus {
  status: 'ok' | 'unconfigured' | 'error';
  message?: string;
  count: number;
}

export interface NewsFeedResponse {
  articles: NewsArticle[];
  status: 'ok' | 'partial' | 'unavailable';
  fetchedAt: string;
  sourcesQueried: number;
  sourcesSucceeded: number;
  errorMessage?: string;
  facebookStatus?: FacebookFeedStatus;
}

export type NewsSearchSourceFilter = 'all' | 'press' | 'google_news' | 'facebook';
export type NewsSearchLangScope = 'all' | Language;

export interface NewsSearchResponse {
  query: string;
  category: string;
  langScope: NewsSearchLangScope;
  sourceFilter: NewsSearchSourceFilter;
  verification: 'all' | VerificationStatus;
  sort: SortOrder;
  page: number;
  pageSize: number;
  totalResults: number;
  totalPages: number;
  articles: NewsArticle[];
  sourcesChecked: string[];
  status: 'ok' | 'partial' | 'unavailable';
  latencyMs: number;
  facebookStatus?: FacebookFeedStatus;
}

export interface VideoFeedResponse {
  videos: VideoItem[];
  status: 'ok' | 'partial' | 'unavailable';
  fetchedAt: string;
  errorMessage?: string;
}

export interface SearchResultItem {
  id: string;
  title: string;
  description: string;
  url: string;
  domain: string;
  sourceName: string;
  sourceKind: SearchSourceKind;
  category: SearchCategory;
  imageUrl: string | null;
  publishedAt?: string;
  verificationStatus?: VerificationStatus;
  authorOrChannel?: string;
  youtubeId?: string;
  relevanceScore: number;
}

export interface KnowledgePanelFact {
  label: string;
  value: string;
}

export interface KnowledgePanelData {
  title: string;
  subtitle?: string;
  summary: string;
  imageUrl: string | null;
  sourceUrl: string;
  sourceLabel: string;
  language: Language;
  facts: KnowledgePanelFact[];
  relatedArticles: Array<{
    title: string;
    description: string;
    url: string;
    sourceName: string;
  }>;
  relatedVideos: VideoItem[];
  images: Array<{
    title: string;
    imageUrl: string;
    pageUrl: string;
    sourceName: string;
  }>;
}

export interface SearchSourcesStatus {
  brave?: 'ok' | 'unconfigured' | 'rate_limited' | 'unavailable' | 'error';
  braveMessage?: string;
  searxng?: 'ok' | 'unconfigured' | 'rate_limited' | 'unavailable' | 'error';
  searxngMessage?: string;
  oxford?: 'ok' | 'unavailable';
  oxfordMessage?: string;
  google: 'ok' | 'unconfigured' | 'rate_limited' | 'error';
  googleMessage?: string;
  googlebooks?: 'ok' | 'rate_limited' | 'unavailable';
  news: 'ok' | 'unavailable';
  facebook: 'ok' | 'unconfigured' | 'error';
  facebookMessage?: string;
  openalex: 'ok' | 'rate_limited' | 'unavailable';
  openalexMessage?: string;
  crossref?: 'ok' | 'rate_limited' | 'unavailable';
  openlibrary: 'ok' | 'rate_limited' | 'unavailable';
  stackexchange?: 'ok' | 'rate_limited' | 'unavailable';
  github?: 'ok' | 'rate_limited' | 'unavailable';
  nominatim?: 'ok' | 'unavailable';
  wikimedia?: 'ok' | 'unavailable';
  videos: 'ok' | 'unavailable';
}

export interface SearchResponse {
  query: string;
  understoodQuery?: string;
  isLongQuestion?: boolean;
  category: SearchCategory;
  lang: Language;
  page: number;
  pageSize: number;
  totalResults: number;
  totalPages: number;
  results: SearchResultItem[];
  allResultsForAi: Array<{
    index: number;
    title: string;
    description: string;
    sourceName: string;
    url: string;
  }>;
  knowledgePanel: KnowledgePanelData | null;
  sourcesStatus: SearchSourcesStatus;
  latencyMs: number;
}

export interface AiCitation {
  index: number;
  title: string;
  sourceName: string;
  url: string;
}

export interface AiAnswerData {
  status: 'ok' | 'unavailable' | 'error';
  errorMessage?: string;
  sourcedFacts: Array<{
    fact: string;
    citationIndices: number[];
  }>;
  aiExplanation: string;
  citations: AiCitation[];
}

export interface SuggestResponse {
  query: string;
  suggestions: Array<{
    title: string;
    description: string;
    url: string;
  }>;
}
