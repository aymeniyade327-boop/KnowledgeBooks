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

const AI_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_AI_CACHE = 100;
const aiAnswerCache = new Map<string, { timestamp: number; data: AiAnswerData }>();

export async function generateGroundedAiAnswer(params: {
  query: string;
  lang: Language;
  sources: SourceInput[];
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
    .slice(0, 10);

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

  const cleanQuery = params.query.trim();
  const sourceSig = validSources
    .slice(0, 5)
    .map((s) => s.url)
    .join('|');
  const cacheKey = `${params.lang}::${cleanQuery.toLowerCase()}::${sourceSig}`;
  const cached = aiAnswerCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < AI_CACHE_TTL_MS) {
    return cached.data;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const isLongQuestion =
    cleanQuery.split(/\s+/).filter(Boolean).length >= 5 || /[?؟]$/.test(cleanQuery);

  const sourceBlock = validSources
    .map(
      (s) =>
        `[${s.index}] Title: ${s.title}\nSource: ${s.sourceName}\nURL: ${s.url}\nExcerpt: ${s.description}`
    )
    .join('\n\n');

  const prompt = `User Query: "${cleanQuery}"
Response Language: ${LANGUAGE_NAME[params.lang]}
Query Type: ${isLongQuestion ? 'Long / Multi-part Natural Language Question' : 'General Topic Search'}

Retrieved Sources:
${sourceBlock}

Instructions:
1. Extract ${isLongQuestion ? '4 to 6' : '3 to 5'} concise factual statements ("sourcedFacts") that are DIRECTLY supported by the retrieved sources above. Every statement MUST list the matching source number(s) in "citationIndices".
2. Write a clear ${isLongQuestion ? '3-5 sentence' : '2-3 sentence'} "aiExplanation" in ${LANGUAGE_NAME[params.lang]} that directly answers the user's question/topic using ONLY facts present in the retrieved sources.
3. NEVER invent sources, URLs, dates, statistics, or citation numbers outside [1..${validSources.length}]. If the retrieved sources only partially cover the question, state only what is supported by them.`;

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: {
            thinkingLevel: isLongQuestion ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
          },
          systemInstruction:
            'You are the KnowledgeBooks research synthesizer. You strictly cite only the numbered retrieved sources provided to you and never fabricate facts or citations.',
          responseMimeType: 'application/json',
          responseSchema: {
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
          },
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('AI synthesis timed out')), 9500)
      ),
    ]);

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as {
      sourcedFacts?: Array<{ fact?: string; citationIndices?: number[] }>;
      aiExplanation?: string;
    };

    const sourceByIndex = new Map<number, SourceInput>();
    for (const s of validSources) {
      sourceByIndex.set(s.index, s);
    }

    const usedIndices = new Set<number>();
    const cleanFacts: Array<{ fact: string; citationIndices: number[] }> = [];

    for (const item of parsed.sourcedFacts ?? []) {
      if (!item.fact || typeof item.fact !== 'string') continue;
      const validIds = (item.citationIndices ?? []).filter((idx) => sourceByIndex.has(idx));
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
      aiExplanation: (parsed.aiExplanation ?? '').trim(),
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
    const msg = err instanceof Error ? err.message : 'AI synthesis failed.';
    return {
      status: 'error',
      errorMessage:
        params.lang === 'fr'
          ? `Impossible de générer la synthèse IA pour le moment (${msg}).`
          : params.lang === 'ar'
            ? `تعذّر إنشاء ملخص الذكاء الاصطناعي حالياً (${msg}).`
            : `Unable to generate AI synthesis right now (${msg}).`,
      sourcedFacts: [],
      aiExplanation: '',
      citations: [],
    };
  }
}
