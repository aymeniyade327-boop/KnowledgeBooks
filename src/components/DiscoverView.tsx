import React from 'react';
import { ArrowRight, ArrowLeft, ShieldCheck, Globe2, Microscope, Film } from 'lucide-react';
import type { CategoryItem, Language } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';

interface DiscoverViewProps {
  categories: CategoryItem[];
  lang: Language;
  t: TranslationDictionary;
  onSelectCategory: (slug: string) => void;
  onOpenVideos: () => void;
}

const TRUSTED_SOURCES: Array<{
  name: Record<Language, string>;
  domain: string;
  focus: Record<Language, string>;
}> = [
  {
    name: {
      en: 'BBC News / World / Science',
      fr: 'BBC News / Monde / Sciences',
      ar: 'بي بي سي (العالم والعلوم والاقتصاد)',
    },
    domain: 'bbc.com',
    focus: {
      en: 'World, Science, Tech, Business, Education',
      fr: 'Monde, Sciences, Technologie, Économie, Éducation',
      ar: 'العالم، العلوم، التكنولوجيا، الاقتصاد، التعليم',
    },
  },
  {
    name: {
      en: 'NASA Breaking News',
      fr: 'NASA Actualités',
      ar: 'وكالة ناسا للأخبار العاجلة',
    },
    domain: 'nasa.gov',
    focus: {
      en: 'Space Exploration & Astrophysics',
      fr: 'Exploration spatiale et astrophysique',
      ar: 'استكشاف الفضاء والفيزياء الفلكية',
    },
  },
  {
    name: {
      en: 'World Health Organization',
      fr: 'Organisation mondiale de la santé',
      ar: 'منظمة الصحة العالمية',
    },
    domain: 'who.int',
    focus: {
      en: 'Global Public Health',
      fr: 'Santé publique mondiale',
      ar: 'الصحة العامة العالمية',
    },
  },
  {
    name: {
      en: 'France 24 (EN / FR / AR)',
      fr: 'France 24 (FR / EN / AR)',
      ar: 'فرانس 24 (عربي · فرنسي · إنجليزي)',
    },
    domain: 'france24.com',
    focus: {
      en: 'International Affairs & Culture',
      fr: 'Affaires internationales et culture',
      ar: 'الشؤون الدولية والثقافة',
    },
  },
  {
    name: {
      en: 'Al Jazeera (EN / AR)',
      fr: 'Al Jazeera (EN / AR)',
      ar: 'شبكة الجزيرة الإعلامية',
    },
    domain: 'aljazeera.com',
    focus: {
      en: 'Global & Middle East Coverage',
      fr: 'Couverture mondiale et Moyen-Orient',
      ar: 'التغطية العالمية والشرق الأوسط',
    },
  },
  {
    name: {
      en: 'Le Monde & Futura-Sciences',
      fr: 'Le Monde & Futura-Sciences',
      ar: 'لوموند وفوتورا ساينسز',
    },
    domain: 'lemonde.fr',
    focus: {
      en: 'Francophone Science, Tech & Economy',
      fr: 'Sciences, technologie et économie francophones',
      ar: 'العلوم والتكنولوجيا والاقتصاد بالفرنسية',
    },
  },
  {
    name: {
      en: 'University of Oxford (ORA)',
      fr: 'Université d’Oxford (ORA)',
      ar: 'جامعة أكسفورد (أرشيف الأبحاث ORA)',
    },
    domain: 'ora.ox.ac.uk',
    focus: {
      en: 'Peer-Reviewed Research, Books & Doctoral Theses',
      fr: 'Recherches évaluées par les pairs, livres et thèses',
      ar: 'الأبحاث المحكّمة والكتب والأطروحات الجامعية',
    },
  },
  {
    name: {
      en: 'The Conversation',
      fr: 'The Conversation',
      ar: 'ذا كونفرسيشن الأكاديمية',
    },
    domain: 'theconversation.com',
    focus: {
      en: 'Academic Research & Education',
      fr: 'Recherche universitaire et éducation',
      ar: 'الأبحاث الأكاديمية والتعليم',
    },
  },
  {
    name: {
      en: 'Ars Technica & ScienceDaily',
      fr: 'Ars Technica & ScienceDaily',
      ar: 'آرس تكنيكا وساينس ديلي',
    },
    domain: 'arstechnica.com',
    focus: {
      en: 'Engineering & Peer-Reviewed Studies',
      fr: 'Ingénierie et études scientifiques évaluées par les pairs',
      ar: 'الهندسة والدراسات العلمية المحكّمة',
    },
  },
  {
    name: {
      en: 'National Geographic Abu Dhabi',
      fr: 'National Geographic Abu Dhabi',
      ar: 'ناشونال جيوغرافيك أبوظبي',
    },
    domain: 'natgeotv.com/ae',
    focus: {
      en: 'Nature, Science, Wildlife & Arabic Documentaries',
      fr: 'Nature, sciences, faune et documentaires arabes',
      ar: 'الطبيعة، العلوم، الحياة البرية والأفلام الوثائقية',
    },
  },
];

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  categories,
  lang,
  t,
  onSelectCategory,
  onOpenVideos,
}) => {
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      {/* Editorial Header Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-slate-200 pb-12">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
            {t.discover.pillarsTitle}
          </p>
          <h1 className="font-editorial text-4xl md:text-5xl font-bold text-[#0A1628] leading-[1.12] headline-balance">
            {t.discover.title}
          </h1>
          <p className="text-base md:text-lg text-slate-600 leading-relaxed max-w-xl">
            {t.discover.subtitle}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onSelectCategory('science')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors"
            >
              <span>{t.nav.science}</span>
              <ArrowIcon className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenVideos}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 text-[#0A1628] text-sm font-semibold hover:border-[#0A1628] transition-colors"
            >
              <span>{t.sections.viewAllVideos}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
          <img
            src="/src/assets/images/editorial_world_atlas_1796983918936.jpg"
            alt={t.discover.title}
            className="w-full h-full object-cover min-h-[200px] sm:min-h-[260px]"
          />
        </div>
      </section>

      {/* Three Knowledge Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col">
          <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
            <img
              src="/src/assets/images/editorial_world_atlas_1796983918936.jpg"
              alt={t.discover.pillarWorldTitle}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                <Globe2 className="w-4 h-4" aria-hidden="true" />
                <span>{t.nav.world}</span>
              </div>
              <h2 className="font-editorial text-xl font-bold text-[#0A1628]">
                {t.discover.pillarWorldTitle}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{t.discover.pillarWorldDesc}</p>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory('world')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline pt-2"
            >
              <span>{t.discover.browseTopic}</span>
              <ArrowIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col">
          <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
            <img
              src="/src/assets/images/science_observatory_study_1796983920851.jpg"
              alt={t.discover.pillarScienceTitle}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                <Microscope className="w-4 h-4" aria-hidden="true" />
                <span>{t.nav.science}</span>
              </div>
              <h2 className="font-editorial text-xl font-bold text-[#0A1628]">
                {t.discover.pillarScienceTitle}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{t.discover.pillarScienceDesc}</p>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory('science')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline pt-2"
            >
              <span>{t.discover.browseTopic}</span>
              <ArrowIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col">
          <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
            <img
              src="/src/assets/images/documentary_archive_cinema_1796983921010.jpg"
              alt={t.discover.pillarDocsTitle}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                <Film className="w-4 h-4" aria-hidden="true" />
                <span>{t.nav.videos}</span>
              </div>
              <h2 className="font-editorial text-xl font-bold text-[#0A1628]">
                {t.discover.pillarDocsTitle}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{t.discover.pillarDocsDesc}</p>
            </div>
            <button
              type="button"
              onClick={onOpenVideos}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline pt-2"
            >
              <span>{t.sections.viewAllVideos}</span>
              <ArrowIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* All Sections Quick Index */}
      <section className="space-y-5">
        <h2 className="font-editorial text-2xl font-bold text-[#0A1628]">
          {t.nav.sections}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              className="group p-4 text-start rounded-xl border border-slate-200 bg-white hover:border-[#1D4ED8] hover:bg-slate-50 transition-colors flex items-center justify-between gap-2 min-w-0"
            >
              <span className="font-semibold text-sm text-[#0A1628] group-hover:text-[#1D4ED8] truncate">
                {cat.labels[lang] || cat.labels.en}
              </span>
              <ArrowIcon className="w-4 h-4 text-slate-400 group-hover:text-[#1D4ED8] shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      {/* Trusted Source Directory */}
      <section className="bg-[#0A1628] text-white rounded-2xl p-5 sm:p-8 md:p-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-300">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{t.verification.explanationTitle}</span>
            </div>
            <h2 className="font-editorial text-2xl md:text-3xl font-bold">
              {t.discover.sourceDirectoryTitle}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {t.discover.sourceDirectoryDesc}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TRUSTED_SOURCES.map((src) => (
            <div key={src.domain} className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
              <p className="font-semibold text-sm text-white">{src.name[lang] || src.name.en}</p>
              <p className="font-mono-tabular text-xs text-blue-300">{src.domain}</p>
              <p className="text-xs text-slate-300 leading-relaxed">{src.focus[lang] || src.focus.en}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
