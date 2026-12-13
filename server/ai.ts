import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { AiAnswerData, AiCitation, Language } from '../src/types.ts';

interface SourceInput {
  index: number;
  title: string;
  description: string;
  sourceName: string;
  url: string;
}

const LANGUAGE_NAME: Record<Language, string> = {
  en: 'English',
  fr: 'French',
  ar: 'Arabic',
};

const PRIMARY_AI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_AI_MODEL = 'gemini-4-hydrogen';

const AI_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_AI_CACHE = 250;
const aiAnswerCache = new Map<string, { timestamp: number; data: AiAnswerData }>();
const inFlightRequests = new Map<string, Promise<AiAnswerData>>();

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    sourcedFacts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fact: { type: Type.STRING },
          citationIndices: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
          },
        },
        required: ['fact', 'citationIndices'],
      },
    },
    aiExplanation: { type: Type.STRING },
  },
  required: ['sourcedFacts', 'aiExplanation'],
};

function cleanPromptText(raw: string, maxLen: number): string {
  const cleaned = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const spaceIdx = sliced.lastIndexOf(' ');
  return `${spaceIdx > Math.floor(maxLen * 0.55) ? sliced.slice(0, spaceIdx) : sliced}...`;
}

function buildSourceBlock(sources: SourceInput[]): string {
  return sources
    .map((s) => {
      const title = cleanPromptText(s.title, 120);
      const sourceName = cleanPromptText(s.sourceName || 'Source', 50);
      const excerpt = cleanPromptText(s.description || s.title, 200);
      return `[${s.index}] ${title} (${sourceName})\nExcerpt: ${excerpt}`;
    })
    .join('\n\n');
}

function getRemainingBudgetMs(deadlineMs: number): number {
  return Math.max(0, deadlineMs - Date.now());
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function classifyGeminiError(err: unknown): {
  retryable: boolean;
  isTimeout: boolean;
  isQuota: boolean;
  isAuthConfig: boolean;
  shortCode: string;
} {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  const status =
    err && typeof err === 'object' && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;

  const isTimeout =
    lower.includes('timed out') ||
    lower.includes('abort') ||
    lower.includes('timeout') ||
    status === 408 ||
    status === 504;
  const isQuota =
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('rate limit') ||
    lower.includes('quota');
  const isAuthConfig =
    status === 400 ||
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('api key not valid');
  const isTransient5xx =
    status === 500 ||
    status === 502 ||
    status === 503 ||
    lower.includes('unavailable') ||
    lower.includes('internal') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed');

  const retryable = !isAuthConfig && (isTimeout || isQuota || isTransient5xx);
  const shortCode = isTimeout
    ? 'timeout'
    : isQuota
      ? 'rate_limited'
      : isAuthConfig
        ? 'config_error'
        : 'upstream_error';

  return { retryable, isTimeout, isQuota, isAuthConfig, shortCode };
}

async function callGeminiWithTimeoutAndRetry(params: {
  ai: GoogleGenAI;
  prompt: string;
  systemInstruction: string;
  deadlineMs: number;
}): Promise<{
  sourcedFacts: Array<{ fact: string; citationIndices: number[] }>;
  aiExplanation: string;
}> {
  const attempts: Array<{
    model: string;
    thinkingLevel: ThinkingLevel;
    timeoutMs: number;
  }> = [
    { model: PRIMARY_AI_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 3600 },
    { model: PRIMARY_AI_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 3600 },
    { model: FALLBACK_AI_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 4200 },
  ];

  let lastError: unknown = new Error('AI synthesis failed.');

  for (let i = 0; i < attempts.length; i++) {
    const remaining = getRemainingBudgetMs(params.deadlineMs);
    if (remaining < 900) {
      throw new Error('AI synthesis timed out');
    }

    const attempt = attempts[i];
    const effectiveTimeout = Math.min(attempt.timeoutMs, Math.max(800, remaining - 150));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('AI synthesis timed out')), effectiveTimeout);

    try {
      const response = await params.ai.models.generateContent({
        model: attempt.model,
        contents: params.prompt,
        config: {
          abortSignal: controller.signal,
          thinkingConfig: {
            thinkingLevel: attempt.thinkingLevel,
          },
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      });

      clearTimeout(timer);
      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty AI synthesis response');
      }

      const parsed = JSON.parse(rawText) as {
        sourcedFacts?: Array<{ fact?: string; citationIndices?: number[] }>;
        aiExplanation?: string;
      };

      const facts = (parsed.sourcedFacts ?? [])
        .filter(
          (f): f is { fact: string; citationIndices: number[] } =>
            Boolean(f?.fact && typeof f.fact === 'string' && Array.isArray(f.citationIndices))
        )
        .map((f) => ({
          fact: f.fact.trim(),
          citationIndices: f.citationIndices.filter((n) => Number.isInteger(n)),
        }));

      const explanation = typeof parsed.aiExplanation === 'string' ? parsed.aiExplanation.trim() : '';
      if (facts.length === 0 && !explanation) {
        throw new Error('AI synthesis returned no grounded facts');
      }

      return { sourcedFacts: facts, aiExplanation: explanation };
    } catch (err) {
      clearTimeout(timer);
      lastError = controller.signal.aborted
        ? new Error('AI synthesis timed out')
        : err;

      const info = classifyGeminiError(lastError);
      if (!info.retryable || i === attempts.length - 1) {
        throw lastError;
      }

      const remainingAfterErr = getRemainingBudgetMs(params.deadlineMs);
      if (remainingAfterErr < 1200) {
        throw lastError;
      }

      const backoffMs = Math.min(
        700,
        220 * Math.pow(2, i) + Math.floor(Math.random() * 120),
        remainingAfterErr - 900
      );
      if (backoffMs > 50) {
        await sleep(backoffMs);
      }
    }
  }

  throw lastError;
}

async function runSingleOrBatchedSynthesis(params: {
  ai: GoogleGenAI;
  query: string;
  lang: Language;
  sources: SourceInput[];
  deadlineMs: number;
}): Promise<{
  sourcedFacts: Array<{ fact: string; citationIndices: number[] }>;
  aiExplanation: string;
}> {
  const { ai, query, lang, sources, deadlineMs } = params;
  const isLongQuestion =
    query.split(/\s+/).filter(Boolean).length >= 5 || /[?؟]$/.test(query);
  const validIndicesList = sources.map((s) => s.index).join(', ');

  const totalTextChars = sources.reduce(
    (sum, s) => sum + (s.title?.length ?? 0) + (s.description?.length ?? 0),
    0
  );
  const shouldBatch = sources.length > 5 || totalTextChars > 1900;

  if (!shouldBatch) {
    const sourceBlock = buildSourceBlock(sources);
    const prompt = `Query: "${query}"
Output Language: ${LANGUAGE_NAME[lang]}
Type: ${isLongQuestion ? 'Question' : 'Topic'}

Sources:
${sourceBlock}

Rules:
1. Extract ${isLongQuestion ? '3 to 5' : '3 to 4'} concise factual statements ("sourcedFacts") in ${LANGUAGE_NAME[lang]} directly supported by the sources above, with matching source index numbers from [${validIndicesList}] in "citationIndices".
2. Write a concise ${isLongQuestion ? '2 to 4' : '2 to 3'} sentence "aiExplanation" in ${LANGUAGE_NAME[lang]} answering the query strictly from the sources above.
3. Never invent facts, numbers, dates, or citation indices.`;

    return callGeminiWithTimeoutAndRetry({
      ai,
      prompt,
      systemInstruction:
        'You are the KnowledgeBooks research synthesizer. Only state facts supported by the numbered sources and cite their exact numbers.',
      deadlineMs,
    });
  }

  // Parallel batch synthesis for larger source sets (split cleanly into 2 balanced batches)
  const mid = Math.ceil(sources.length / 2);
  const batches = [sources.slice(0, mid), sources.slice(mid)].filter((b) => b.length > 0);
  const batchResults = await Promise.allSettled(
    batches.map((batch) => {
      const batchIndices = batch.map((s) => s.index).join(', ');
      const batchBlock = buildSourceBlock(batch);
      const batchPrompt = `Query: "${query}"
Output Language: ${LANGUAGE_NAME[lang]}

Sources:
${batchBlock}

Rules:
1. Extract 2 to 3 concise factual statements ("sourcedFacts") in ${LANGUAGE_NAME[lang]} directly supported by these sources, using ONLY citation indices from [${batchIndices}].
2. Write a concise 1 to 2 sentence "aiExplanation" in ${LANGUAGE_NAME[lang]} summarizing what these sources state about the query.
3. Never invent facts or external citations.`;

      return callGeminiWithTimeoutAndRetry({
        ai,
        prompt: batchPrompt,
        systemInstruction:
          'You are the KnowledgeBooks research synthesizer. Extract only facts directly supported by the numbered sources provided.',
        deadlineMs: Math.min(deadlineMs, Date.now() + 5200),
      });
    })
  );

  const mergedFacts: Array<{ fact: string; citationIndices: number[] }> = [];
  const partialExplanations: string[] = [];
  let firstError: unknown = null;

  for (const res of batchResults) {
    if (res.status === 'fulfilled') {
      mergedFacts.push(...res.value.sourcedFacts);
      if (res.value.aiExplanation) {
        partialExplanations.push(res.value.aiExplanation);
      }
    } else if (!firstError) {
      firstError = res.reason;
    }
  }

  if (mergedFacts.length === 0 && partialExplanations.length === 0) {
    throw firstError ?? new Error('AI synthesis timed out');
  }

  const dedupedFacts: Array<{ fact: string; citationIndices: number[] }> = [];
  const seenFactKeys = new Set<string>();
  for (const item of mergedFacts) {
    const key = item.fact.toLowerCase().replace(/\s+/g, ' ').slice(0, 80);
    if (seenFactKeys.has(key)) continue;
    seenFactKeys.add(key);
    dedupedFacts.push(item);
    if (dedupedFacts.length >= 6) break;
  }

  let finalExplanation = partialExplanations.join(' ');
  // If both batches succeeded and we have plenty of remaining time budget, do a quick cohesive merge
  if (partialExplanations.length > 1 && getRemainingBudgetMs(deadlineMs) > 2500) {
    try {
      const mergePrompt = `Query: "${query}"
Language: ${LANGUAGE_NAME[lang]}

Verified Partial Summaries:
${partialExplanations.map((p, i) => `Part ${i + 1}: ${p}`).join('\n')}

Write one cohesive ${isLongQuestion ? '3-sentence' : '2-3 sentence'} "aiExplanation" in ${LANGUAGE_NAME[lang]} combining only the information above without adding new claims. Return an empty "sourcedFacts" array.`;

      const merged = await callGeminiWithTimeoutAndRetry({
        ai,
        prompt: mergePrompt,
        systemInstruction:
          'Combine the verified summaries into one fluent paragraph in the requested language without adding any external information.',
        deadlineMs: Math.min(deadlineMs, Date.now() + 2500),
      });
      if (merged.aiExplanation) {
        finalExplanation = merged.aiExplanation;
      }
    } catch {
      // Keep the already-verified joined partial explanations safely
    }
  }

  return {
    sourcedFacts: dedupedFacts,
    aiExplanation: finalExplanation,
  };
}

function buildLocalizedErrorMessage(lang: Language, err: unknown): string {
  const info = classifyGeminiError(err);
  if (info.isTimeout) {
    return lang === 'fr'
      ? 'La synthèse IA a pris plus de temps que prévu (délai dépassé). Les résultats de recherche restent disponibles ci-dessous.'
      : lang === 'ar'
        ? 'استغرق ملخص الذكاء الاصطناعي وقتاً أطول من المعتاد (انتهت مهلة الطلب). النتائج الأصلية معروضة بشكل طبيعي أدناه.'
        : 'AI synthesis timed out while waiting for the model. Your search results remain available below.';
  }
  if (info.isQuota) {
    return lang === 'fr'
      ? 'Le quota temporaire du modèle IA a été atteint. Réessayez dans quelques instants.'
      : lang === 'ar'
        ? 'تم بلوغ الحد المؤقت لطلبات الذكاء الاصطناعي حالياً. يُرجى المحاولة مجدداً بعد قليل.'
        : 'AI synthesis rate limit was reached temporarily. Please retry in a moment.';
  }
  if (info.isAuthConfig) {
    return lang === 'fr'
      ? 'La configuration de GEMINI_API_KEY sur le serveur doit être vérifiée.'
      : lang === 'ar'
        ? 'يرجى التحقق من صلاحية مفتاح GEMINI_API_KEY في إعدادات الخادم.'
        : 'AI synthesis configuration on the server could not be authorized (check GEMINI_API_KEY).';
  }
  return lang === 'fr'
    ? 'Impossible de générer la synthèse IA pour le moment. Vous pouvez réessayer.'
    : lang === 'ar'
      ? 'تعذّر إنشاء ملخص الذكاء الاصطناعي حالياً. يمكنك الضغط على إعادة المحاولة.'
      : 'Unable to generate AI synthesis right now. You can retry the summary below.';
}

export async function generateGroundedAiAnswer(params: {
  query: string;
  lang: Language;
  sources: SourceInput[];
  bypassCache?: boolean;
}): Promise<AiAnswerData> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      status: 'unavailable',
      errorMessage:
        params.lang === 'fr'
          ? 'La synthèse IA est indisponible car GEMINI_API_KEY n’est pas configurée dans les secrets du serveur.'
          : params.lang === 'ar'
            ? 'ملخص الذكاء الاصطناعي غير متاح لأن مفتاح GEMINI_API_KEY غير مفعّل في إعدادات الخادم.'
            : 'AI synthesis is unavailable because GEMINI_API_KEY is not configured in environment secrets.',
      sourcedFacts: [],
      aiExplanation: '',
      citations: [],
    };
  }

  const validSources = params.sources
    .filter((s) => s.title && s.url && Number.isInteger(s.index))
    .slice(0, 8);

  if (validSources.length === 0) {
    return {
      status: 'unavailable',
      errorMessage:
        params.lang === 'fr'
          ? 'Aucune source récupérée n’était disponible pour générer une synthèse.'
          : params.lang === 'ar'
            ? 'لم تتوفر مصادر مسترجعة لصياغة الملخص.'
            : 'No retrieved sources were available to synthesize an answer.',
      sourcedFacts: [],
      aiExplanation: '',
      citations: [],
    };
  }

  const cleanQuery = params.query.replace(/\s+/g, ' ').trim().slice(0, 500);
  const sourceSigHash = crypto
    .createHash('sha1')
    .update(
      validSources
        .map((s) => `${s.index}:${s.url}`)
        .join('|')
    )
    .digest('hex')
    .slice(0, 16);
  const cacheKey = `${params.lang}::${cleanQuery.toLowerCase()}::${sourceSigHash}`;

  if (!params.bypassCache) {
    const cached = aiAnswerCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < AI_CACHE_TTL_MS) {
      return cached.data;
    }
  }

  const existingInFlight = inFlightRequests.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const taskPromise = (async (): Promise<AiAnswerData> => {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // Safe 8.5s total server deadline so Vercel serverless functions never hit a 10s hard timeout
    const deadlineMs = Date.now() + 8500;

    try {
      const synthesized = await runSingleOrBatchedSynthesis({
        ai,
        query: cleanQuery,
        lang: params.lang,
        sources: validSources,
        deadlineMs,
      });

      const sourceByIndex = new Map<number, SourceInput>();
      for (const s of validSources) {
        sourceByIndex.set(s.index, s);
      }

      const usedIndices = new Set<number>();
      const cleanFacts: Array<{ fact: string; citationIndices: number[] }> = [];

      for (const item of synthesized.sourcedFacts) {
        if (!item.fact || typeof item.fact !== 'string') continue;
        const validIds = item.citationIndices.filter((idx) => sourceByIndex.has(idx));
        if (validIds.length === 0) continue;
        for (const id of validIds) usedIndices.add(id);
        cleanFacts.push({
          fact: item.fact.trim(),
          citationIndices: Array.from(new Set(validIds)),
        });
      }

      const citations: AiCitation[] = Array.from(usedIndices)
        .sort((a, b) => a - b)
        .map((idx) => {
          const src = sourceByIndex.get(idx)!;
          return {
            index: src.index,
            title: src.title,
            sourceName: src.sourceName,
            url: src.url,
          };
        });

      const result: AiAnswerData = {
        status: 'ok',
        sourcedFacts: cleanFacts,
        aiExplanation: synthesized.aiExplanation.trim(),
        citations,
      };

      if (cleanFacts.length > 0 || result.aiExplanation.length > 0) {
        if (aiAnswerCache.has(cacheKey)) {
          aiAnswerCache.delete(cacheKey);
        } else if (aiAnswerCache.size >= MAX_AI_CACHE) {
          const oldestKey = aiAnswerCache.keys().next().value;
          if (oldestKey !== undefined) aiAnswerCache.delete(oldestKey);
        }
        aiAnswerCache.set(cacheKey, { timestamp: Date.now(), data: result });
      }

      return result;
    } catch (err) {
      return {
        status: 'error',
        errorMessage: buildLocalizedErrorMessage(params.lang, err),
        sourcedFacts: [],
        aiExplanation: '',
        citations: [],
      };
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, taskPromise);
  return taskPromise;
}
