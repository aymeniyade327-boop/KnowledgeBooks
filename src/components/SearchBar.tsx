import React, { useEffect, useRef, useState } from 'react';
import { Clock, Globe2, Search, X } from 'lucide-react';
import type { Language, SuggestResponse } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';

interface SearchBarProps {
  value: string;
  onChange: (val: string) => void;
  onSearch: (query: string) => void;
  lang: Language;
  t: TranslationDictionary;
  history: string[];
  onRemoveHistoryItem: (item: string) => void;
  onClearHistory: () => void;
  size?: 'hero' | 'compact';
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  onSearch,
  lang,
  t,
  history,
  onRemoveHistoryItem,
  onClearHistory,
  size = 'hero',
}) => {
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestResponse['suggestions']>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [value, size]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/suggest?q=${encodeURIComponent(trimmed)}&lang=${lang}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as SuggestResponse;
        setSuggestions(data.suggestions ?? []);
        setActiveIndex(-1);
      } catch {
        // Ignore abort errors
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, lang]);

  const matchingHistory = history
    .filter((h) => !value.trim() || h.toLowerCase().includes(value.trim().toLowerCase()))
    .slice(0, 4);

  const dropdownItems: Array<{ kind: 'history' | 'suggestion'; text: string; subtitle?: string }> = [
    ...matchingHistory.map((h) => ({ kind: 'history' as const, text: h })),
    ...suggestions
      .filter((s) => !matchingHistory.some((h) => h.toLowerCase() === s.title.toLowerCase()))
      .slice(0, 6)
      .map((s) => ({
        kind: 'suggestion' as const,
        text: s.title,
        subtitle: s.description,
      })),
  ];

  const showDropdown = focused && dropdownItems.length > 0;

  function triggerSearch(q: string) {
    const clean = q.trim();
    if (!clean) return;
    setFocused(false);
    onChange(clean);
    onSearch(clean);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (showDropdown) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % dropdownItems.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? dropdownItems.length - 1 : prev - 1));
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey && activeIndex >= 0 && dropdownItems[activeIndex]) {
        e.preventDefault();
        triggerSearch(dropdownItems[activeIndex].text);
        return;
      }
      if (e.key === 'Escape') {
        setFocused(false);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerSearch(value);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    triggerSearch(value);
  }

  const isHero = size === 'hero';

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleSubmit}
        className={`flex items-center min-w-0 bg-white border transition-colors ${
          focused
            ? 'border-[#1D4ED8] ring-4 ring-blue-100/70'
            : 'border-slate-300 hover:border-slate-400'
        } ${isHero ? 'rounded-2xl p-1.5 sm:p-2 shadow-sm' : 'rounded-xl p-1 sm:p-1.5'}`}
      >
        <Search
          className={`text-slate-400 shrink-0 ms-2 sm:ms-3 ${isHero ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-4 h-4'}`}
          aria-hidden="true"
        />
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setFocused(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t.searchEngine.placeholder}
          aria-label={t.searchEngine.searchBtn}
          autoComplete="off"
          className={`flex-1 min-w-0 bg-transparent px-2 sm:px-3 text-[#0A1628] placeholder:text-slate-400 focus:outline-none resize-none overflow-y-auto max-h-36 leading-snug ${
            isHero ? 'py-2 sm:py-2.5 text-sm sm:text-base md:text-lg' : 'py-1.5 text-sm'
          }`}
        />

        {value.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setSuggestions([]);
            }}
            aria-label={t.searchEngine.clear}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-[#0A1628] rounded-lg shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="submit"
          className={`bg-[#0A1628] hover:bg-[#1D4ED8] text-white font-semibold whitespace-nowrap shrink-0 transition-colors ${
            isHero
              ? 'px-3.5 sm:px-6 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm'
              : 'px-3 sm:px-4 py-2 rounded-lg text-xs'
          }`}
        >
          {t.searchEngine.searchBtn}
        </button>
      </form>

      {/* Autocomplete & Search History Dropdown */}
      {showDropdown && (
        <div
          className="absolute top-full mt-2 start-0 end-0 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 max-h-[60dvh] overflow-y-auto divide-y divide-slate-100"
          role="listbox"
        >
          {matchingHistory.length > 0 && (
            <div className="px-4 py-2 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold">{t.searchEngine.recentSearches}</span>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onClearHistory();
                }}
                className="text-[#1D4ED8] hover:underline font-medium"
              >
                {t.searchEngine.clearHistory}
              </button>
            </div>
          )}

          {dropdownItems.map((item, idx) => (
            <div
              key={`${item.kind}-${item.text}-${idx}`}
              className={`flex items-center justify-between px-4 py-2.5 cursor-pointer transition-colors ${
                idx === activeIndex ? 'bg-blue-50' : 'hover:bg-slate-50'
              }`}
            >
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  triggerSearch(item.text);
                }}
                className="flex-1 flex items-center gap-3 text-start min-w-0"
              >
                {item.kind === 'history' ? (
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                ) : (
                  <Globe2 className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0A1628] truncate">{item.text}</p>
                  {item.subtitle && (
                    <p className="text-xs text-slate-500 truncate">{item.subtitle}</p>
                  )}
                </div>
              </button>

              {item.kind === 'history' && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onRemoveHistoryItem(item.text);
                  }}
                  aria-label={t.searchEngine.clear}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
