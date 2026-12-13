import { fetchFacebookPageNews } from '../../server/feeds.ts';
import {
  allowMethods,
  getSearchParams,
  parseLanguage,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!allowMethods(req, res, ['GET'])) return;

  try {
    const params = getSearchParams(req);
    const lang = parseLanguage(params.get('lang'));
    const query = (params.get('q') ?? '').replace(/\s+/g, ' ').trim();

    const payload = await fetchFacebookPageNews(lang, query);
    const cacheHeader =
      payload.status === 'ok' && payload.articles.length > 0
        ? 'public, s-maxage=180, stale-while-revalidate=300'
        : 'no-store';

    sendJson(res, 200, payload, cacheHeader);
  } catch {
    sendJson(res, 502, {
      status: 'error',
      message: 'Unable to query Meta Graph API right now.',
      articles: [],
    });
  }
}
