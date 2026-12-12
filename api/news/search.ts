import type {
  Language,
  NewsSearchLangScope,
  NewsSearchSourceFilter,
  SortOrder,
  VerificationStatus,
} from '../../src/types.ts';
import {
  allowMethods,
  getSearchParams,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/http.ts';
import { runAllNewsSearch } from '../../server/news-search.ts';

function parseLangScope(val: string | null): NewsSearchLangScope {
  if (val === 'en' || val === 'fr' || val === 'ar') return val;
  return 'all';
}

function parseUiLang(val: string | null): Language | undefined {
  if (val === 'en' || val === 'fr' || val === 'ar') return val;
  return undefined;
}

function parseNewsSource(val: string | null): NewsSearchSourceFilter {
  if (val === 'press' || val === 'google_news' || val === 'wikipedia' || val === 'facebook') {
    return val;
  }
  return 'all';
}

function parseVerification(val: string | null): 'all' | VerificationStatus {
  if (val === 'verified' || val === 'unverified') return val;
  return 'all';
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!allowMethods(req, res, ['GET'])) return;

  try {
    const params = getSearchParams(req);
    const query = (params.get('q') ?? '').trim().slice(0, 160);
    const langScope = parseLangScope(params.get('lang'));
    const uiLang = parseUiLang(params.get('uiLang'));
    const category = (params.get('category') ?? 'all').slice(0, 48);
    const sourceFilter = parseNewsSource(params.get('source'));
    const verification = parseVerification(params.get('verification'));
    const sort: SortOrder = params.get('sort') === 'newest' ? 'newest' : 'relevance';
    const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1);

    const payload = await runAllNewsSearch({
      query,
      langScope,
      uiLang,
      category,
      sourceFilter,
      verification,
      sort,
      page,
      pageSize: 12,
    });

    const cacheHeader =
      payload.status === 'ok' && payload.articles.length > 0
        ? 'public, s-maxage=120, stale-while-revalidate=300'
        : 'no-store';

    sendJson(res, 200, payload, cacheHeader);
  } catch {
    sendJson(res, 502, {
      query: '',
      category: 'all',
      langScope: 'all',
      sourceFilter: 'all',
      verification: 'all',
      sort: 'relevance',
      page: 1,
      pageSize: 12,
      totalResults: 0,
      totalPages: 1,
      articles: [],
      sourcesChecked: [],
      status: 'unavailable',
      latencyMs: 0,
    });
  }
}
