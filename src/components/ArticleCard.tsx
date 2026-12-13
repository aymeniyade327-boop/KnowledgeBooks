import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { CategoryItem, Language, NewsArticle } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import { formatRelativeTime, getCategoryLabel } from '../utils/formatters.ts';
import { SmartImage } from './SmartImage.tsx';
import { VerificationBadge } from './VerificationBadge.tsx';

interface ArticleCardProps {
  article: NewsArticle;
  categories: CategoryItem[];
  lang: Language;
  t: TranslationDictionary;
  onSelect: (article: NewsArticle) => void;
  compact?: boolean;
}

export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  categories,
  lang,
  t,
  onSelect,
  compact = false,
}) => {
  const categoryLabel = getCategoryLabel(article.category, categories, lang);
  const timeLabel = formatRelativeTime(article.publishedAt, lang);

  return (
    <article className="group flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors duration-200 hover:border-blue-300">
      {!compact && (
        <button
          type="button"
          onClick={() => onSelect(article)}
          className="block w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
          aria-label={article.title}
        >
          <SmartImage
            src={article.imageUrl}
            alt={article.title}
            category={article.category}
            sourceName={article.sourceName}
            aspectClass="aspect-[16/10]"
          />
        </button>
      )}

      <div className="flex-1 flex flex-col justify-between p-5 gap-3">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-semibold text-[#0A1628]">{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[140px]">{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={article.publishedAt} className="font-mono-tabular">
              {timeLabel}
            </time>
          </div>

          <h3 className="font-editorial text-lg md:text-xl font-semibold text-[#0A1628] leading-snug headline-balance">
            <button
              type="button"
              onClick={() => onSelect(article)}
              className="text-start hover:text-[#1D4ED8] transition-colors duration-150 focus-visible:outline-none focus-visible:underline"
            >
              {article.title}
            </button>
          </h3>

          <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
            {article.summary}
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <VerificationBadge status={article.verificationStatus} t={t} />
          <a
            href={article.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#1D4ED8] min-w-0 max-w-full transition-colors"
          >
            <span className="truncate max-w-[140px] sm:max-w-[160px]">{article.sourceDomain}</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
};
