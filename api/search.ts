import type { SortOrder } from '../src/types.ts';
import {
  allowMethods,
  getSearchParams,
  parseLanguage,
  parseSearchCategory,
  parseSourceFilter,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';
import { runGlobalSearch } from '../server/search.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!allowMethods(req, res, ['GET'])) return;

  const params = getSearchParams(req);
  const query = (params.get('q') ?? '').trim().slice(0, 160);
  if (!query) {
    sendJson(res, 400, { error: 'Search query is required.' });
    return;
  }

  try {
    const lang = parseLanguage(params.get('lang'));
    const category = parseSearchCategory(params.get('category'));
    const sort: SortOrder = params.get('sort') === 'newest' ? 'newest' : 'relevance';
    const sourceFilter = parseSourceFilter(params.get('source'));
    const verifiedOnly = params.get('verified') === 'true';
    const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1);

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

    const cacheHeader =
      result.totalResults > 0
        ? 'public, s-maxage=120, stale-while-revalidate=300'
        : 'no-store';

    sendJson(res, 200, result, cacheHeader);
  } catch {
    sendJson(res, 502, { error: 'Global search sources could not be queried right now.' });
  }
}
