import crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';
import type {
  Language,
  NewsArticle,
  NewsFeedResponse,
  VerificationStatus,
  VideoFeedResponse,
  VideoItem,
} from '../src/types.ts';

interface FeedSourceConfig {
  url: string;
  sourceName: string;
  sourceDomain: string;
  category: string;
  language: Language;
  verificationStatus: VerificationStatus;
  verificationReason: string;
  sortByDateBeforeSlice?: boolean;
  stripTrailingSource?: boolean;
}

interface YouTubeFeedConfig {
  channelId: string;
  channelName: string;
  category: string;
  language: Language;
  isFeaturedDocumentary?: boolean;
}

const RSS_FEED_CATALOG: FeedSourceConfig[] = [
  // ENGLISH
  {
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    sourceName: 'BBC News',
    sourceDomain: 'bbc.com',
    category: 'world',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Public international broadcaster with editorial fact-checking standards.',
  },
  {
    url: 'https://www.aljazeera.com/xml/rss/all.xml',
    sourceName: 'Al Jazeera English',
    sourceDomain: 'aljazeera.com',
    category: 'world',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Established international news network.',
  },
  {
    url: 'https://www.france24.com/en/rss',
    sourceName: 'France 24',
    sourceDomain: 'france24.com',
    category: 'world',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'French international public news broadcaster.',
  },
  {
    url: 'https://feeds.npr.org/1004/rss.xml',
    sourceName: 'NPR World',
    sourceDomain: 'npr.org',
    category: 'world',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Public editorial newsroom with verified correspondents.',
  },
  {
    url: 'https://feeds.bbci.co.uk/news/technology/rss.xml',
    sourceName: 'BBC Technology',
    sourceDomain: 'bbc.com',
    category: 'technology',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified international technology desk.',
  },
  {
    url: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
    sourceName: 'Ars Technica',
    sourceDomain: 'arstechnica.com',
    category: 'technology',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Peer-reviewed technology and engineering publication.',
  },
  {
    url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss',
    sourceName: 'NASA',
    sourceDomain: 'nasa.gov',
    category: 'science',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Official space agency primary scientific dispatches.',
  },
  {
    url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
    sourceName: 'BBC Science',
    sourceDomain: 'bbc.com',
    category: 'science',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified international science journalism desk.',
  },
  {
    url: 'https://www.sciencedaily.com/rss/top/science.xml',
    sourceName: 'ScienceDaily',
    sourceDomain: 'sciencedaily.com',
    category: 'science',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'University and peer-reviewed research news digest.',
  },
  {
    url: 'https://feeds.bbci.co.uk/news/business/rss.xml',
    sourceName: 'BBC Business',
    sourceDomain: 'bbc.com',
    category: 'business',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified international markets and economy desk.',
  },
  {
    url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114',
    sourceName: 'CNBC International',
    sourceDomain: 'cnbc.com',
    category: 'business',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified financial and global business wire.',
  },
  {
    url: 'https://feeds.bbci.co.uk/sport/rss.xml',
    sourceName: 'BBC Sport',
    sourceDomain: 'bbc.com',
    category: 'sports',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified international sports editorial desk.',
  },
  {
    url: 'https://feeds.bbci.co.uk/news/health/rss.xml',
    sourceName: 'BBC Health',
    sourceDomain: 'bbc.com',
    category: 'health',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified public health and medical reporting.',
  },
  {
    url: 'https://www.who.int/rss-feeds/news-english.xml',
    sourceName: 'World Health Organization',
    sourceDomain: 'who.int',
    category: 'health',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Official United Nations global public health authority.',
  },
  {
    url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml',
    sourceName: 'BBC Culture & Arts',
    sourceDomain: 'bbc.com',
    category: 'entertainment',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified arts, cinema, and cultural journalism.',
  },
  {
    url: 'https://feeds.bbci.co.uk/news/education/rss.xml',
    sourceName: 'BBC Education',
    sourceDomain: 'bbc.com',
    category: 'education',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified global education and academic policy desk.',
  },
  {
    url: 'https://theconversation.com/global/topics/education-140/articles.atom',
    sourceName: 'The Conversation',
    sourceDomain: 'theconversation.com',
    category: 'education',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Academic journalism authored by university researchers.',
  },
  {
    url: 'https://news.google.com/rss/search?q=%22National+Geographic+Abu+Dhabi%22+OR+%22National+Geographic%22+when:90d&hl=en-US&gl=US&ceid=US:en',
    sourceName: 'National Geographic Abu Dhabi',
    sourceDomain: 'natgeotv.com',
    category: 'science',
    language: 'en',
    verificationStatus: 'verified',
    verificationReason: 'Verified science, wildlife, exploration, and documentary dispatches from National Geographic Abu Dhabi & National Geographic.',
    sortByDateBeforeSlice: true,
    stripTrailingSource: true,
  },

  // FRENCH
  {
    url: 'https://www.france24.com/fr/rss',
    sourceName: 'France 24',
    sourceDomain: 'france24.com',
    category: 'world',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Chaîne internationale publique vérifiée.',
  },
  {
    url: 'https://www.rfi.fr/fr/monde/rss',
    sourceName: 'RFI Monde',
    sourceDomain: 'rfi.fr',
    category: 'world',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Radio France Internationale — rédaction vérifiée.',
  },
  {
    url: 'https://www.lemonde.fr/pixels/rss_full.xml',
    sourceName: 'Le Monde Pixels',
    sourceDomain: 'lemonde.fr',
    category: 'technology',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Rédaction technologique vérifiée du Monde.',
  },
  {
    url: 'https://www.futura-sciences.com/rss/actualites.xml',
    sourceName: 'Futura Sciences',
    sourceDomain: 'futura-sciences.com',
    category: 'science',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Média scientifique francophone de référence.',
  },
  {
    url: 'https://www.lemonde.fr/sciences/rss_full.xml',
    sourceName: 'Le Monde Sciences',
    sourceDomain: 'lemonde.fr',
    category: 'science',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Rédaction scientifique vérifiée.',
  },
  {
    url: 'https://www.lemonde.fr/economie/rss_full.xml',
    sourceName: 'Le Monde Économie',
    sourceDomain: 'lemonde.fr',
    category: 'business',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Rédaction économique vérifiée.',
  },
  {
    url: 'https://www.france24.com/fr/sports/rss',
    sourceName: 'France 24 Sports',
    sourceDomain: 'france24.com',
    category: 'sports',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Actualités sportives internationales vérifiées.',
  },
  {
    url: 'https://www.lemonde.fr/sante/rss_full.xml',
    sourceName: 'Le Monde Santé',
    sourceDomain: 'lemonde.fr',
    category: 'health',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Information médicale et santé publique vérifiée.',
  },
  {
    url: 'https://www.france24.com/fr/culture/rss',
    sourceName: 'France 24 Culture',
    sourceDomain: 'france24.com',
    category: 'entertainment',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Journalisme culturel et artistique vérifié.',
  },
  {
    url: 'https://theconversation.com/fr/articles.atom',
    sourceName: 'The Conversation FR',
    sourceDomain: 'theconversation.com',
    category: 'education',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Analyses académiques rédigées par des chercheurs.',
  },
  {
    url: 'https://news.google.com/rss/search?q=%22National+Geographic+Abu+Dhabi%22+OR+%22National+Geographic%22+sciences+when:90d&hl=fr&gl=FR&ceid=FR:fr',
    sourceName: 'National Geographic Abu Dhabi',
    sourceDomain: 'natgeotv.com',
    category: 'science',
    language: 'fr',
    verificationStatus: 'verified',
    verificationReason: 'Actualités scientifiques, nature et documentaires de National Geographic Abu Dhabi et National Geographic.',
    sortByDateBeforeSlice: true,
    stripTrailingSource: true,
  },

  // ARABIC
  {
    url: 'https://feeds.bbci.co.uk/arabic/rss.xml',
    sourceName: 'بي بي سي عربي',
    sourceDomain: 'bbc.com',
    category: 'world',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'هيئة إذاعة دولية معتمدة بمعايير تحقق تحريري.',
  },
  {
    url: 'https://www.france24.com/ar/rss',
    sourceName: 'فرانس 24',
    sourceDomain: 'france24.com',
    category: 'world',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'شبكة إخبارية دولية موثوقة.',
  },
  {
    url: 'https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9',
    sourceName: 'الجزيرة نت',
    sourceDomain: 'aljazeera.net',
    category: 'world',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'شبكة إخبارية دولية معتمدة.',
  },
  {
    url: 'https://feeds.bbci.co.uk/arabic/scienceandtech/rss.xml',
    sourceName: 'بي بي سي عربي · علوم وتكنولوجيا',
    sourceDomain: 'bbc.com',
    category: 'technology',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'قسم التكنولوجيا والعلوم المعتمد في بي بي سي عربي.',
  },
  {
    url: 'https://feeds.bbci.co.uk/arabic/scienceandtech/rss.xml',
    sourceName: 'بي بي سي عربي · علوم',
    sourceDomain: 'bbc.com',
    category: 'science',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'تقارير علمية موثقة من مصادر دولية.',
  },
  {
    url: 'https://feeds.bbci.co.uk/arabic/business/rss.xml',
    sourceName: 'بي بي سي عربي · اقتصاد',
    sourceDomain: 'bbc.com',
    category: 'business',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'تقارير الأسواق والاقتصاد الدولي الموثقة.',
  },
  {
    url: 'https://feeds.bbci.co.uk/arabic/sports/rss.xml',
    sourceName: 'بي بي سي عربي · رياضة',
    sourceDomain: 'bbc.com',
    category: 'sports',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'أخبار رياضية دولية موثقة.',
  },
  {
    url: 'https://www.who.int/rss-feeds/news-arabic.xml',
    sourceName: 'منظمة الصحة العالمية',
    sourceDomain: 'who.int',
    category: 'health',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'بيانات رسمية صادرة عن منظمة الصحة العالمية.',
  },
  {
    url: 'https://www.france24.com/ar/%D8%AB%D9%82%D8%A7%D9%81%D8%A9/rss',
    sourceName: 'فرانس 24 ثقافة',
    sourceDomain: 'france24.com',
    category: 'entertainment',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'تغطية ثقافية وفنية موثقة.',
  },
  {
    url: 'https://feeds.bbci.co.uk/arabic/middleeast/rss.xml',
    sourceName: 'بي بي سي عربي · تعليم ومجتمع',
    sourceDomain: 'bbc.com',
    category: 'education',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'تقارير تعليمية ومعرفية دولية.',
  },
  {
    url: 'https://news.google.com/rss/search?q=%22%D9%86%D8%A7%D8%B4%D9%88%D9%86%D8%A7%D9%84+%D8%AC%D9%8A%D9%88%D8%BA%D8%B1%D8%A7%D9%81%D9%8A%D9%83%22+(%22%D8%A3%D8%A8%D9%88+%D8%B8%D8%A8%D9%8A%22+OR+%22%D8%A3%D8%A8%D9%88%D8%B8%D8%A8%D9%8A%22+OR+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9)&hl=ar&gl=AE&ceid=AE:ar',
    sourceName: 'ناشونال جيوغرافيك أبوظبي',
    sourceDomain: 'natgeotv.com',
    category: 'science',
    language: 'ar',
    verificationStatus: 'verified',
    verificationReason: 'أخبار وتقارير علمية ووثائقية موثقة من ناشونال جيوغرافيك أبوظبي.',
    sortByDateBeforeSlice: true,
    stripTrailingSource: true,
  },
];

const YOUTUBE_CHANNELS: YouTubeFeedConfig[] = [
  {
    channelId: 'UCLA_DiR1FfKNvjuUpBHmylQ',
    channelName: 'NASA',
    category: 'science',
    language: 'en',
  },
  {
    channelId: 'UCsXVk37bltHxD1rDPwtNM8Q',
    channelName: 'Kurzgesagt – In a Nutshell',
    category: 'education',
    language: 'en',
  },
  {
    channelId: 'UCsooa4yRKGN_zEE8iknghZA',
    channelName: 'TED-Ed',
    category: 'education',
    language: 'en',
  },
  {
    channelId: 'UCW39zufHfsuGgpLviKh297Q',
    channelName: 'DW Documentary',
    category: 'documentary',
    language: 'en',
    isFeaturedDocumentary: true,
  },
  {
    channelId: 'UCHnyfMqiRRG1u-2MsSQLbXA',
    channelName: 'Veritasium',
    category: 'science',
    language: 'en',
  },
  {
    channelId: 'UC16niRr50-MSBwiO3YDb3RA',
    channelName: 'BBC News',
    category: 'world',
    language: 'en',
  },
  {
    channelId: 'UCCCPCZNChQdGa9EkATeye4g',
    channelName: 'FRANCE 24',
    category: 'world',
    language: 'fr',
  },
  {
    channelId: 'UCwI-JbGNsojunnHbFAc0M4Q',
    channelName: 'ARTE',
    category: 'documentary',
    language: 'fr',
    isFeaturedDocumentary: true,
  },
  {
    channelId: 'UCaNlbnghtwlsGF-KzAFThqA',
    channelName: 'ScienceÉtonnante',
    category: 'science',
    language: 'fr',
  },
  {
    channelId: 'UC6dMVNhZmJYFf7SPv1WLMuQ',
    channelName: 'National Geographic France',
    category: 'documentary',
    language: 'fr',
    isFeaturedDocumentary: true,
  },
  {
    channelId: 'UCYpRDnhk5H8h16jpS84uqsA',
    channelName: 'Le Monde',
    category: 'education',
    language: 'fr',
  },
  {
    channelId: 'UCfiwzLy-8yKzIbsmZTzxDgw',
    channelName: 'الجزيرة',
    category: 'world',
    language: 'ar',
  },
  {
    channelId: 'UC30ditU5JI16o5NbFsHde_Q',
    channelName: 'DW عربية',
    category: 'documentary',
    language: 'ar',
    isFeaturedDocumentary: true,
  },
  {
    channelId: 'UC0LSnqrwqtMwl2YwfUpO66g',
    channelName: 'الجزيرة الوثائقية',
    category: 'documentary',
    language: 'ar',
    isFeaturedDocumentary: true,
  },
  {
    channelId: 'UCelk6aHijZq-GJBBB9YpReA',
    channelName: 'بي بي سي عربي',
    category: 'science',
    language: 'ar',
  },
  {
    channelId: 'UCLiTe0aOHShx7hXGyqZ9UIw',
    channelName: 'ناشونال جيوغرافيك أبوظبي',
    category: 'documentary',
    language: 'ar',
    isFeaturedDocumentary: true,
  },
  {
    channelId: 'UCpVm7bg6pXKo1Pr6k5kxG9A',
    channelName: 'National Geographic',
    category: 'documentary',
    language: 'en',
    isFeaturedDocumentary: true,
  },
];

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
});

const CACHE_TTL_MS = 5 * 60 * 1000;
const newsCache = new Map<string, { timestamp: number; data: NewsFeedResponse }>();
const videoCache = new Map<string, { timestamp: number; data: VideoFeedResponse }>();
const facebookCache = new Map<string, { timestamp: number; articles: NewsArticle[] }>();
const wikipediaNewsCache = new Map<string, { timestamp: number; articles: NewsArticle[] }>();

export function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractYouTubeId(input: string): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (
      parsed.hostname === 'www.youtube.com' ||
      parsed.hostname === 'youtube.com' ||
      parsed.hostname === 'm.youtube.com' ||
      parsed.hostname === 'www.youtube-nocookie.com'
    ) {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const embedMatch = /^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/.exec(parsed.pathname);
      if (embedMatch?.[1]) return embedMatch[1];
    }
  } catch {
    return null;
  }
  return null;
}

function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCharCode(code) : '';
    });
}

function stripHtmlToSummary(raw: unknown, maxLen = 240): string {
  if (typeof raw !== 'string') {
    if (raw && typeof raw === 'object' && '#text' in raw && typeof (raw as Record<string, unknown>)['#text'] === 'string') {
      raw = (raw as Record<string, unknown>)['#text'];
    } else {
      return '';
    }
  }
  const decoded = decodeEntities(String(raw))
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const plain = decoded.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (plain.length <= maxLen) return plain;
  const sliced = plain.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced}...`;
}

function extractText(val: unknown): string {
  if (typeof val === 'string') return decodeEntities(val).replace(/<[^>]*>/g, '').trim();
  if (val && typeof val === 'object' && '#text' in val) {
    return extractText((val as Record<string, unknown>)['#text']);
  }
  return '';
}

function extractImageFromItem(item: Record<string, unknown>, rawDesc: string): string | null {
  const candidates: string[] = [];

  const mediaThumb = item['media:thumbnail'];
  if (Array.isArray(mediaThumb) && mediaThumb[0]?.['@_url']) {
    candidates.push(String(mediaThumb[0]['@_url']));
  } else if (mediaThumb && typeof mediaThumb === 'object' && '@_url' in mediaThumb) {
    candidates.push(String((mediaThumb as Record<string, unknown>)['@_url']));
  }

  const mediaContent = item['media:content'];
  if (Array.isArray(mediaContent)) {
    for (const mc of mediaContent) {
      if (mc && typeof mc === 'object' && '@_url' in mc) {
        candidates.push(String((mc as Record<string, unknown>)['@_url']));
      }
    }
  } else if (mediaContent && typeof mediaContent === 'object' && '@_url' in mediaContent) {
    candidates.push(String((mediaContent as Record<string, unknown>)['@_url']));
  }

  const enclosure = item['enclosure'];
  if (Array.isArray(enclosure)) {
    for (const enc of enclosure) {
      if (enc && typeof enc === 'object' && '@_url' in enc) {
        const t = String((enc as Record<string, unknown>)['@_type'] ?? '');
        if (!t || t.startsWith('image/')) {
          candidates.push(String((enc as Record<string, unknown>)['@_url']));
        }
      }
    }
  } else if (enclosure && typeof enclosure === 'object' && '@_url' in enclosure) {
    const t = String((enclosure as Record<string, unknown>)['@_type'] ?? '');
    if (!t || t.startsWith('image/')) {
      candidates.push(String((enclosure as Record<string, unknown>)['@_url']));
    }
  }

  const imgMatch = /<img[^>]+src=["']([^"']+)["']/i.exec(rawDesc);
  if (imgMatch?.[1]) {
    candidates.push(imgMatch[1]);
  }

  for (const c of candidates) {
    const safe = sanitizeHttpUrl(c);
    if (safe && !safe.includes('pixel') && !safe.includes('1x1')) {
      return safe;
    }
  }
  return null;
}

function extractLink(rawLink: unknown): string | null {
  if (typeof rawLink === 'string') return sanitizeHttpUrl(rawLink);
  if (Array.isArray(rawLink)) {
    for (const entry of rawLink) {
      if (typeof entry === 'string') {
        const s = sanitizeHttpUrl(entry);
        if (s) return s;
      } else if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        if ((obj['@_rel'] === 'alternate' || !obj['@_rel']) && obj['@_href']) {
          const s = sanitizeHttpUrl(obj['@_href']);
          if (s) return s;
        }
      }
    }
  } else if (rawLink && typeof rawLink === 'object') {
    const obj = rawLink as Record<string, unknown>;
    if (obj['@_href']) return sanitizeHttpUrl(obj['@_href']);
    if (obj['#text']) return sanitizeHttpUrl(obj['#text']);
  }
  return null;
}

function normalizeDate(rawDate: unknown): string {
  const str = extractText(rawDate);
  if (!str) return new Date().toISOString();
  const parsed = Date.parse(str);
  return Number.isNaN(parsed) ? new Date().toISOString() : new Date(parsed).toISOString();
}

async function fetchSingleFeed(source: FeedSourceConfig): Promise<NewsArticle[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4200);
  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'KnowledgeBooksBot/1.0 (+https://knowledgebooks.org; educational aggregator)',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const xml = await res.text();
    const doc = xmlParser.parse(xml) as Record<string, unknown>;

    const rssItems = (doc?.rss as Record<string, unknown> | undefined)?.channel as
      | Record<string, unknown>
      | undefined;
    const atomFeed = doc?.feed as Record<string, unknown> | undefined;

    let rawEntries: Record<string, unknown>[] = [];
    if (rssItems?.item) {
      rawEntries = Array.isArray(rssItems.item)
        ? (rssItems.item as Record<string, unknown>[])
        : [rssItems.item as Record<string, unknown>];
    } else if (atomFeed?.entry) {
      rawEntries = Array.isArray(atomFeed.entry)
        ? (atomFeed.entry as Record<string, unknown>[])
        : [atomFeed.entry as Record<string, unknown>];
    }

    if (source.sortByDateBeforeSlice && rawEntries.length > 1) {
      rawEntries = [...rawEntries].sort((a, b) => {
        const da = Date.parse(extractText(a.pubDate ?? a.published ?? a.updated)) || 0;
        const db = Date.parse(extractText(b.pubDate ?? b.published ?? b.updated)) || 0;
        return db - da;
      });
    }

    const articles: NewsArticle[] = [];
    for (const entry of rawEntries.slice(0, 10)) {
      let title = extractText(entry.title);
      if (source.stripTrailingSource && title) {
        title = title.replace(/\s+-\s+[^-]+$/, '').trim() || title;
      }
      const sourceUrl = extractLink(entry.link ?? entry.id);
      if (!title || !sourceUrl) continue;

      const rawDesc =
        typeof entry.description === 'string'
          ? entry.description
          : typeof entry.summary === 'string'
            ? entry.summary
            : typeof entry['content:encoded'] === 'string'
              ? entry['content:encoded']
              : '';

      const summary =
        stripHtmlToSummary(entry.description ?? entry.summary ?? entry.content ?? entry['media:description']) ||
        title;

      const imageUrl = extractImageFromItem(entry, rawDesc);
      const publishedAt = normalizeDate(entry.pubDate ?? entry.published ?? entry.updated);
      const id = crypto.createHash('sha1').update(`${source.sourceDomain}:${sourceUrl}`).digest('hex').slice(0, 16);

      articles.push({
        id,
        title,
        summary,
        category: source.category,
        language: source.language,
        sourceName: source.sourceName,
        sourceDomain: source.sourceDomain,
        sourceUrl,
        imageUrl,
        publishedAt,
        verificationStatus: source.verificationStatus,
        verificationReason: source.verificationReason,
      });
    }
    return articles;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchOptionalGuardianApi(category: string, query: string): Promise<NewsArticle[]> {
  const key = process.env.GUARDIAN_API_KEY?.trim();
  if (!key) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const url = new URL('https://content.guardianapis.com/search');
    url.searchParams.set('api-key', key);
    url.searchParams.set('show-fields', 'trailText,thumbnail');
    url.searchParams.set('page-size', '10');
    if (query) url.searchParams.set('q', query);
    if (category && category !== 'all') {
      const sectionMap: Record<string, string> = {
        world: 'world',
        technology: 'technology',
        science: 'science',
        business: 'business',
        sports: 'sport',
        health: 'society',
        entertainment: 'culture',
        education: 'education',
      };
      if (sectionMap[category]) url.searchParams.set('section', sectionMap[category]);
    }
    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      response?: {
        results?: Array<{
          id: string;
          webTitle: string;
          webUrl: string;
          webPublicationDate: string;
          sectionId?: string;
          fields?: { trailText?: string; thumbnail?: string };
        }>;
      };
    };
    const results = json.response?.results ?? [];
    return results
      .map((item): NewsArticle | null => {
        const safeUrl = sanitizeHttpUrl(item.webUrl);
        if (!safeUrl) return null;
        return {
          id: crypto.createHash('sha1').update(`guardian:${item.id}`).digest('hex').slice(0, 16),
          title: item.webTitle,
          summary: stripHtmlToSummary(item.fields?.trailText ?? item.webTitle),
          category: category !== 'all' ? category : 'world',
          language: 'en',
          sourceName: 'The Guardian',
          sourceDomain: 'theguardian.com',
          sourceUrl: safeUrl,
          imageUrl: sanitizeHttpUrl(item.fields?.thumbnail),
          publishedAt: item.webPublicationDate || new Date().toISOString(),
          verificationStatus: 'verified',
          verificationReason: 'Verified international editorial publication (Guardian Open Platform).',
        };
      })
      .filter((x): x is NewsArticle => x !== null);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchOptionalGNewsApi(lang: Language, category: string, query: string): Promise<NewsArticle[]> {
  const key = process.env.GNEWS_API_KEY?.trim();
  if (!key) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const endpoint = query ? 'https://gnews.io/api/v4/search' : 'https://gnews.io/api/v4/top-headlines';
    const url = new URL(endpoint);
    url.searchParams.set('apikey', key);
    url.searchParams.set('lang', lang);
    url.searchParams.set('max', '10');
    if (query) {
      url.searchParams.set('q', query);
    } else if (category && category !== 'all') {
      const catMap: Record<string, string> = {
        world: 'world',
        technology: 'technology',
        science: 'science',
        business: 'business',
        sports: 'sports',
        health: 'health',
        entertainment: 'entertainment',
        education: 'nation',
      };
      url.searchParams.set('category', catMap[category] ?? 'world');
    }
    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      articles?: Array<{
        title: string;
        description: string;
        url: string;
        image?: string;
        publishedAt: string;
        source?: { name?: string; url?: string };
      }>;
    };
    return (json.articles ?? [])
      .map((item): NewsArticle | null => {
        const safeUrl = sanitizeHttpUrl(item.url);
        if (!safeUrl || !item.title) return null;
        let domain = 'gnews.io';
        try {
          domain = new URL(safeUrl).hostname.replace(/^www\./, '');
        } catch {
          domain = 'news';
        }
        return {
          id: crypto.createHash('sha1').update(`gnews:${safeUrl}`).digest('hex').slice(0, 16),
          title: item.title,
          summary: stripHtmlToSummary(item.description || item.title),
          category: category !== 'all' ? category : 'world',
          language: lang,
          sourceName: item.source?.name || domain,
          sourceDomain: domain,
          sourceUrl: safeUrl,
          imageUrl: sanitizeHttpUrl(item.image),
          publishedAt: item.publishedAt || new Date().toISOString(),
          verificationStatus: 'unverified',
          verificationReason:
            lang === 'fr'
              ? 'Agrégation de presse externe — vérifiez le lien de l’éditeur original avant de citer.'
              : lang === 'ar'
                ? 'تجميع إخباري خارجي — يُرجى التحقق من رابط الناشر الأصلي قبل الاستشهاد.'
                : 'External wire aggregation — verify original publisher link before citing.',
        };
      })
      .filter((x): x is NewsArticle => x !== null);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

const DEFAULT_FACEBOOK_PAGES: Record<Language, Array<{ id: string; label: string; category: string }>> = {
  en: [
    { id: 'bbcnews', label: 'BBC News', category: 'world' },
    { id: 'aljazeera', label: 'Al Jazeera English', category: 'world' },
    { id: 'france24.english', label: 'France 24', category: 'world' },
    { id: 'nasa', label: 'NASA', category: 'science' },
    { id: 'NatGeo', label: 'National Geographic', category: 'science' },
  ],
  fr: [
    { id: 'FRANCE24', label: 'France 24', category: 'world' },
    { id: 'lemonde.fr', label: 'Le Monde', category: 'world' },
    { id: 'RFI', label: 'RFI', category: 'world' },
  ],
  ar: [
    { id: 'BBCArabic', label: 'بي بي سي عربي', category: 'world' },
    { id: 'aljazeerachannel', label: 'قناة الجزيرة', category: 'world' },
    { id: 'FRANCE24.Arabic', label: 'فرانس 24', category: 'world' },
    { id: 'NatGeoAbuDhabi', label: 'ناشونال جيوغرافيك أبوظبي', category: 'science' },
  ],
};

function buildHeadlineFromSocialPost(message: string): string {
  const cleaned = message.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const firstSentenceEnd = cleaned.search(/[.!?\n]/);
  if (firstSentenceEnd > 24 && firstSentenceEnd <= 115) {
    return cleaned.slice(0, firstSentenceEnd + 1).trim();
  }
  if (cleaned.length <= 115) return cleaned;
  const cut = cleaned.slice(0, 115);
  const lastSpace = cut.lastIndexOf(' ');
  return `${lastSpace > 60 ? cut.slice(0, lastSpace) : cut}...`;
}

function resolveFacebookTargets(lang: Language): Array<{ id: string; label: string; category: string }> {
  const raw = process.env.FACEBOOK_PAGE_IDS?.trim();
  if (!raw) return DEFAULT_FACEBOOK_PAGES[lang];

  const parsed = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[a-zA-Z0-9._-]{1,80}$/.test(s))
    .slice(0, 6);

  if (parsed.length === 0) return DEFAULT_FACEBOOK_PAGES[lang];
  return parsed.map((id) => ({
    id,
    label: id,
    category: id.toLowerCase().includes('nasa') || id.toLowerCase().includes('science') ? 'science' : 'world',
  }));
}

export async function fetchFacebookPageNews(
  lang: Language,
  query = ''
): Promise<{
  status: 'ok' | 'unconfigured' | 'error';
  message?: string;
  articles: NewsArticle[];
}> {
  const token = process.env.FACEBOOK_ACCESS_TOKEN?.trim();
  if (!token) {
    return {
      status: 'unconfigured',
      message:
        lang === 'fr'
          ? 'Le flux d’actualités Facebook n’est pas configuré sur ce serveur (requiert FACEBOOK_ACCESS_TOKEN).'
          : lang === 'ar'
            ? 'خلاصة أخبار فيسبوك غير مفعّلة على الخادم حالياً (تتطلب FACEBOOK_ACCESS_TOKEN).'
            : 'Facebook news feed is not configured on this server (requires FACEBOOK_ACCESS_TOKEN in Secrets).',
      articles: [],
    };
  }

  const targets = resolveFacebookTargets(lang);
  const cacheKey = `${lang}:${targets.map((t) => t.id).join(',')}`;
  const cached = facebookCache.get(cacheKey);
  let baseArticles: NewsArticle[] | null =
    cached && Date.now() - cached.timestamp < CACHE_TTL_MS ? cached.articles : null;

  let lastErrorMessage: string | undefined;

  if (!baseArticles) {
    const fetched: NewsArticle[] = [];
    let succeededPages = 0;

    const settled = await Promise.allSettled(
      targets.map(async (target) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        try {
          const url = new URL(`https://graph.facebook.com/v21.0/${encodeURIComponent(target.id)}/posts`);
          url.searchParams.set('fields', 'id,message,created_time,permalink_url,full_picture,from{name}');
          url.searchParams.set('limit', '8');

          const res = await fetch(url.toString(), {
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/json',
            },
          });

          const rawText = await res.text();
          let json: {
            data?: Array<{
              id?: string;
              message?: string;
              created_time?: string;
              permalink_url?: string;
              full_picture?: string;
              from?: { name?: string };
            }>;
            error?: { message?: string; code?: number };
          };
          try {
            json = JSON.parse(rawText);
          } catch {
            throw new Error(`HTTP ${res.status}`);
          }

          if (!res.ok || json.error) {
            const msg = json.error?.message || `HTTP ${res.status}`;
            throw new Error(msg);
          }

          const items: NewsArticle[] = [];
          for (const post of json.data ?? []) {
            const message = typeof post.message === 'string' ? post.message.trim() : '';
            if (!message || message.length < 20) continue;

            const sourceUrl =
              sanitizeHttpUrl(post.permalink_url) || `https://www.facebook.com/${encodeURIComponent(target.id)}`;
            const pageTitle = post.from?.name?.trim() || target.label;
            const title = buildHeadlineFromSocialPost(message);
            if (!title) continue;

            const summary = stripHtmlToSummary(message, 260) || title;
            const imageUrl = sanitizeHttpUrl(post.full_picture);
            const publishedAt = normalizeDate(post.created_time);
            const postId = post.id || sourceUrl;

            const candidate: NewsArticle = {
              id: `fb-${crypto.createHash('sha1').update(postId).digest('hex').slice(0, 14)}`,
              title,
              summary,
              category: target.category,
              language: lang,
              sourceName: lang === 'ar' ? `فيسبوك · ${pageTitle}` : `Facebook · ${pageTitle}`,
              sourceDomain: 'facebook.com',
              sourceUrl,
              imageUrl,
              publishedAt,
              verificationStatus: 'unverified',
              verificationReason:
                lang === 'fr'
                  ? 'Publication sociale via Meta Graph API — à vérifier auprès de la rédaction d’origine.'
                  : lang === 'ar'
                    ? 'منشور اجتماعي عبر Meta Graph API — يُرجى التحقق منه لدى المصدر الصحفي الأصلي.'
                    : 'Social media dispatch via Meta Graph API — confirm against primary newsroom report.',
            };

            if (!isIsraeliNewsItem(candidate)) {
              items.push(candidate);
            }
          }

          return items;
        } finally {
          clearTimeout(timeout);
        }
      })
    );

    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        succeededPages += 1;
        fetched.push(...outcome.value);
      } else if (outcome.reason instanceof Error && !lastErrorMessage) {
        lastErrorMessage = outcome.reason.message;
      }
    }

    if (succeededPages === 0) {
      return {
        status: 'error',
        message: lastErrorMessage
          ? lang === 'fr'
            ? `Erreur Meta Graph API : ${lastErrorMessage}`
            : lang === 'ar'
              ? `خطأ Meta Graph API: ${lastErrorMessage}`
              : `Meta Graph API error: ${lastErrorMessage}`
          : lang === 'fr'
            ? 'Impossible de récupérer les publications des pages Facebook configurées.'
            : lang === 'ar'
              ? 'تعذّر جلب المنشورات من صفحات فيسبوك المحددة.'
              : 'Unable to fetch posts from configured Facebook Pages.',
        articles: [],
      };
    }

    baseArticles = fetched;
    if (fetched.length > 0) {
      facebookCache.set(cacheKey, { timestamp: Date.now(), articles: fetched });
    }
  }

  let filtered = baseArticles.filter((a) => !isIsraeliNewsItem(a));
  if (query.trim()) {
    const q = query.trim().toLowerCase();
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    filtered = filtered.filter((a) => {
      const hay = `${a.title} ${a.summary} ${a.sourceName}`.toLowerCase();
      if (hay.includes(q)) return true;
      if (tokens.length === 0) return false;
      const matches = tokens.filter((tok) => hay.includes(tok)).length;
      return matches >= Math.ceil(tokens.length / 2);
    });
  }

  return {
    status: 'ok',
    articles: filtered,
  };
}

function inferCategoryFromText(text: string): string {
  const lower = text.toLowerCase();
  if (/\b(space|nasa|esa|mars|moon|planet|comet|telescope|science|physics|biology|quantum|bepicolombo|climate|research)\b|فضاء|علم|مناخ|sciences|espace/i.test(lower)) {
    return 'science';
  }
  if (/\b(ai|software|cyber|computer|chip|robot|tech|digital|internet)\b|تكنولوجيا|تقنية|ذكي|technologie|numérique/i.test(lower)) {
    return 'technology';
  }
  if (/\b(chess|cup|olympic|football|soccer|tennis|championship|match|tournament|nba|fifa|athlete)\b|كرة|بطولة|رياضة|شطرنج|championnat|sport/i.test(lower)) {
    return 'sports';
  }
  if (/\b(election|president|prime minister|parliament|government|treaty|summit|war|ceasefire|economy|trade)\b|انتخابات|رئيس|برلمان|حكومة|élection|président|gouvernement/i.test(lower)) {
    return 'world';
  }
  if (/\b(film|movie|cinema|comic|writer|actor|music|novel|award|nobel|oscar|art|museum)\b|سينما|ممثل|أدب|جائزة|cinéma|écrivain|prix/i.test(lower)) {
    return 'entertainment';
  }
  if (/\b(health|medical|vaccine|virus|who|hospital|disease)\b|صحة|طبي|لقاح|santé|médecine/i.test(lower)) {
    return 'health';
  }
  return 'world';
}

const WIKI_NEWS_USER_AGENT = 'KnowledgeBooksBot/1.0 (https://knowledgebooks.org; news aggregator)';

export async function fetchWikipediaNews(
  lang: Language,
  query = ''
): Promise<{
  status: 'ok' | 'unavailable';
  articles: NewsArticle[];
}> {
  const cached = wikipediaNewsCache.get(lang);
  let baseArticles: NewsArticle[] | null =
    cached && Date.now() - cached.timestamp < CACHE_TTL_MS ? cached.articles : null;

  if (!baseArticles) {
    const collected: NewsArticle[] = [];
    const sourceLabel =
      lang === 'fr'
        ? 'Wikipédia · Actualités'
        : lang === 'ar'
          ? 'ويكيبيديا · في الأخبار'
          : 'Wikipedia · In the News';
    const verificationReason =
      lang === 'fr'
        ? 'Actualités encyclopédiques vérifiées par les contributeurs de Wikipédia.'
        : lang === 'ar'
          ? 'أخبار موسوعية موثقة ومحدّثة من بوابة الأحداث الجارية في ويكيبيديا.'
          : 'Curated encyclopedic news dispatch from Wikipedia Current Events & In the News.';

    // 1. Official Wikimedia Featured Feed API ("In the news") — populated for EN & FR
    if (lang !== 'ar') {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      try {
        const now = new Date();
        const y = now.getUTCFullYear();
        const m = String(now.getUTCMonth() + 1).padStart(2, '0');
        const d = String(now.getUTCDate()).padStart(2, '0');
        const featuredUrl = `https://${lang}.wikipedia.org/api/rest_v1/feed/featured/${y}/${m}/${d}`;
        const res = await fetch(featuredUrl, {
          signal: controller.signal,
          headers: { 'User-Agent': WIKI_NEWS_USER_AGENT, Accept: 'application/json' },
        });

        if (res.ok) {
          const json = (await res.json()) as {
            news?: Array<{
              story?: string;
              links?: Array<{
                title?: string;
                titles?: { normalized?: string };
                description?: string;
                extract?: string;
                timestamp?: string;
                thumbnail?: { source?: string };
                originalimage?: { source?: string };
                content_urls?: { desktop?: { page?: string } };
              }>;
            }>;
          };

          for (const entry of json.news ?? []) {
            const storyText = stripHtmlToSummary(entry.story ?? '', 260);
            if (!storyText) continue;

            const links = entry.links ?? [];
            const primaryLink =
              links.find((l) => l.thumbnail?.source || l.originalimage?.source) ?? links[0];
            const linkTitles = links.map((l) => l.titles?.normalized || l.title || '').join(' ');
            const linkExtracts = links.map((l) => l.extract || l.description || '').join(' ');

            const sourceUrl =
              sanitizeHttpUrl(primaryLink?.content_urls?.desktop?.page) ??
              (primaryLink?.title
                ? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(primaryLink.title)}`
                : `https://${lang}.wikipedia.org/wiki/Portal:Current_events`);

            const title = buildHeadlineFromSocialPost(storyText) || primaryLink?.titles?.normalized || storyText;
            const extraContext = primaryLink?.extract ? stripHtmlToSummary(primaryLink.extract, 160) : '';
            const summary =
              extraContext && !storyText.toLowerCase().includes(extraContext.slice(0, 30).toLowerCase())
                ? `${storyText} — ${extraContext}`
                : storyText;

            const imageUrl = sanitizeHttpUrl(
              primaryLink?.thumbnail?.source || primaryLink?.originalimage?.source
            );
            const publishedAt = normalizeDate(primaryLink?.timestamp);
            const category = inferCategoryFromText(`${storyText} ${linkTitles} ${linkExtracts}`);

            const candidate: NewsArticle = {
              id: `wikinews-wp-${lang}-${crypto.createHash('sha1').update(`${sourceUrl}:${storyText}`).digest('hex').slice(0, 12)}`,
              title,
              summary,
              category,
              language: lang,
              sourceName: sourceLabel,
              sourceDomain: `${lang}.wikipedia.org`,
              sourceUrl,
              imageUrl,
              publishedAt,
              verificationStatus: 'verified',
              verificationReason,
            };

            if (
              !isIsraeliNewsItem({
                ...candidate,
                description: `${linkTitles} ${linkExtracts}`,
              })
            ) {
              collected.push(candidate);
            }
          }
        }
      } catch {
        // Fallback below
      } finally {
        clearTimeout(timeout);
      }
    }

    // 2. Template / Portal In-the-News fallback (primary for Arabic, plus extra depth if needed)
    if (collected.length < 5) {
      const templatePage =
        lang === 'ar'
          ? 'قالب:في_الأخبار'
          : lang === 'fr'
            ? 'Modèle:Accueil_actualité'
            : 'Template:In_the_news';
      const tplController = new AbortController();
      const tplTimeout = setTimeout(() => tplController.abort(), 3500);
      try {
        const parseUrl = new URL(`https://${lang}.wikipedia.org/w/api.php`);
        parseUrl.searchParams.set('action', 'parse');
        parseUrl.searchParams.set('page', templatePage);
        parseUrl.searchParams.set('prop', 'text');
        parseUrl.searchParams.set('format', 'json');

        const res = await fetch(parseUrl.toString(), {
          signal: tplController.signal,
          headers: { 'User-Agent': WIKI_NEWS_USER_AGENT, Accept: 'application/json' },
        });
        if (res.ok) {
          const json = (await res.json()) as {
            parse?: { text?: { '*'?: string } };
          };
          const html = json.parse?.text?.['*'] ?? '';
          const liMatches = [...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1]);

          const parsedCandidates: Array<{
            text: string;
            wikiSlug: string | null;
            sourceUrl: string;
          }> = [];

          for (const li of liMatches) {
            const cleanText = stripHtmlToSummary(li, 260);
            if (!cleanText || cleanText.length < 40) continue;
            if (
              /^(أحداث جارية|وفيات حديثة|أرشيف|ترشيح|يفضل وضع|يجب |ملاحظة|تستطيع تغيير|archive|more current events|actualités)/i.test(
                cleanText
              ) ||
              /(الكلمات المفتاحية|الخط الغليظ|ثلاث فواصل|ترشيح خبر|تعديل قالب:)/i.test(cleanText)
            ) {
              continue;
            }
            const hrefMatch = /href="(\/wiki\/([^"#?]+)(?:#[^"]*)?)"/i.exec(li);
            const rawSlug = hrefMatch?.[2] ? decodeURIComponent(hrefMatch[2]) : null;
            const wikiSlug =
              rawSlug && !/^(File:|Image:|Special:|Portal:|Wikipedia:|بوابة:|ملف:|خاص:|Wikipédia:|Fichier:)/i.test(rawSlug)
                ? rawSlug
                : null;
            const sourceUrl = hrefMatch?.[1]
              ? `https://${lang}.wikipedia.org${hrefMatch[1]}`
              : `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(templatePage)}`;

            if (isIsraeliNewsItem({ title: cleanText, summary: cleanText, sourceUrl })) {
              continue;
            }
            parsedCandidates.push({ text: cleanText, wikiSlug, sourceUrl });
            if (parsedCandidates.length >= 6) break;
          }

          // Fetch lead summary/thumbnail for top parsed entries in parallel
          const enriched = await Promise.all(
            parsedCandidates.map(async (item, idx) => {
              let imageUrl: string | null = null;
              let extraSummary = '';
              let timestamp = new Date(Date.now() - idx * 3600_000).toISOString();

              if (item.wikiSlug) {
                const sCtrl = new AbortController();
                const sTimer = setTimeout(() => sCtrl.abort(), 2500);
                try {
                  const sumRes = await fetch(
                    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(item.wikiSlug)}`,
                    {
                      signal: sCtrl.signal,
                      headers: { 'User-Agent': WIKI_NEWS_USER_AGENT, Accept: 'application/json' },
                    }
                  );
                  if (sumRes.ok) {
                    const sumJson = (await sumRes.json()) as {
                      thumbnail?: { source?: string };
                      extract?: string;
                      timestamp?: string;
                    };
                    imageUrl = sanitizeHttpUrl(sumJson.thumbnail?.source);
                    if (sumJson.extract) {
                      extraSummary = stripHtmlToSummary(sumJson.extract, 150);
                    }
                    if (sumJson.timestamp) {
                      timestamp = normalizeDate(sumJson.timestamp);
                    }
                  }
                } catch {
                  // Keep without thumbnail
                } finally {
                  clearTimeout(sTimer);
                }
              }

              if (isIsraeliNewsItem({ title: item.text, summary: `${item.text} ${extraSummary}`, sourceUrl: item.sourceUrl })) {
                return null;
              }

              const title = buildHeadlineFromSocialPost(item.text) || item.text;
              const summary = extraSummary ? `${item.text} — ${extraSummary}` : item.text;
              const article: NewsArticle = {
                id: `wikinews-tpl-${lang}-${crypto.createHash('sha1').update(`${item.sourceUrl}:${item.text}`).digest('hex').slice(0, 12)}`,
                title,
                summary,
                category: inferCategoryFromText(`${item.text} ${extraSummary}`),
                language: lang,
                sourceName: sourceLabel,
                sourceDomain: `${lang}.wikipedia.org`,
                sourceUrl: item.sourceUrl,
                imageUrl,
                publishedAt: timestamp,
                verificationStatus: 'verified',
                verificationReason,
              };
              return article;
            })
          );

          for (const art of enriched) {
            if (art && !collected.some((c) => c.title === art.title)) {
              collected.push(art);
            }
          }
        }
      } catch {
        // Ignore fallback errors
      } finally {
        clearTimeout(tplTimeout);
      }
    }

    baseArticles = collected;
    if (collected.length > 0) {
      wikipediaNewsCache.set(lang, { timestamp: Date.now(), articles: collected });
    }
  }

  let filtered = baseArticles.filter((a) => !isIsraeliNewsItem(a));
  if (query.trim()) {
    const q = query.trim().toLowerCase();
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    filtered = filtered.filter((a) => {
      const hay = `${a.title} ${a.summary} ${a.sourceName}`.toLowerCase();
      if (hay.includes(q)) return true;
      if (tokens.length === 0) return false;
      const matches = tokens.filter((tok) => hay.includes(tok)).length;
      return matches >= Math.ceil(tokens.length / 2);
    });
  }

  return {
    status: filtered.length > 0 || baseArticles.length > 0 ? 'ok' : 'unavailable',
    articles: filtered,
  };
}

export async function getNewsArticles(params: {
  lang: Language;
  category: string;
  query: string;
}): Promise<NewsFeedResponse> {
  const { lang, category, query } = params;
  const hasFbToken = Boolean(process.env.FACEBOOK_ACCESS_TOKEN?.trim());
  const cacheKey = `${lang}:${category}:${query.toLowerCase()}:fb=${hasFbToken ? '1' : '0'}`;
  const cached = newsCache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return {
      ...cached.data,
      articles: cached.data.articles.filter((a) => !isIsraeliNewsItem(a)),
    };
  }

  let selectedFeeds = RSS_FEED_CATALOG.filter((f) => f.language === lang);
  if (category && category !== 'all') {
    const catFeeds = selectedFeeds.filter((f) => f.category === category);
    if (catFeeds.length > 0) {
      selectedFeeds = catFeeds;
    }
  }

  const [settled, fbRes, wikiNewsRes, guardianItems, gnewsItems] = await Promise.all([
    Promise.allSettled(selectedFeeds.map((feed) => fetchSingleFeed(feed))),
    fetchFacebookPageNews(lang, query),
    fetchWikipediaNews(lang, query),
    lang === 'en' && process.env.GUARDIAN_API_KEY?.trim()
      ? fetchOptionalGuardianApi(category, query)
      : Promise.resolve([] as NewsArticle[]),
    process.env.GNEWS_API_KEY?.trim()
      ? fetchOptionalGNewsApi(lang, category, query)
      : Promise.resolve([] as NewsArticle[]),
  ]);

  let liveArticles: NewsArticle[] = [];
  let sourcesSucceeded = 0;

  for (const result of settled) {
    if (result.status === 'fulfilled' && result.value.length > 0) {
      sourcesSucceeded += 1;
      liveArticles.push(...result.value);
    }
  }

  const fbForCategory =
    category && category !== 'all'
      ? fbRes.articles.filter((a) => a.category === category)
      : fbRes.articles;

  if (fbRes.status === 'ok' && fbForCategory.length > 0) {
    sourcesSucceeded += 1;
    liveArticles.push(...fbForCategory);
  }

  const matchingWiki =
    category && category !== 'all'
      ? wikiNewsRes.articles.filter((a) => a.category === category)
      : wikiNewsRes.articles;
  const remainingWiki =
    category && category !== 'all'
      ? wikiNewsRes.articles.filter((a) => a.category !== category)
      : [];
  const wikiForCategory = [...matchingWiki, ...remainingWiki];

  if (wikiNewsRes.status === 'ok' && wikiForCategory.length > 0) {
    sourcesSucceeded += 1;
    liveArticles.push(...wikiForCategory);
  }

  if (guardianItems.length > 0) {
    sourcesSucceeded += 1;
    liveArticles.push(...guardianItems);
  }

  if (gnewsItems.length > 0) {
    sourcesSucceeded += 1;
    liveArticles.push(...gnewsItems);
  }

  if (query.trim()) {
    const q = query.trim().toLowerCase();
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    liveArticles = liveArticles.filter((a) => {
      const hay = `${a.title} ${a.summary} ${a.sourceName} ${a.category}`.toLowerCase();
      if (hay.includes(q)) return true;
      if (tokens.length === 0) return false;
      const matches = tokens.filter((tok) => hay.includes(tok)).length;
      return matches >= Math.ceil(tokens.length / 2);
    });
  }

  liveArticles = liveArticles.filter((a) => !isIsraeliNewsItem(a));

  const sortedLive = deduplicateAndSort(liveArticles);
  const dedupedLive = interleaveWikipediaNews(sortedLive, category);

  const status: NewsFeedResponse['status'] =
    sourcesSucceeded === 0 && dedupedLive.length === 0
      ? 'unavailable'
      : sourcesSucceeded < selectedFeeds.length
        ? 'partial'
        : 'ok';

  const responsePayload: NewsFeedResponse = {
    articles: dedupedLive,
    status,
    fetchedAt: new Date().toISOString(),
    sourcesQueried: selectedFeeds.length + 1,
    sourcesSucceeded,
    errorMessage:
      status === 'unavailable'
        ? lang === 'fr'
          ? 'Les flux d’actualités internationaux sont temporairement inaccessibles. Veuillez réessayer.'
          : lang === 'ar'
            ? 'تعذّر الوصول إلى مصادر الأخبار الدولية حالياً. يُرجى المحاولة مجدداً.'
            : 'Live upstream news feeds are currently unreachable from this network. Please retry shortly.'
        : undefined,
    facebookStatus: {
      status: fbRes.status,
      message: fbRes.message,
      count: fbForCategory.length,
    },
    wikipediaStatus: {
      status: wikiNewsRes.status,
      count: wikiForCategory.length,
    },
  };

  if (dedupedLive.length > 0) {
    newsCache.set(cacheKey, { timestamp: Date.now(), data: responsePayload });
  }

  return responsePayload;
}

function deduplicateAndSort(items: NewsArticle[]): NewsArticle[] {
  const seen = new Set<string>();
  const unique: NewsArticle[] = [];
  for (const item of items) {
    const key = `${item.sourceUrl}::${item.title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique.sort((a, b) => {
    if (a.isBreaking && !b.isBreaking) return -1;
    if (!a.isBreaking && b.isBreaking) return 1;
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  });
}

function interleaveWikipediaNews(items: NewsArticle[], category = 'all'): NewsArticle[] {
  const allWiki = items.filter((a) => a.sourceDomain.endsWith('wikipedia.org'));
  if (allWiki.length === 0) return items;

  const wikiItems =
    category && category !== 'all'
      ? [
          ...allWiki.filter((a) => a.category === category),
          ...allWiki.filter((a) => a.category !== category),
        ]
      : allWiki;

  const nonWiki = items.filter((a) => !a.sourceDomain.endsWith('wikipedia.org'));
  if (nonWiki.length === 0) return wikiItems;

  const promotedWiki = wikiItems.slice(0, 6);
  const remainingWiki = wikiItems.slice(6);
  const result: NewsArticle[] = [];
  const targetSlots = new Set([2, 5, 8, 11, 14, 17]);
  let nonWikiIdx = 0;
  let wikiIdx = 0;

  while (nonWikiIdx < nonWiki.length || wikiIdx < promotedWiki.length) {
    if (wikiIdx < promotedWiki.length && (targetSlots.has(result.length) || nonWikiIdx >= nonWiki.length)) {
      result.push(promotedWiki[wikiIdx++]);
    } else if (nonWikiIdx < nonWiki.length) {
      result.push(nonWiki[nonWikiIdx++]);
    }
  }

  if (remainingWiki.length > 0) {
    result.push(...remainingWiki);
  }
  return result;
}

const ISRAELI_NEWS_DOMAINS = [
  '.il',
  'timesofisrael.com',
  'haaretz.com',
  'jpost.com',
  'ynetnews.com',
  'i24news.tv',
  'israelnationalnews.com',
  'israelhayom.com',
  'israel21c.org',
];

const ISRAELI_NEWS_TEXT_PATTERN =
  /\b(israel|israeli|israelis|netanyahu|eisenkot|gadi\s+eisenkot|knesset|idf|tel\s*aviv|haaretz|times\s+of\s+israel|jerusalem\s+post|ynet)\b|isra[ëeé]l|إسرائيل|الإسرائيلي|الإسرائيلية|الإسرائيليين|تل\s*أبيب|نتنياهو|أيزنكوت|الكنيست/i;

export function isIsraeliNewsItem(item: {
  title: string;
  summary?: string;
  description?: string;
  sourceName?: string;
  sourceDomain?: string;
  sourceUrl?: string;
  url?: string;
}): boolean {
  const urlStr = (item.sourceUrl || item.url || '').toLowerCase();
  const domainStr = (item.sourceDomain || '').toLowerCase();
  for (const d of ISRAELI_NEWS_DOMAINS) {
    if (d === '.il') {
      if (domainStr.endsWith('.il') || /^https?:\/\/[^/]*\.il(?:\/|$)/i.test(urlStr)) {
        return true;
      }
    } else if (domainStr.includes(d) || urlStr.includes(d)) {
      return true;
    }
  }
  const combined = `${item.title} ${item.summary ?? ''} ${item.description ?? ''} ${item.sourceName ?? ''}`;
  return ISRAELI_NEWS_TEXT_PATTERN.test(combined);
}

async function fetchYouTubeChannelFeed(cfg: YouTubeFeedConfig): Promise<VideoItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4200);
  try {
    const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(cfg.channelId)}`;
    const res = await fetch(feedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'KnowledgeBooksBot/1.0',
        Accept: 'application/atom+xml, application/xml, text/xml',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const doc = xmlParser.parse(xml) as { feed?: { entry?: unknown } };
    const rawEntries = doc.feed?.entry
      ? Array.isArray(doc.feed.entry)
        ? (doc.feed.entry as Record<string, unknown>[])
        : [doc.feed.entry as Record<string, unknown>]
      : [];

    const videos: VideoItem[] = [];
    for (const entry of rawEntries.slice(0, 6)) {
      const youtubeId = extractYouTubeId(extractText(entry['yt:videoId']));
      const title = extractText(entry.title);
      if (!youtubeId || !title) continue;
      const mediaGroup = entry['media:group'] as Record<string, unknown> | undefined;
      const rawDesc = mediaGroup?.['media:description'] ?? '';
      const description = stripHtmlToSummary(rawDesc, 200) || `${cfg.channelName} — ${title}`;
      const publishedAt = normalizeDate(entry.published ?? entry.updated);

      videos.push({
        id: `yt-${youtubeId}`,
        youtubeId,
        title,
        description,
        category: cfg.category,
        language: cfg.language,
        channelName: cfg.channelName,
        thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
        publishedAt,
        sourceUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
        isFeaturedDocumentary: cfg.isFeaturedDocumentary,
      });
    }
    return videos;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getVideos(params: {
  lang: Language;
  category: string;
  query: string;
}): Promise<VideoFeedResponse> {
  const { lang, category, query } = params;
  const cacheKey = `${lang}:${category}`;
  const cached = videoCache.get(cacheKey);

  let liveVideos: VideoItem[] = [];
  let status: VideoFeedResponse['status'] = 'ok';
  let errorMessage: string | undefined;

  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    liveVideos = cached.data.videos;
    status = cached.data.status;
    errorMessage = cached.data.errorMessage;
  } else {
    // Include channels in selected language plus English educational/science channels so Video Center always has rich breadth
    const channels = YOUTUBE_CHANNELS.filter((c) => c.language === lang || c.language === 'en');
    const settled = await Promise.allSettled(channels.map((c) => fetchYouTubeChannelFeed(c)));
    let succeeded = 0;
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value.length > 0) {
        succeeded += 1;
        liveVideos.push(...r.value);
      }
    }
    status = succeeded === 0 ? 'unavailable' : succeeded < channels.length ? 'partial' : 'ok';
    if (status === 'unavailable') {
      errorMessage =
        lang === 'fr'
          ? 'Les flux vidéo sont temporairement inaccessibles. Veuillez réessayer.'
          : lang === 'ar'
            ? 'تعذّر الوصول إلى خلاصات الفيديو حالياً. يُرجى المحاولة مجدداً.'
            : 'Video feeds are temporarily unreachable from upstream sources. Please try again shortly.';
    }
    if (liveVideos.length > 0) {
      videoCache.set(cacheKey, {
        timestamp: Date.now(),
        data: { videos: liveVideos, status, fetchedAt: new Date().toISOString(), errorMessage },
      });
    }
  }

  let combined = [...liveVideos];

  if (category && category !== 'all') {
    combined = combined.filter((v) => v.category === category);
  }
  if (query.trim()) {
    const q = query.trim().toLowerCase();
    combined = combined.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.channelName.toLowerCase().includes(q)
    );
  }

  // Prefer matching language first, then recency
  const seen = new Set<string>();
  const deduped = combined
    .filter((v) => {
      if (seen.has(v.youtubeId)) return false;
      seen.add(v.youtubeId);
      return true;
    })
    .sort((a, b) => {
      if (a.language === lang && b.language !== lang) return -1;
      if (b.language === lang && a.language !== lang) return 1;
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    });

  return {
    videos: deduped,
    status: deduped.length > 0 && status === 'unavailable' ? 'partial' : status,
    fetchedAt: new Date().toISOString(),
    errorMessage: deduped.length === 0 ? errorMessage : undefined,
  };
}
