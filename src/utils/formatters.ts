import type { CategoryItem, Language } from '../types.ts';

const LOCALE_MAP: Record<Language, string> = {
  en: 'en-US',
  fr: 'fr-FR',
  ar: 'ar-EG-u-nu-latn',
};

export function formatPublishedDate(iso: string, lang: Language): string {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return '';
  try {
    return new Intl.DateTimeFormat(LOCALE_MAP[lang], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return iso.slice(0, 10);
  }
}

export function formatRelativeTime(iso: string, lang: Language): string {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return '';
  const diffSec = Math.round((timestamp - Date.now()) / 1000);
  try {
    const rtf = new Intl.RelativeTimeFormat(LOCALE_MAP[lang], { numeric: 'auto' });
    const abs = Math.abs(diffSec);
    if (abs < 60) return rtf.format(diffSec, 'second');
    const diffMin = Math.round(diffSec / 60);
    if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');
    const diffHr = Math.round(diffMin / 60);
    if (Math.abs(diffHr) < 24) return rtf.format(diffHr, 'hour');
    const diffDay = Math.round(diffHr / 24);
    return rtf.format(diffDay, 'day');
  } catch {
    return formatPublishedDate(iso, lang);
  }
}

export function getCategoryLabel(
  slug: string,
  categories: CategoryItem[],
  lang: Language
): string {
  const found = categories.find((c) => c.slug === slug);
  if (found) return found.labels[lang] || found.labels.en;
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}
