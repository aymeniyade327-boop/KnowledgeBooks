import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ChevronDown, LogOut, User as UserIcon } from 'lucide-react';
import type { TranslationDictionary } from '../i18n.ts';

interface UserMenuProps {
  user: User;
  t: TranslationDictionary;
  onOpenProfile: () => void;
  onSignOut: () => void;
}

export const UserMenu: React.FC<UserMenuProps> = ({
  user,
  t,
  onOpenProfile,
  onSignOut,
}) => {
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const displayName =
    user.displayName?.trim() || user.email?.split('@')[0] || t.auth.fallbackReader;
  const email = user.email ?? '';
  const initial = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 sm:gap-2 ps-1 sm:ps-1.5 pe-1.5 sm:pe-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
      >
        {user.photoURL && !imgFailed ? (
          <img
            src={user.photoURL}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-full object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#0A1628] text-white text-xs font-bold flex items-center justify-center shrink-0">
            {initial}
          </span>
        )}
        <span className="hidden sm:inline text-xs font-semibold text-[#0A1628] max-w-[120px] truncate">
          {displayName}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute top-full mt-2 end-0 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white shadow-xl p-4 z-50 space-y-3">
          {/* User Identity Summary: Photo, Name, Email */}
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            {user.photoURL && !imgFailed ? (
              <img
                src={user.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-[#0A1628] text-white text-base font-bold flex items-center justify-center shrink-0">
                {initial}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0A1628] truncate">{displayName}</p>
              <p className="text-xs text-slate-500 truncate">{email}</p>
            </div>
          </div>

          {/* Profile & Sign Out Actions */}
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenProfile();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#0A1628] hover:bg-slate-100 transition-colors text-start"
            >
              <UserIcon className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
              <span>{t.auth.profileBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors text-start"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.signOutBtn}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
