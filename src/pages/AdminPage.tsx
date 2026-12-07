import { useMemo, useState } from 'react';
import { t, localeConfig } from '../i18n';
import { paymentConfig } from '../lib/config';
import { formatShortFrenchDate } from '../lib/dates';
import { getSchoolYearEndUtcIso } from '../lib/reminders';
import { buildWhatsAppUrl, formatWhatsAppDisplay } from '../lib/whatsapp';
import type { AdminUserRow, ProfileStatus } from '../types/database';
import { ErrorState, LoadingState } from '../components/common/StateViews';
import {
  GraduationCapLogo,
  MessageCircleIcon,
  SearchIcon,
} from '../components/icons/Icons';

type AdminTab = 'pending' | 'active' | 'inactive';
type DurationChoice = 'school_year' | 1 | 3 | 12;

const APPROVE_OPTIONS: ReadonlyArray<DurationChoice> = ['school_year', 1, 3, 12];
const EXTEND_OPTIONS: ReadonlyArray<DurationChoice> = [1, 3, 12, 'school_year'];

interface AdminPageProps {
  users: AdminUserRow[];
  loading: boolean;
  error: string | null;
  actionError: string | null;
  onClearActionError: () => void;
  onRetry: () => void;
  onSetStatus: (
    targetId: string,
    newStatus: ProfileStatus,
    months: number | null,
    expiresAt?: string | null,
  ) => Promise<{ error: string | null }>;
  onSaveNote: (targetId: string, note: string) => Promise<{ error: string | null }>;
  onBackToApp: () => void;
}

function isUserExpired(user: AdminUserRow, nowMs: number): boolean {
  if (user.status === 'expired') return true;
  if (user.status === 'approved' && user.plan_expires_at) {
    const expMs = Date.parse(user.plan_expires_at);
    return !Number.isNaN(expMs) && expMs <= nowMs;
  }
  return false;
}

function formatIsoTimestampFrench(iso: string | null): string {
  if (!iso) return t.admin.noExpiry;
  const datePart = iso.slice(0, 10);
  const year = datePart.slice(0, 4);
  return `${formatShortFrenchDate(datePart)} ${year}`;
}

function formatFrenchLongDateFromIso(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return null;
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Africa/Casablanca',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(parsed));
}

export function AdminPage({
  users,
  loading,
  error,
  actionError,
  onClearActionError,
  onRetry,
  onSetStatus,
  onSaveNote,
  onBackToApp,
}: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<Record<string, DurationChoice>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const schoolYearExpiresAt = useMemo(
    () => getSchoolYearEndUtcIso(paymentConfig.schoolYearEnd),
    [],
  );

  const nowMs = Date.now();
  const sevenDaysMs = nowMs + 7 * 86_400_000;

  const stats = useMemo(() => {
    let pending = 0;
    let active = 0;
    let expiringSoon = 0;

    for (const u of users) {
      if (u.status === 'pending') {
        pending += 1;
      } else if (u.status === 'approved' && !isUserExpired(u, nowMs)) {
        active += 1;
        if (u.plan_expires_at) {
          const expMs = Date.parse(u.plan_expires_at);
          if (!Number.isNaN(expMs) && expMs <= sevenDaysMs) {
            expiringSoon += 1;
          }
        }
      }
    }

    return { pending, active, expiringSoon };
  }, [users, nowMs, sevenDaysMs]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const tabUsers = useMemo(() => {
    return users
      .filter((u) => {
        const expired = isUserExpired(u, nowMs);
        if (tab === 'pending') return u.status === 'pending';
        if (tab === 'active') return u.status === 'approved' && !expired;
        return u.status === 'rejected' || expired;
      })
      .filter((u) => {
        if (!normalizedQuery) return true;
        const nameMatch = (u.first_name ?? '').toLowerCase().includes(normalizedQuery);
        const emailMatch = (u.email ?? '').toLowerCase().includes(normalizedQuery);
        const waMatch = (u.whatsapp ?? '').toLowerCase().includes(normalizedQuery);
        return nameMatch || emailMatch || waMatch;
      });
  }, [users, tab, normalizedQuery, nowMs]);

  const getChoice = (userId: string, isExtendTab: boolean): DurationChoice => {
    if (userId in selectedChoice) return selectedChoice[userId];
    return isExtendTab ? 1 : 'school_year';
  };

  const handleApproveOrExtend = async (userId: string, choice: DurationChoice) => {
    setLocalError(null);
    if (choice === 'school_year') {
      if (!schoolYearExpiresAt) {
        setLocalError(t.admin.schoolYearNotConfigured);
        return;
      }
      await onSetStatus(userId, 'approved', null, schoolYearExpiresAt);
    } else {
      await onSetStatus(userId, 'approved', choice, null);
    }
  };

  const displayedError = localError || actionError;

  return (
    <div
      lang={localeConfig.lang}
      dir={localeConfig.dir}
      className="min-h-screen w-full bg-app-desktop flex justify-center"
    >
      <div className="w-full max-w-[430px] min-h-screen bg-app-bg flex flex-col sm:border-x sm:border-[#E4E4E7]">
        <header className="sticky top-0 z-30 bg-app-bg border-b border-app-border px-5 pb-3 safe-top flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <GraduationCapLogo className="w-7 h-7 shrink-0" />
            <h1 className="text-[19px] font-bold tracking-tight text-app-ink truncate">
              {t.admin.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onBackToApp}
            className="min-h-[44px] px-3.5 rounded-full bg-white border border-app-border text-xs font-semibold text-app-ink hover:bg-app-pill transition shrink-0"
          >
            {t.admin.backToApp}
          </button>
        </header>

        <main className="flex-1 px-5 py-4 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <StatCard label={t.admin.statsPending} value={stats.pending} />
            <StatCard label={t.admin.statsActive} value={stats.active} highlight />
            <StatCard label={t.admin.statsExpiringSoon} value={stats.expiringSoon} />
          </div>

          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-app-muted absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.admin.searchPlaceholder}
              aria-label={t.admin.searchPlaceholder}
              className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-white border border-app-border text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
            />
          </div>

          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-full bg-app-pill"
            role="tablist"
            aria-label={t.admin.title}
          >
            {(
              [
                ['pending', t.admin.tabs.pending],
                ['active', t.admin.tabs.active],
                ['inactive', t.admin.tabs.inactive],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`min-h-[44px] px-2 rounded-full text-xs font-semibold transition truncate ${
                  tab === key ? 'bg-app-ink text-white' : 'text-app-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {displayedError && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 flex items-center justify-between gap-2"
            >
              <p className="text-xs font-medium text-red-700">{displayedError}</p>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  onClearActionError();
                }}
                className="text-xs font-semibold text-red-700 min-h-[36px] px-2"
              >
                {t.common.close}
              </button>
            </div>
          )}

          {loading ? (
            <LoadingState />
          ) : error ? (
            <ErrorState message={error} onRetry={onRetry} />
          ) : tabUsers.length === 0 ? (
            <div className="rounded-[18px] bg-white border border-app-border p-6 text-center">
              <p className="text-sm text-app-muted">{t.admin.emptyTab}</p>
            </div>
          ) : (
            <ul className="space-y-3 pb-6">
              {tabUsers.map((user) => {
                const expired = isUserExpired(user, nowMs);
                const effectiveStatus: ProfileStatus =
                  user.status === 'approved' && expired ? 'expired' : user.status;
                const choice = getChoice(user.id, tab === 'active');
                const options = tab === 'active' ? EXTEND_OPTIONS : APPROVE_OPTIONS;
                const currentDraft = noteDrafts[user.id] ?? user.admin_note ?? '';
                const noteDirty = currentDraft !== (user.admin_note ?? '');

                const expiryDateLabel = formatFrenchLongDateFromIso(user.plan_expires_at);
                const waMessage =
                  effectiveStatus === 'approved'
                    ? t.admin.whatsappApprovedMessage(
                        user.first_name || t.lyoum.defaultStudentName,
                        expiryDateLabel,
                      )
                    : t.admin.whatsappFollowupMessage(
                        user.first_name || t.lyoum.defaultStudentName,
                      );

                const waUrl = user.whatsapp
                  ? buildWhatsAppUrl(user.whatsapp, waMessage)
                  : null;

                return (
                  <li
                    key={user.id}
                    className="rounded-[20px] bg-white border border-app-border p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[16px] font-bold tracking-tight text-app-ink truncate">
                          {user.first_name || t.lyoum.defaultStudentName}
                        </p>
                        <p className="text-xs text-app-muted truncate">{user.email}</p>
                        <p className="text-xs font-medium text-app-ink mt-0.5">
                          {formatWhatsAppDisplay(user.whatsapp)}
                        </p>
                      </div>

                      <StatusBadge status={effectiveStatus} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-app-muted bg-app-bg rounded-xl px-3 py-2">
                      <div>
                        <span className="block text-[10px] uppercase tracking-wide">
                          {t.admin.signupDateLabel}
                        </span>
                        <span className="font-semibold text-app-ink">
                          {formatIsoTimestampFrench(user.created_at)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wide">
                          {t.admin.expiryDateLabel}
                        </span>
                        <span className="font-semibold text-app-ink">
                          {user.status === 'approved' && !user.plan_expires_at
                            ? t.admin.unlimitedExpiry
                            : formatIsoTimestampFrench(user.plan_expires_at)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`note-${user.id}`}
                        className="block text-[11px] font-semibold text-app-muted"
                      >
                        {t.admin.noteLabel}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`note-${user.id}`}
                          type="text"
                          value={currentDraft}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [user.id]: e.target.value,
                            }))
                          }
                          placeholder={t.admin.notePlaceholder}
                          className="flex-1 min-h-[40px] px-3 rounded-xl bg-app-pill text-xs text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
                        />
                        {noteDirty && (
                          <button
                            type="button"
                            onClick={() => void onSaveNote(user.id, currentDraft)}
                            className="min-h-[40px] px-3 rounded-xl bg-app-ink text-white text-xs font-semibold shrink-0"
                          >
                            {t.common.save}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <span className="block text-[11px] font-semibold text-app-muted">
                        {t.admin.durationLabel}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {options.map((opt) => {
                          const isActive = choice === opt;
                          return (
                            <button
                              key={String(opt)}
                              type="button"
                              onClick={() =>
                                setSelectedChoice((prev) => ({ ...prev, [user.id]: opt }))
                              }
                              className={`min-h-[36px] px-3 rounded-full text-xs font-semibold transition ${
                                isActive
                                  ? 'bg-app-ink text-white'
                                  : 'bg-app-pill text-app-ink'
                              }`}
                            >
                              {opt === 'school_year'
                                ? t.admin.durationSchoolYear
                                : t.admin.durationMonths(opt)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {tab === 'active' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleApproveOrExtend(user.id, choice)}
                            className="flex-1 min-h-[44px] px-3 rounded-full bg-app-ink text-white text-xs font-semibold active:scale-95 transition"
                          >
                            {t.admin.extendButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onSetStatus(user.id, 'expired', null, null)}
                            className="min-h-[44px] px-3.5 rounded-full border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 transition"
                          >
                            {t.admin.suspendButton}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleApproveOrExtend(user.id, choice)}
                            className="flex-1 min-h-[44px] px-3 rounded-full bg-app-ink text-white text-xs font-semibold active:scale-95 transition"
                          >
                            {t.admin.approveButton}
                          </button>
                          {tab === 'pending' && (
                            <button
                              type="button"
                              onClick={() => void onSetStatus(user.id, 'rejected', null, null)}
                              className="min-h-[44px] px-3.5 rounded-full border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 transition"
                            >
                              {t.admin.rejectButton}
                            </button>
                          )}
                        </>
                      )}

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-3.5 rounded-full bg-app-pill text-app-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#E4E4E7] transition"
                        >
                          <MessageCircleIcon className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{t.admin.whatsappButton}</span>
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </main>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-3 border ${
        highlight
          ? 'bg-app-ink text-white border-app-ink'
          : 'bg-white text-app-ink border-app-border'
      }`}
    >
      <p
        className={`text-[11px] font-medium truncate ${
          highlight ? 'text-white/75' : 'text-app-muted'
        }`}
      >
        {label}
      </p>
      <p className="mt-1 text-xl font-bold tracking-tight">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: ProfileStatus }) {
  const styles: Record<ProfileStatus, string> = {
    pending: 'bg-app-cream text-app-ink border-[#F2E3C6]',
    approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    rejected: 'bg-red-50 text-red-700 border-red-200',
    expired: 'bg-app-pill text-app-muted border-app-border',
  };

  return (
    <span
      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${styles[status]}`}
    >
      {t.admin.statusLabels[status]}
    </span>
  );
}
