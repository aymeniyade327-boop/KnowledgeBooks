import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import categoriesHandler from './api/categories.ts';
import newsHandler from './api/news.ts';
import facebookNewsHandler from './api/news/facebook.ts';
import newsSearchHandler from './api/news/search.ts';
import searchHandler from './api/search.ts';
import aiAnswerHandler from './api/search/ai-answer.ts';
import publicStatsAccountsHandler from './api/public-stats/accounts.ts';
import suggestHandler from './api/suggest.ts';
import videosHandler from './api/videos.ts';

const PORT = Number(process.env.PORT) || 3000;

async function startDevServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Mount the exact Vercel serverless API handlers for local preview & Vite dev
  app.all('/api/categories', (req, res) => void categoriesHandler(req, res));
  app.all('/api/news', (req, res) => void newsHandler(req, res));
  app.all('/api/news/search', (req, res) => void newsSearchHandler(req, res));
  app.all('/api/news/facebook', (req, res) => void facebookNewsHandler(req, res));
  app.all('/api/videos', (req, res) => void videosHandler(req, res));
  app.all('/api/suggest', (req, res) => void suggestHandler(req, res));
  app.all('/api/search', (req, res) => void searchHandler(req, res));
  app.all('/api/search/ai-answer', (req, res) => void aiAnswerHandler(req, res));
  app.all('/api/public-stats/accounts', (req, res) => void publicStatsAccountsHandler(req, res));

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
    console.log(`KnowledgeBooks local dev server running on http://0.0.0.0:${PORT}`);
  });
}

startDevServer();
