import {
  allowMethods,
  getSearchParams,
  parseLanguage,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';
import { getAutocompleteSuggestions } from '../server/search.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!allowMethods(req, res, ['GET'])) return;

  try {
    const params = getSearchParams(req);
    const lang = parseLanguage(params.get('lang'));
    const query = (params.get('q') ?? '').replace(/\s+/g, ' ').trim();

    const payload = await getAutocompleteSuggestions(query, lang);
    const cacheHeader =
      payload.suggestions.length > 0
        ? 'public, s-maxage=300, stale-while-revalidate=600'
        : 'no-store';

    sendJson(res, 200, payload, cacheHeader);
  } catch {
    sendJson(res, 200, { query: '', suggestions: [] });
  }
}
