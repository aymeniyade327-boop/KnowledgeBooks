import { allowMethods, sendJson, type ApiRequest, type ApiResponse } from '../server/http.ts';
import { DEFAULT_CATEGORIES } from '../server/store.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!allowMethods(req, res, ['GET'])) return;
  sendJson(
    res,
    200,
    { categories: DEFAULT_CATEGORIES },
    'public, s-maxage=3600, stale-while-revalidate=86400'
  );
}
