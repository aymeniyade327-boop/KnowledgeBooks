import React from 'react';
import { AlertCircle, BarChart3, Loader2, Lock, WifiOff } from 'lucide-react';
import type { Language } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import type { AuthErrorKey } from '../contexts/AuthContext.tsx';
import { missingFirebaseEnvKeys } from '../lib/firebase.ts';
import { KnowledgeBooksLogo } from './KnowledgeBooksLogo.tsx';

interface LoginModalProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: TranslationDictionary;
  signingIn: boolean;
  offline: boolean;
  authErrorKey: AuthErrorKey | null;
  onGoogleSignIn: () => void;
  onOpenPublicDashboard: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  lang,
  onChangeLang,
  t,
  signingIn,
  offline,
  authErrorKey,
  onGoogleSignIn,
  onOpenPublicDashboard,
}) => {
  const activeErrorMessage = offline
    ? t.auth.offlineError
    : authErrorKey
      ? t.auth[authErrorKey]
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A1628] bg-gradient-to-br from-[#0A1628] via-[#0E1E38] to-[#132A4E] flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kb-login-title"
    >
      <div className="my-auto w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 sm:p-8 space-y-6">
        {/* Top Row: Brand Logo + Language Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-slate-100 pb-4">
          <KnowledgeBooksLogo />
          <div
            className="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 shrink-0"
            role="group"
            aria-label={t.auth.languageLabel}
          >
            {(
              [
                { code: 'en', label: 'EN' },
                { code: 'fr', label: 'FR' },
                { code: 'ar', label: 'العربية' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => onChangeLang(opt.code)}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lang === opt.code
                    ? 'bg-[#0A1628] text-white'
                    : 'text-slate-600 hover:text-[#0A1628]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Welcome Heading & Subtitle */}
        <div className="space-y-2.5">
          <h1
            id="kb-login-title"
            className="font-editorial text-2xl sm:text-3xl font-bold text-[#0A1628] leading-tight headline-balance"
          >
            {t.auth.welcomeTitle}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t.auth.welcomeSubtitle}
          </p>
        </div>

        {/* Error / Offline Message */}
        {activeErrorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-[#0A1628] flex items-start gap-2.5 leading-relaxed"
          >
            {offline ? (
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-1 min-w-0">
              <p>{activeErrorMessage}</p>
              {!offline && authErrorKey === 'notConfiguredError' && missingFirebaseEnvKeys.length > 0 && (
                <p className="font-mono-tabular text-[11px] text-amber-900 break-words">
                  {t.auth.missingVarsLabel}: {missingFirebaseEnvKeys.join(', ')}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Primary Continue with Google Button */}
        <button
          type="button"
          onClick={onGoogleSignIn}
          disabled={signingIn || offline}
          className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 hover:border-[#1D4ED8] text-[#0A1628] text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {signingIn ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" aria-hidden="true" />
              <span>{t.auth.signingIn}</span>
            </>
          ) : (
            <>
              {/* Official 4-Color Google "G" Logo */}
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{t.auth.continueWithGoogle}</span>
            </>
          )}
        </button>

        {/* Public Dashboard Link (Open Without Sign-In) */}
        <button
          type="button"
          onClick={onOpenPublicDashboard}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-blue-50/60 hover:border-[#1D4ED8] text-[#0A1628] text-xs font-semibold transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
        >
          <BarChart3 className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
          <span>{t.publicDashboard.openBtn}</span>
        </button>

        {/* Access Notice */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500 text-center">
          <Lock className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
          <span>{t.auth.protectedNotice}</span>
        </div>
      </div>
    </div>
  );
};
