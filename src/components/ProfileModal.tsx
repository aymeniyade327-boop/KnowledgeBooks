import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, LogOut, Mail, ShieldAlert, X } from 'lucide-react';
import type { Language } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';

interface ProfileModalProps {
  user: User;
  lang: Language;
  t: TranslationDictionary;
  onClose: () => void;
  onSignOut: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  user,
  lang,
  t,
  onClose,
  onSignOut,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const displayName =
    user.displayName?.trim() || user.email?.split('@')[0] || t.auth.fallbackReader;
  const email = user.email ?? '';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A1628]/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kb-profile-title"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2 id="kb-profile-title" className="font-editorial text-xl font-bold text-[#0A1628]">
            {t.auth.profileTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0A1628] hover:bg-slate-100 transition-colors"
            aria-label={t.auth.closeBtn}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-center gap-4">
            {user.photoURL && !imgFailed ? (
              <img
                src={user.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-16 h-16 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#0A1628] text-white font-editorial text-2xl font-bold flex items-center justify-center shrink-0">
                {initial}
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <p className="font-editorial text-xl font-bold text-[#0A1628] truncate">
                {displayName}
              </p>
              <p className="text-sm text-slate-600 flex items-center gap-1.5 truncate">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate">{email}</span>
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-slate-50/70 px-4 text-xs">
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500">{t.auth.providerLabel}</dt>
              <dd className="font-semibold text-[#0A1628]">Google</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500">{t.auth.emailVerifiedLabel}</dt>
              <dd className="inline-flex items-center gap-1.5 font-semibold text-[#0A1628]">
                {user.emailVerified ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    <span>{t.auth.verifiedYes}</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                    <span>{t.auth.verifiedNo}</span>
                  </>
                )}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500">{t.auth.languageLabel}</dt>
              <dd className="font-semibold text-[#0A1628]">{t.languageName}</dd>
            </div>
          </dl>

          <p className="text-xs text-slate-500">{t.auth.accountDetails}</p>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {t.auth.closeBtn}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.auth.signOutBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
