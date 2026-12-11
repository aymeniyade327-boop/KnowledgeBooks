import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type {
  Language,
  SearchCategory,
  SearchSourceKind,
  SortOrder,
} from './src/types.ts';
import { generateGroundedAiAnswer } from './server/ai.ts';
import {
  fetchFacebookPageNews,
  fetchWikipediaNews,
  getNewsArticles,
  getVideos,
  sanitizeHttpUrl,
} from './server/feeds.ts';
import { getAutocompleteSuggestions, runGlobalSearch } from './server/search.ts';
import { DEFAULT_CATEGORIES } from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;

function parseLanguage(val: unknown): Language {
  if (val === 'fr' || val === 'ar') return val;
  return 'en';
}

const VALID_CATEGORIES = new Set<SearchCategory>([
  'all',
  'news',
  'images',
  'videos',
  'science',
  'education',
  'technology',
  'books',
]);

function parseSearchCategory(val: unknown): SearchCategory {
  if (typeof val === 'string' && VALID_CATEGORIES.has(val as SearchCategory)) {
    return val as SearchCategory;
  }
  return 'all';
}

const VALID_SOURCES = new Set<SearchSourceKind>([
  'wikipedia',
  'google',
  'news',
  'facebook',
  'openalex',
  'openlibrary',
  'wikimedia',
  'youtube',
]);

function parseSourceFilter(val: unknown): 'all' | SearchSourceKind {
  if (typeof val === 'string' && VALID_SOURCES.has(val as SearchSourceKind)) {
    return val as SearchSourceKind;
  }
  return 'all';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/categories', (_req, res) => {
    res.json({ categories: DEFAULT_CATEGORIES });
  });

  // Live International News Feeds
  app.get('/api/news', async (req, res) => {
    try {
      const lang = parseLanguage(req.query.lang);
      const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 48) : 'all';
      const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
      const payload = await getNewsArticles({ lang, category, query });
      res.json(payload);
    } catch {
      res.status(502).json({
        articles: [],
        status: 'unavailable',
        fetchedAt: new Date().toISOString(),
        sourcesQueried: 0,
        sourcesSucceeded: 0,
        errorMessage: 'Unable to reach international news feeds right now.',
      });
    }
  });

  // Live Facebook Page News Dispatches (Meta Graph API)
  app.get('/api/news/facebook', async (req, res) => {
    try {
      const lang = parseLanguage(req.query.lang);
      const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
      const payload = await fetchFacebookPageNews(lang, query);
      res.json(payload);
    } catch {
      res.status(502).json({
        status: 'error',
        message: 'Unable to query Meta Graph API right now.',
        articles: [],
      });
    }
  });

  // Live Wikipedia Current Events & In the News Dispatches
  app.get('/api/news/wikipedia', async (req, res) => {
    try {
      const lang = parseLanguage(req.query.lang);
      const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
      const payload = await fetchWikipediaNews(lang, query);
      res.json(payload);
    } catch {
      res.status(502).json({
        status: 'unavailable',
        articles: [],
      });
    }
  });

  // Live Authorized YouTube Educational & Documentary Feeds
  app.get('/api/videos', async (req, res) => {
    try {
      const lang = parseLanguage(req.query.lang);
      const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 48) : 'all';
      const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
      const payload = await getVideos({ lang, category, query });
      res.json(payload);
    } catch {
      res.status(502).json({
        videos: [],
        status: 'unavailable',
        fetchedAt: new Date().toISOString(),
        errorMessage: 'Unable to load video channels right now.',
      });
    }
  });

  // Autocomplete Suggestions (Wikipedia REST Search)
  app.get('/api/suggest', async (req, res) => {
    try {
      const lang = parseLanguage(req.query.lang);
      const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
      const payload = await getAutocompleteSuggestions(query, lang);
      res.json(payload);
    } catch {
      res.json({ query: '', suggestions: [] });
    }
  });

  // Unified Global Search Engine + Knowledge Panel
  app.get('/api/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }
    try {
      const lang = parseLanguage(req.query.lang);
      const category = parseSearchCategory(req.query.category);
      const sort: SortOrder = req.query.sort === 'newest' ? 'newest' : 'relevance';
      const sourceFilter = parseSourceFilter(req.query.source);
      const verifiedOnly = req.query.verified === 'true';
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);

      const result = await runGlobalSearch({
        query,
        lang,
        category,
        sort,
        sourceFilter,
        verifiedOnly,
        page,
        pageSize: 10,
      });
      res.json(result);
    } catch {
      res.status(502).json({ error: 'Global search sources could not be queried right now.' });
    }
  });

  // Grounded Gemini AI Answer Synthesis (server-only, strictly cites retrieved sources)
  app.post('/api/search/ai-answer', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 160) : '';
    const lang = parseLanguage(req.body?.lang);
    const rawSources = Array.isArray(req.body?.sources) ? req.body.sources : [];

    if (!query) {
      res.status(400).json({ error: 'Query is required.' });
      return;
    }

    const sanitizedSources = rawSources
      .slice(0, 8)
      .map((s: Record<string, unknown>, idx: number) => {
        const url = sanitizeHttpUrl(s?.url);
        const title = typeof s?.title === 'string' ? s.title.slice(0, 200) : '';
        const description = typeof s?.description === 'string' ? s.description.slice(0, 320) : '';
        const sourceName = typeof s?.sourceName === 'string' ? s.sourceName.slice(0, 100) : '';
        const index = typeof s?.index === 'number' && Number.isInteger(s.index) ? s.index : idx + 1;
        if (!url || !title) return null;
        return { index, title, description, sourceName, url };
      })
      .filter(
        (
          x: { index: number; title: string; description: string; sourceName: string; url: string } | null
        ): x is { index: number; title: string; description: string; sourceName: string; url: string } => x !== null
      );

    const answer = await generateGroundedAiAnswer({
      query,
      lang,
      sources: sanitizedSources,
    });
    res.json(answer);
  });

  // Vite in dev, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distPath)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KnowledgeBooks server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
