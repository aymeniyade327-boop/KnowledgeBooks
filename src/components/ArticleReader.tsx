import React from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ShieldCheck, AlertTriangle, Info } from 'lucide-react';
import type { CategoryItem, Language, NewsArticle } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import { formatPublishedDate, getCategoryLabel } from '../utils/formatters.ts';
import { SmartImage } from './SmartImage.tsx';
import { VerificationBadge } from './VerificationBadge.tsx';
import { ArticleCard } from './ArticleCard.tsx';

interface ArticleReaderProps {
  article: NewsArticle;
  relatedArticles: NewsArticle[];
  categories: CategoryItem[];
  lang: Language;
  t: TranslationDictionary;
  onBack: () => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export const ArticleReader: React.FC<ArticleReaderProps> = ({
  article,
  relatedArticles,
  categories,
  lang,
  t,
  onBack,
  onSelectArticle,
}) => {
  const isRtl = lang === 'ar';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const categoryLabel = getCategoryLabel(article.category, categories, lang);
  const formattedDate = formatPublishedDate(article.publishedAt, lang);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0A1628] mb-6 sm:mb-8 min-h-[44px] py-2 px-3 -mx-1 sm:-mx-3 rounded-lg hover:bg-slate-100 transition-colors"
      >
        <BackIcon className="w-4 h-4" aria-hidden="true" />
        <span>{t.reader.backToFeed}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Main Reading Column */}
        <article className="lg:col-span-8 space-y-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-500">
            <span className="font-semibold text-[#1D4ED8] uppercase tracking-wider">{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#0A1628]">{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={article.publishedAt} className="font-mono-tabular">
              {t.reader.publishedOn} {formattedDate}
            </time>
          </div>

          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-bold text-[#0A1628] leading-[1.15] headline-balance">
            {article.title}
          </h1>

          <div className="py-3 border-y border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <VerificationBadge status={article.verificationStatus} t={t} />
            <a
              href={article.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline"
            >
              <span>{article.sourceDomain}</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-200">
            <SmartImage
              src={article.imageUrl}
              alt={article.title}
              category={article.category}
              sourceName={article.sourceName}
              aspectClass="aspect-[16/9]"
            />
          </div>

          {/* Editorial Brief & Attribution */}
          <div className="max-w-[68ch] space-y-6 pt-2">
            <p className="text-lg md:text-xl text-slate-800 leading-relaxed font-normal">
              {article.summary}
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#0A1628]">
                    {t.reader.sourceLabel}: {article.sourceName}
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {t.reader.copyrightNotice}
                  </p>
                </div>
              </div>

              <div>
                <a
                  href={article.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#1E3A8A] transition-colors"
                >
                  <span>{t.reader.readOriginal}</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </article>

        {/* Margin Verification & Source Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          <div
            className={`rounded-xl border p-6 space-y-3 ${
              article.verificationStatus === 'verified'
                ? 'bg-blue-50/50 border-blue-200'
                : 'bg-amber-50/60 border-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {article.verificationStatus === 'verified' ? (
                <ShieldCheck className="w-5 h-5 text-[#1D4ED8]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-700" aria-hidden="true" />
              )}
              <h2 className="text-sm font-bold text-[#0A1628]">{t.reader.verificationPanel}</h2>
            </div>
            <p className="text-sm font-semibold text-[#0A1628]">
              {article.verificationStatus === 'verified'
                ? t.verification.verifiedLabel
                : t.verification.unverifiedLabel}
            </p>
            <p className="text-xs text-slate-700 leading-relaxed">
              {article.language === lang && article.verificationReason
                ? article.verificationReason
                : article.verificationStatus === 'verified'
                  ? t.verification.verifiedDesc
                  : t.verification.unverifiedDesc}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-6 space-y-3 bg-white">
            <h3 className="text-sm font-bold text-[#0A1628]">{t.verification.explanationTitle}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{t.verification.verifiedDesc}</p>
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-600 leading-relaxed">{t.verification.unverifiedDesc}</p>
            </div>
          </div>
        </aside>
      </div>

      {/* Related Stories */}
      {relatedArticles.length > 0 && (
        <section className="mt-14 pt-10 border-t border-slate-200 space-y-6">
          <h2 className="font-editorial text-2xl font-bold text-[#0A1628]">
            {t.reader.relatedStories}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedArticles.slice(0, 3).map((rel) => (
              <ArticleCard
                key={rel.id}
                article={rel}
                categories={categories}
                lang={lang}
                t={t}
                onSelect={onSelectArticle}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
