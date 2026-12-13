import type { SortOrder } from '../src/types.ts';
import {
  allowMethods,
  getSearchParams,
  parseLanguage,
  parseSearchCategory,
  parseSourceFilter,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';
import { runGlobalSearch } from '../server/search.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;

  const isPost = (req.method ?? 'GET').toUpperCase() === 'POST';
  const body = isPost ? await readJsonBody(req) : {};
  const params = getSearchParams(req);

  const rawQuery =
    isPost && typeof (body.q ?? body.query) === 'string'
      ? String(body.q ?? body.query)
      : (params.get('q') ?? '');
  // Remove ASCII control characters while preserving Arabic, French, English, and punctuation
  const sanitized = rawQuery
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!sanitized) {
    sendJson(res, 400, { error: 'Search query is required.' });
    return;
  }

  const query = sanitized.length > 4000 ? sanitized.slice(0, 4000).trim() : sanitized;

  try {
    const lang = parseLanguage(isPost ? body.lang : params.get('lang'));
    const category = parseSearchCategory(isPost ? body.category : params.get('category'));
    const rawSort = isPost ? body.sort : params.get('sort');
    const sort: SortOrder = rawSort === 'newest' ? 'newest' : 'relevance';
    const sourceFilter = parseSourceFilter(isPost ? body.source : params.get('source'));
    const rawVerified = isPost ? body.verified : params.get('verified');
    const verifiedOnly = rawVerified === true || rawVerified === 'true';
    const rawPage = isPost ? body.page : params.get('page');
    const page = Math.min(50, Math.max(1, Number.parseInt(String(rawPage ?? '1'), 10) || 1));
    const rawPageSize = isPost ? body.pageSize : params.get('pageSize');
    const parsedPageSize = Number.parseInt(String(rawPageSize ?? '10'), 10);
    const pageSize = Number.isFinite(parsedPageSize)
      ? Math.min(30, Math.max(5, parsedPageSize))
      : 10;

    const result = await runGlobalSearch({
      query,
      lang,
      category,
      sort,
      sourceFilter,
      verifiedOnly,
      page,
      pageSize,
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
