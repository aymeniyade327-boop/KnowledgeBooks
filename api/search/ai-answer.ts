import { generateGroundedAiAnswer } from '../../server/ai.ts';
import { sanitizeHttpUrl } from '../../server/feeds.ts';
import {
  allowMethods,
  parseLanguage,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (!allowMethods(req, res, ['POST'])) return;

  try {
    const body = await readJsonBody(req);
    const query =
      typeof body.query === 'string'
        ? body.query.replace(/\s+/g, ' ').trim().slice(0, 500)
        : '';
    const lang = parseLanguage(body.lang);
    const rawSources = Array.isArray(body.sources) ? body.sources : [];
    const bypassCache = body.bypassCache === true;

    if (!query) {
      sendJson(res, 400, { error: 'Query is required.' });
      return;
    }

    const sanitizedSources = rawSources
      .slice(0, 8)
      .map((s: Record<string, unknown>, idx: number) => {
        const url = sanitizeHttpUrl(s?.url);
        const title = typeof s?.title === 'string' ? s.title.slice(0, 140) : '';
        const description = typeof s?.description === 'string' ? s.description.slice(0, 220) : '';
        const sourceName = typeof s?.sourceName === 'string' ? s.sourceName.slice(0, 60) : '';
        const index = typeof s?.index === 'number' && Number.isInteger(s.index) ? s.index : idx + 1;
        if (!url || !title) return null;
        return { index, title, description, sourceName, url };
      })
      .filter(
        (
          x: { index: number; title: string; description: string; sourceName: string; url: string } | null
        ): x is { index: number; title: string; description: string; sourceName: string; url: string } => x !== null
      );

    const answer = await generateGroundedAiAnswer({
      query,
      lang,
      sources: sanitizedSources,
      bypassCache,
    });

    sendJson(res, 200, answer, 'no-store');
  } catch {
    sendJson(res, 502, {
      status: 'error',
      errorMessage: 'Unable to process AI synthesis request right now.',
      sourcedFacts: [],
      aiExplanation: '',
      citations: [],
    });
  }
}
