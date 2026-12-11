import React from 'react';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import type { VerificationStatus } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';

interface VerificationBadgeProps {
  status: VerificationStatus;
  t: TranslationDictionary;
  lightOnDark?: boolean;
}

export const VerificationBadge: React.FC<VerificationBadgeProps> = ({
  status,
  t,
  lightOnDark = false,
}) => {
  if (status === 'verified') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
          lightOnDark ? 'text-blue-300' : 'text-[#1D4ED8]'
        }`}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{t.verification.verifiedLabel}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
        lightOnDark ? 'text-amber-300' : 'text-amber-700'
      }`}
    >
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{t.verification.unverifiedLabel}</span>
    </span>
  );
};
