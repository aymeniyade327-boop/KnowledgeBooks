export interface FetchWithRetryOptions {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export interface FetchWithRetryResult {
  response: Response | null;
  status: number;
  ok: boolean;
  rateLimited: boolean;
  timedOut: boolean;
  networkError: boolean;
  retryAfterSec?: number;
  errorSnippet?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterSeconds(headerVal: string | null): number | undefined {
  if (!headerVal) return undefined;
  const trimmed = headerVal.trim();
  const num = Number(trimmed);
  if (Number.isFinite(num) && num >= 0) return num;
  const ts = Date.parse(trimmed);
  if (!Number.isNaN(ts)) {
    return Math.max(0, Math.ceil((ts - Date.now()) / 1000));
  }
  return undefined;
}

export async function fetchWithRetry(
  url: string,
  options: FetchWithRetryOptions = {}
): Promise<FetchWithRetryResult> {
  const {
    method = 'GET',
    headers = {},
    body,
    timeoutMs = 4500,
    maxRetries = 2,
    baseDelayMs = 280,
  } = options;

  let lastStatus = 0;
  let lastRateLimited = false;
  let lastTimedOut = false;
  let lastNetworkError = false;
  let lastRetryAfterSec: number | undefined;
  let lastErrorSnippet: string | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        method,
        headers,
        body,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (res.ok) {
        return {
          response: res,
          status: res.status,
          ok: true,
          rateLimited: false,
          timedOut: false,
          networkError: false,
        };
      }

      lastStatus = res.status;
      lastRateLimited = res.status === 429;
      lastTimedOut = res.status === 504 || res.status === 408;
      lastRetryAfterSec = parseRetryAfterSeconds(res.headers.get('retry-after'));

      const isRetryableStatus =
        res.status === 429 ||
        res.status === 500 ||
        res.status === 502 ||
        res.status === 503 ||
        res.status === 504;

      // Inspect body snippet on error for accurate diagnostics (e.g., OpenAlex daily_budget 429)
      let bodyText = '';
      try {
        bodyText = (await res.text()).slice(0, 800);
      } catch {
        bodyText = '';
      }
      lastErrorSnippet = bodyText;

      let fastFailRateLimit = false;
      if (res.status === 429) {
        if (lastRetryAfterSec !== undefined && lastRetryAfterSec > 4) {
          fastFailRateLimit = true;
        }
        if (bodyText.includes('daily_budget') || bodyText.includes('"retryAfter"')) {
          const match = /"retryAfter"\s*:\s*(\d+)/.exec(bodyText);
          if (match) {
            const parsedSec = Number(match[1]);
            if (Number.isFinite(parsedSec)) {
              lastRetryAfterSec = parsedSec;
              if (parsedSec > 4) fastFailRateLimit = true;
            }
          }
          if (bodyText.includes('daily_budget')) {
            fastFailRateLimit = true;
          }
        }
      }

      if (!isRetryableStatus || fastFailRateLimit || attempt >= maxRetries) {
        return {
          response: null,
          status: res.status,
          ok: false,
          rateLimited: lastRateLimited,
          timedOut: lastTimedOut,
          networkError: false,
          retryAfterSec: lastRetryAfterSec,
          errorSnippet: lastErrorSnippet,
        };
      }

      const retryWaitMs =
        lastRetryAfterSec !== undefined && lastRetryAfterSec <= 3
          ? Math.max(250, lastRetryAfterSec * 1000)
          : Math.min(2000, baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 140));

      await sleep(retryWaitMs);
    } catch (err) {
      clearTimeout(timer);
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || err.message.toLowerCase().includes('aborted'));
      lastTimedOut = isAbort;
      lastNetworkError = !isAbort;
      lastErrorSnippet = err instanceof Error ? err.message : 'Request failed';

      if (attempt >= maxRetries) {
        return {
          response: null,
          status: lastStatus,
          ok: false,
          rateLimited: false,
          timedOut: lastTimedOut,
          networkError: lastNetworkError,
          errorSnippet: lastErrorSnippet,
        };
      }

      const backoffMs = Math.min(1800, baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 120));
      await sleep(backoffMs);
    }
  }

  return {
    response: null,
    status: lastStatus,
    ok: false,
    rateLimited: lastRateLimited,
    timedOut: lastTimedOut,
    networkError: lastNetworkError,
    retryAfterSec: lastRetryAfterSec,
    errorSnippet: lastErrorSnippet,
  };
}
