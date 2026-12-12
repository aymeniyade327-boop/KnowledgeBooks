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

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const sourceBlock = validSources
    .map(
      (s) =>
        `[${s.index}] Title: ${s.title}\nSource: ${s.sourceName}\nExcerpt: ${s.description}`
    )
    .join('\n\n');

  const prompt = `User Query: "${params.query}"
Response Language: ${LANGUAGE_NAME[params.lang]}

Retrieved Sources:
${sourceBlock}

Instructions:
1. Extract 3 to 5 concise factual statements ("sourcedFacts") that are DIRECTLY supported by the retrieved sources above. Every statement MUST list the matching source number(s) in "citationIndices".
2. Write a short 2-3 sentence "aiExplanation" synthesizing the topic clearly in ${LANGUAGE_NAME[params.lang]} for the reader.
3. NEVER invent sources, URLs, statistics, or citation numbers outside [1..${validSources.length}]. If the sources are sparse, only state what is actually present.`;

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
        setTimeout(() => reject(new Error('AI synthesis timed out')), 8500)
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

    return {
      status: 'ok',
      sourcedFacts: cleanFacts,
      aiExplanation: (parsed.aiExplanation ?? '').trim(),
      citations,
    };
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
