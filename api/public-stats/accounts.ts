import fs from 'fs';
import path from 'path';
import { allowMethods, sendJson, type ApiRequest, type ApiResponse } from '../../server/http.ts';

interface RuntimeFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

const NO_STORE_HEADER = 'no-store, no-cache, must-revalidate, proxy-revalidate';

function cleanEnv(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

const SAFE_FIREBASE_ID_RE = /^[a-zA-Z0-9_()\-]{1,128}$/;

function resolveServerFirebaseTarget(): {
  projectId: string;
  databaseId: string;
  source: 'server_env' | 'vite_env' | 'local_config' | 'missing';
  diagnostics: Record<string, boolean>;
} {
  const serverProjectId = cleanEnv(process.env.FIREBASE_PROJECT_ID);
  const serverDatabaseId = cleanEnv(process.env.FIREBASE_DATABASE_ID);
  const viteProjectId = cleanEnv(process.env.VITE_FIREBASE_PROJECT_ID);
  const viteDatabaseId = cleanEnv(process.env.VITE_FIREBASE_DATABASE_ID);

  let projectId = serverProjectId || viteProjectId;
  let databaseId = serverDatabaseId || viteDatabaseId;
  let source: 'server_env' | 'vite_env' | 'local_config' | 'missing' = serverProjectId
    ? 'server_env'
    : viteProjectId
      ? 'vite_env'
      : 'missing';

  let localConfigExists = false;
  if (!projectId || !databaseId) {
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      localConfigExists = fs.existsSync(cfgPath);
      if (localConfigExists) {
        const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as RuntimeFirebaseConfig;
        if (!projectId && typeof raw.projectId === 'string' && raw.projectId.trim()) {
          projectId = raw.projectId.trim();
          source = 'local_config';
        }
        if (!databaseId && typeof raw.firestoreDatabaseId === 'string' && raw.firestoreDatabaseId.trim()) {
          databaseId = raw.firestoreDatabaseId.trim();
        }
      }
    } catch (err) {
      console.error('[api/public-stats/accounts] Failed reading firebase-applet-config.json:', err);
    }
  }

  return {
    projectId,
    databaseId: databaseId || '(default)',
    source,
    diagnostics: {
      hasFirebaseProjectId: Boolean(serverProjectId),
      hasFirebaseDatabaseId: Boolean(serverDatabaseId),
      hasViteProjectId: Boolean(viteProjectId),
      hasViteDatabaseId: Boolean(viteDatabaseId),
      hasLocalConfigFile: localConfigExists,
      usesDefaultDatabaseFallback: !databaseId,
    },
  };
}

function parseIntegerField(field: unknown): number {
  if (!field || typeof field !== 'object') return 0;
  const f = field as { integerValue?: string | number; doubleValue?: number };
  if (f.integerValue !== undefined) {
    const parsed = Number.parseInt(String(f.integerValue), 10);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
  }
  if (typeof f.doubleValue === 'number' && Number.isFinite(f.doubleValue) && f.doubleValue >= 0) {
    return Math.floor(f.doubleValue);
  }
  return 0;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (!allowMethods(req, res, ['GET'])) return;

  const { projectId, databaseId, source, diagnostics } = resolveServerFirebaseTarget();
  if (!projectId || !SAFE_FIREBASE_ID_RE.test(projectId) || !SAFE_FIREBASE_ID_RE.test(databaseId)) {
    console.error(
      '[api/public-stats/accounts] Missing or invalid Firebase target configuration.',
      JSON.stringify({ source, diagnostics })
    );
    sendJson(
      res,
      500,
      {
        ok: false,
        code: 'FIREBASE_CONFIG_MISSING',
        error: 'Server Firebase configuration is missing or incomplete.',
      },
      NO_STORE_HEADER
    );
    return;
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/public_stats/accounts`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const upstream = await fetch(endpoint, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      },
      signal: controller.signal,
    });

    if (upstream.status === 404) {
      const bodyText = await upstream.text().catch(() => '');
      if (bodyText.includes('documents/public_stats/accounts')) {
        console.info(
          '[api/public-stats/accounts] Counter document public_stats/accounts not initialized yet; returning 0.'
        );
        sendJson(
          res,
          200,
          {
            ok: true,
            totalRegisteredAccounts: 0,
            updatedAt: null,
            initialized: false,
            fetchedAt: new Date().toISOString(),
          },
          NO_STORE_HEADER
        );
        return;
      }

      console.error(
        `[api/public-stats/accounts] Firestore 404 for project=${projectId} database=${databaseId}:`,
        bodyText.slice(0, 400)
      );
      sendJson(
        res,
        500,
        {
          ok: false,
          code: 'FIREBASE_DATABASE_NOT_FOUND',
          error: 'Configured Firestore database was not found.',
        },
        NO_STORE_HEADER
      );
      return;
    }

    if (upstream.status === 403) {
      const bodyText = await upstream.text().catch(() => '');
      console.error(
        `[api/public-stats/accounts] Firestore 403 permission denied for project=${projectId} database=${databaseId}:`,
        bodyText.slice(0, 400)
      );
      sendJson(
        res,
        403,
        {
          ok: false,
          code: 'FIREBASE_PERMISSION_DENIED',
          error: 'Firebase permission denied reading public_stats/accounts.',
        },
        NO_STORE_HEADER
      );
      return;
    }

    if (!upstream.ok) {
      const bodyText = await upstream.text().catch(() => '');
      console.error(
        `[api/public-stats/accounts] Upstream Firestore HTTP ${upstream.status} for project=${projectId} database=${databaseId}:`,
        bodyText.slice(0, 400)
      );
      sendJson(
        res,
        500,
        {
          ok: false,
          code: 'UPSTREAM_SERVER_ERROR',
          upstreamStatus: upstream.status,
          error: `Upstream Firebase returned HTTP ${upstream.status}.`,
        },
        NO_STORE_HEADER
      );
      return;
    }

    const docJson = (await upstream.json()) as {
      fields?: {
        totalRegisteredAccounts?: unknown;
        updatedAt?: { timestampValue?: string };
      };
    };

    const totalRegisteredAccounts = parseIntegerField(docJson.fields?.totalRegisteredAccounts);
    const updatedAt =
      typeof docJson.fields?.updatedAt?.timestampValue === 'string'
        ? docJson.fields.updatedAt.timestampValue
        : null;

    sendJson(
      res,
      200,
      {
        ok: true,
        totalRegisteredAccounts,
        updatedAt,
        initialized: true,
        fetchedAt: new Date().toISOString(),
      },
      NO_STORE_HEADER
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      console.error(
        `[api/public-stats/accounts] Request timed out after 8000ms (project=${projectId}, database=${databaseId})`
      );
      sendJson(
        res,
        504,
        {
          ok: false,
          code: 'UPSTREAM_TIMEOUT',
          error: 'Timed out waiting for Firebase response.',
        },
        NO_STORE_HEADER
      );
      return;
    }

    console.error('[api/public-stats/accounts] Unexpected server error:', err);
    sendJson(
      res,
      500,
      {
        ok: false,
        code: 'SERVER_ERROR',
        error: 'Internal server error while fetching account count.',
      },
      NO_STORE_HEADER
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
