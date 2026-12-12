import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import type { Language } from '../types.ts';
import { TRANSLATIONS } from '../i18n.ts';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  lang?: Language;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

function getFallbackLang(): Language {
  try {
    const saved = localStorage.getItem('kb_lang_v1');
    if (saved === 'en' || saved === 'fr' || saved === 'ar') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error) {
    console.error('Application error boundary caught:', error);
  }

  override render() {
    if (this.state.hasError) {
      const activeLang = this.props.lang ?? getFallbackLang();
      const t = TRANSLATIONS[activeLang];
      return (
        <div
          dir={activeLang === 'ar' ? 'rtl' : 'ltr'}
          className="min-h-screen bg-slate-50 flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
            <AlertCircle className="w-9 h-9 text-amber-700 mx-auto" aria-hidden="true" />
            <h1 className="font-editorial text-2xl font-bold text-[#0A1628]">
              KnowledgeBooks
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.errorBoundary.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{t.errorBoundary.reload}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
