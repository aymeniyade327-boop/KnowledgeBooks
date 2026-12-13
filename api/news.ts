import { getNewsArticles } from '../server/feeds.ts';
import {
  allowMethods,
  getSearchParams,
  parseLanguage,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!allowMethods(req, res, ['GET'])) return;

  try {
    const params = getSearchParams(req);
    const lang = parseLanguage(params.get('lang'));
    const category = (params.get('category') ?? 'all').slice(0, 48);
    const query = (params.get('q') ?? '').replace(/\s+/g, ' ').trim();

    const payload = await getNewsArticles({ lang, category, query });
    const cacheHeader =
      payload.status === 'unavailable' || payload.articles.length === 0
        ? 'no-store'
        : 'public, s-maxage=300, stale-while-revalidate=600';

    sendJson(res, 200, payload, cacheHeader);
  } catch {
    sendJson(res, 502, {
      articles: [],
      status: 'unavailable',
      fetchedAt: new Date().toISOString(),
      sourcesQueried: 0,
      sourcesSucceeded: 0,
      errorMessage: 'Unable to reach international news feeds right now.',
    });
  }
}
