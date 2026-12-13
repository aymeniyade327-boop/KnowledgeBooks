import type { IncomingMessage, ServerResponse } from 'http';
import type { Language, SearchCategory, SearchSourceKind } from '../src/types.ts';

export type ApiRequest = IncomingMessage & {
  query?: Record<string, unknown>;
  body?: unknown;
};

export type ApiResponse = ServerResponse & {
  status?: (code: number) => ApiResponse;
  json?: (payload: unknown) => void;
};

export function getSearchParams(req: ApiRequest): URLSearchParams {
  const params = new URLSearchParams();
  if (req.query && typeof req.query === 'object') {
    for (const [key, val] of Object.entries(req.query)) {
      if (typeof val === 'string') {
        params.set(key, val);
      } else if (Array.isArray(val) && typeof val[0] === 'string') {
        params.set(key, val[0]);
      }
    }
    if (Array.from(params.keys()).length > 0) {
      return params;
    }
  }
  const rawUrl = req.url ?? '/';
  const qIdx = rawUrl.indexOf('?');
  if (qIdx >= 0) {
    return new URLSearchParams(rawUrl.slice(qIdx + 1));
  }
  return params;
}

export async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const MAX_BYTES = 512 * 1024;
    let settled = false;

    const finish = (result: Record<string, unknown>) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    req.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      totalBytes += buf.length;
      if (totalBytes > MAX_BYTES) {
        finish({});
        req.destroy();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        finish({});
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(text);
        finish(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        finish({});
      }
    });

    req.on('error', () => finish({}));
  });
}

export function sendJson(
  res: ApiResponse,
  statusCode: number,
  payload: unknown,
  cacheControl = 'no-store'
): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', cacheControl);
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

export function allowMethods(
  req: ApiRequest,
  res: ApiResponse,
  allowed: Array<'GET' | 'POST'>
): boolean {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.setHeader('Allow', [...allowed, 'OPTIONS'].join(', '));
    res.statusCode = 204;
    res.end();
    return false;
  }
  if (!allowed.includes(method as 'GET' | 'POST')) {
    res.setHeader('Allow', [...allowed, 'OPTIONS'].join(', '));
    sendJson(res, 405, { error: `Method ${method} Not Allowed` });
    return false;
  }
  return true;
}

export function parseLanguage(val: unknown): Language {
  if (val === 'fr' || val === 'ar') return val;
  return 'en';
}

const VALID_CATEGORIES = new Set<SearchCategory>([
  'all',
  'web',
  'academic',
  'books',
  'videos',
  'news',
  'programming',
  'images',
  'science',
  'education',
  'technology',
]);

export function parseSearchCategory(val: unknown): SearchCategory {
  if (typeof val === 'string' && VALID_CATEGORIES.has(val as SearchCategory)) {
    return val as SearchCategory;
  }
  return 'all';
}

const VALID_SOURCES = new Set<SearchSourceKind>([
  'brave',
  'searxng',
  'oxford',
  'google',
  'googlebooks',
  'news',
  'facebook',
  'openalex',
  'crossref',
  'openlibrary',
  'stackexchange',
  'github',
  'nominatim',
  'wikimedia',
  'youtube',
]);

export function parseSourceFilter(val: unknown): 'all' | SearchSourceKind {
  if (typeof val === 'string' && VALID_SOURCES.has(val as SearchSourceKind)) {
    return val as SearchSourceKind;
  }
  return 'all';
}
