import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Language } from '../types.ts';
import type { TranslationDictionary } from '../i18n.ts';
import {
  classifyDashboardError,
  refreshPublicAccountStats,
  subscribePublicAccountStats,
  type DashboardStatsError,
  type PublicAccountStatsSnapshot,
} from '../lib/firebase.ts';

interface PublicDashboardViewProps {
  lang: Language;
  t: TranslationDictionary;
  isAuthenticated: boolean;
  onBackToApp: () => void;
  onGoogleSignIn: () => void;
  signingIn: boolean;
}

function formatUpdatedTimestamp(iso: string | null, lang: Language): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : lang === 'fr' ? 'fr-FR' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

function resolveDashboardErrorMessage(
  err: DashboardStatsError,
  t: TranslationDictionary
): string {
  switch (err.kind) {
    case 'offline':
      return t.publicDashboard.offlineRefreshError;
    case 'not_found':
      return t.publicDashboard.notFoundError;
    case 'firebase_permission':
      return t.publicDashboard.firebasePermissionError;
    case 'firebase_config':
      return t.publicDashboard.firebaseConfigError;
    case 'timeout':
      return t.publicDashboard.timeoutError;
    case 'network_or_cors':
      return t.publicDashboard.networkOrCorsError;
    case 'server_error':
      return t.publicDashboard.serverError;
    default:
      return t.publicDashboard.unavailableError;
  }
}

export const PublicDashboardView: React.FC<PublicDashboardViewProps> = ({
  lang,
  t,
  isAuthenticated,
  onBackToApp,
  onGoogleSignIn,
  signingIn,
}) => {
  const [stats, setStats] = useState<PublicAccountStatsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshSuccess, setRefreshSuccess] = useState<string | null>(null);
  const [lastCheckedIso, setLastCheckedIso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refreshInFlightRef = useRef(false);
  const hasServerDataRef = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const unsubscribe = subscribePublicAccountStats(
      (snapshot) => {
        if (!active) return;
        hasServerDataRef.current = true;
        setStats(snapshot);
        setLoading(false);
        setError(null);
      },
      (snapshotErr) => {
        if (!active) return;
        // If /api/public-stats/accounts already succeeded, do not override live data with a client WebChannel error
        if (hasServerDataRef.current) return;
        const classified = classifyDashboardError(snapshotErr);
        setLoading(false);
        setError(resolveDashboardErrorMessage(classified, t));
      }
    );

    // Always perform an explicit no-store server fetch when opening the Dashboard
    void refreshPublicAccountStats(lang)
      .then((fresh) => {
        if (!active) return;
        hasServerDataRef.current = true;
        setStats(fresh);
        setLastCheckedIso(new Date().toISOString());
        setLoading(false);
        setError(null);
      })
      .catch((fetchErr) => {
        if (!active) return;
        const classified = classifyDashboardError(fetchErr);
        setLoading(false);
        setError(resolveDashboardErrorMessage(classified, t));
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [lang, t]);

  async function handleRefresh() {
    if (refreshInFlightRef.current || loading) return;
    refreshInFlightRef.current = true;
    setRefreshing(true);
    setError(null);
    setRefreshSuccess(null);
    try {
      const fresh = await refreshPublicAccountStats(lang);
      hasServerDataRef.current = true;
      setStats(fresh);
      setLastCheckedIso(new Date().toISOString());
      setRefreshSuccess(t.publicDashboard.refreshSuccessMsg);
    } catch (err) {
      const classified = classifyDashboardError(err);
      setError(resolveDashboardErrorMessage(classified, t));
    } finally {
      refreshInFlightRef.current = false;
      setRefreshing(false);
    }
  }

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const formattedTime = formatUpdatedTimestamp(stats?.updatedAt ?? null, lang);
  const formattedCheckedTime = formatUpdatedTimestamp(lastCheckedIso, lang);
  const countFormatted =
    stats !== null
      ? new Intl.NumberFormat(
          lang === 'ar' ? 'ar-EG-u-nu-latn' : lang === 'fr' ? 'fr-FR' : 'en-US'
        ).format(stats.totalRegisteredAccounts)
      : '—';

  return (
    <div className="pb-16">
      {/* Editorial Navy Hero Band matching KnowledgeBooks visual language */}
      <section className="bg-gradient-to-b from-[#0A1628] via-[#0F213E] to-[#13294B] text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-blue-300">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
              <span>KnowledgeBooks · {t.publicDashboard.title}</span>
            </div>

            <button
              type="button"
              onClick={onBackToApp}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 transition-colors"
            >
              <BackIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.publicDashboard.backToAppBtn}</span>
            </button>
          </div>

          <div className="space-y-2 max-w-2xl">
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight headline-balance">
              {t.publicDashboard.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {t.publicDashboard.subtitle}
            </p>
          </div>
        </div>
      </section>

      {/* Main Dashboard Content */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-[#0A1628] flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{t.states.retry}</span>
            </button>
          </div>
        )}

        {!error && refreshSuccess && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-xs sm:text-sm text-[#0A1628] flex items-center gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{refreshSuccess}</span>
          </div>
        )}

        {/* Primary KPI Card: Total Registered Accounts */}
        <article className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-4 sm:px-8 py-5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#1D4ED8] shrink-0">
                <Users className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#0A1628] break-words" dir="ltr">
                  {t.publicDashboard.metricHeading}
                </h2>
                <p className="text-xs text-slate-500 break-words">{t.publicDashboard.metricCaption}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing || loading}
              aria-busy={refreshing}
              data-testid="refresh-accounts-btn"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#1D4ED8] active:bg-slate-50 text-xs font-semibold text-[#0A1628] transition-colors disabled:opacity-60 disabled:cursor-not-allowed touch-manipulation"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#1D4ED8] ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? t.publicDashboard.refreshingBtn : t.publicDashboard.refreshBtn}</span>
            </button>
          </div>

          <div className="px-6 sm:px-8 py-10 sm:py-12 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="space-y-3">
              {loading ? (
                <div className="h-16 w-44 bg-slate-100 rounded-xl animate-pulse" aria-busy="true" />
              ) : (
                <p
                  className={`font-mono-tabular text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight text-[#0A1628] transition-opacity ${
                    refreshing ? 'opacity-60' : 'opacity-100'
                  }`}
                  data-testid="total-registered-accounts"
                >
                  {countFormatted}
                </p>
              )}

              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#1D4ED8]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {refreshing ? t.publicDashboard.refreshingBtn : t.publicDashboard.liveLabel}
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-500 sm:text-end space-y-1 border-t sm:border-t-0 pt-4 sm:pt-0 border-slate-100">
              <p className="font-semibold text-slate-700">{t.publicDashboard.lastUpdatedLabel}</p>
              <p className="font-mono-tabular">
                {formattedTime || t.publicDashboard.noTimestampLabel}
              </p>
              {formattedCheckedTime && (
                <p className="font-mono-tabular text-[11px] text-[#1D4ED8]">
                  {t.publicDashboard.lastCheckedLabel} {formattedCheckedTime}
                </p>
              )}
            </div>
          </div>
        </article>

        {/* Privacy & Verification Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="border border-slate-200 rounded-2xl bg-white p-6 space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>{t.publicDashboard.privacyTitle}</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.publicDashboard.privacyDesc}
            </p>
          </div>

          <div className="border border-slate-200 rounded-2xl bg-white p-6 space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{t.publicDashboard.atomicTitle}</span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.publicDashboard.atomicDesc}
            </p>
          </div>
        </div>

        {/* Sign-in / Return Footer Card */}
        {!isAuthenticated && (
          <div className="border border-blue-200 bg-gradient-to-r from-blue-50/70 to-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-editorial text-lg font-bold text-[#0A1628]">
                {t.auth.welcomeTitle}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 max-w-xl">
                {t.auth.welcomeSubtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={signingIn}
              className="px-5 py-3 rounded-xl bg-[#0A1628] hover:bg-[#1D4ED8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
            >
              {signingIn ? t.auth.signingIn : t.publicDashboard.signInBtn}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
