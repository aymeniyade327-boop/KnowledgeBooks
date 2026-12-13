import React from 'react';
import {
  BookOpen,
  Clock,
  Code2,
  Cpu,
  Film,
  Globe,
  Globe2,
  GraduationCap,
  Image as ImageIcon,
  Microscope,
  Newspaper,
  X,
} from 'lucide-react';
import type { Language, SearchCategory } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import { SearchBar } from './SearchBar.tsx';

interface SearchHomeHeroProps {
  searchInput: string;
  onSearchInputChange: (val: string) => void;
  onRunSearch: (query: string, categoryOverride?: SearchCategory) => void;
  selectedCategory: SearchCategory;
  onSelectCategory: (cat: SearchCategory) => void;
  lang: Language;
  t: TranslationDictionary;
  history: string[];
  onRemoveHistoryItem: (item: string) => void;
  onClearHistory: () => void;
}

const SEARCH_CATS: Array<{ id: SearchCategory; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'all', icon: Globe2 },
  { id: 'web', icon: Globe },
  { id: 'books', icon: BookOpen },
  { id: 'academic', icon: GraduationCap },
  { id: 'videos', icon: Film },
  { id: 'news', icon: Newspaper },
  { id: 'programming', icon: Code2 },
  { id: 'images', icon: ImageIcon },
  { id: 'science', icon: Microscope },
  { id: 'education', icon: BookOpen },
  { id: 'technology', icon: Cpu },
];

export const SearchHomeHero: React.FC<SearchHomeHeroProps> = ({
  searchInput,
  onSearchInputChange,
  onRunSearch,
  selectedCategory,
  onSelectCategory,
  lang,
  t,
  history,
  onRemoveHistoryItem,
  onClearHistory,
}) => {
  return (
    <section className="bg-gradient-to-b from-slate-50 via-white to-white border-b border-slate-200 py-10 md:py-14">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
        <div className="space-y-3">
          <h1 className="font-editorial text-3xl sm:text-5xl font-bold text-[#0A1628] tracking-tight headline-balance">
            {t.searchEngine.heroTitle}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            {t.searchEngine.heroSubtitle}
          </p>
        </div>

        {/* Search Category Selector */}
        <div className="flex items-center justify-center flex-wrap gap-1.5">
          {SEARCH_CATS.map(({ id, icon: Icon }) => {
            const active = selectedCategory === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCategory(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0A1628] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-[#1D4ED8] hover:text-[#0A1628]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.searchEngine.categories[id]}</span>
              </button>
            );
          })}
        </div>

        {/* Central Search Input with Autocomplete & History */}
        <div className="text-start">
          <SearchBar
            value={searchInput}
            onChange={onSearchInputChange}
            onSearch={(q) => onRunSearch(q)}
            lang={lang}
            t={t}
            history={history}
            onRemoveHistoryItem={onRemoveHistoryItem}
            onClearHistory={onClearHistory}
            size="hero"
          />
        </div>

        {/* Quick Topic Examples & Recent Search History */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs">
          <span className="text-slate-500 font-medium">{t.searchEngine.quickTopicsLabel}</span>
          {t.searchEngine.quickTopics.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => {
                onSearchInputChange(topic);
                onRunSearch(topic);
              }}
              className="text-[#1D4ED8] hover:underline font-medium whitespace-nowrap"
            >
              {topic}
            </button>
          ))}
        </div>

        {history.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs">
            <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.searchEngine.recentSearches}:</span>
            </span>
            {history.slice(0, 5).map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 bg-slate-100 rounded-md px-2.5 py-1 text-slate-700 max-w-full min-w-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    onSearchInputChange(item);
                    onRunSearch(item);
                  }}
                  className="hover:text-[#1D4ED8] font-medium truncate max-w-[200px] sm:max-w-[300px]"
                >
                  {item}
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveHistoryItem(item)}
                  aria-label={t.searchEngine.clear}
                  className="text-slate-400 hover:text-red-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
