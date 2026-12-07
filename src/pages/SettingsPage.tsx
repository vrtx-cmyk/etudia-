import { useEffect, useId, useState, type FormEvent } from 'react';
import { t } from '../i18n';
import type { UpdateProfileInput } from '../hooks/useProfile';
import type { PushNotificationsState } from '../hooks/usePushNotifications';
import type { Profile, Subject } from '../types/database';
import { ErrorState, LoadingState } from '../components/common/StateViews';
import {
  BellIcon,
  LogOutIcon,
  ShareIcon,
  ShieldIcon,
  XIcon,
} from '../components/icons/Icons';

const TIMEZONE_OPTIONS = [
  'Africa/Casablanca',
  'Europe/Paris',
  'Europe/Brussels',
  'America/Montreal',
  'UTC',
];

interface SettingsPageProps {
  userEmail: string | undefined;
  profile: Profile | null;
  profileLoading: boolean;
  profileError: string | null;
  onRetryProfile: () => void;
  onUpdateProfile: (input: UpdateProfileInput) => Promise<{ error: string | null }>;
  subjects: Subject[];
  onCreateCustomSubject: (name: string) => Promise<{ data: Subject | null; error: string | null }>;
  onDeleteSubject: (subjectId: string) => Promise<{ error: string | null }>;
  push: PushNotificationsState;
  onOpenAdmin?: () => void;
  onSignOut: () => Promise<void>;
}

export function SettingsPage({
  userEmail,
  profile,
  profileLoading,
  profileError,
  onRetryProfile,
  onUpdateProfile,
  subjects,
  onCreateCustomSubject,
  onDeleteSubject,
  push,
  onOpenAdmin,
  onSignOut,
}: SettingsPageProps) {
  const firstNameId = useId();
  const reminderTimeId = useId();
  const timezoneId = useId();
  const newSubjectId = useId();

  const [firstName, setFirstName] = useState(profile?.first_name ?? '');
  const [defaultReminderTime, setDefaultReminderTime] = useState(
    profile?.default_reminder_time ?? '18:00',
  );
  const [timezone, setTimezone] = useState(profile?.timezone ?? 'Africa/Casablanca');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [subjectBusy, setSubjectBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFirstName(profile.first_name);
    setDefaultReminderTime(profile.default_reminder_time);
    setTimezone(profile.timezone);
  }, [profile]);

  const customSubjects = subjects.filter((s) => !s.is_default);
  const tzChoices = TIMEZONE_OPTIONS.includes(timezone)
    ? TIMEZONE_OPTIONS
    : [timezone, ...TIMEZONE_OPTIONS];

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedMsg(null);

    if (!firstName.trim()) {
      setErrorMsg(t.settings.firstNameRequired);
      return;
    }

    setSaving(true);
    const { error } = await onUpdateProfile({
      first_name: firstName,
      default_reminder_time: defaultReminderTime || '18:00',
      email_reminders: profile?.email_reminders ?? true,
      timezone,
    });
    setSaving(false);

    if (error) {
      setErrorMsg(error);
    } else {
      setSavedMsg(t.settings.savedSuccess);
    }
  };

  const handleAddSubject = async (e: FormEvent) => {
    e.preventDefault();
    const clean = newSubjectName.trim();
    if (!clean || subjectBusy) return;
    setSubjectError(null);
    setSubjectBusy(true);
    const { error } = await onCreateCustomSubject(clean);
    setSubjectBusy(false);
    if (error) {
      setSubjectError(error);
    } else {
      setNewSubjectName('');
    }
  };

  const handleDeleteSubject = async (subjectId: string) => {
    setSubjectError(null);
    const { error } = await onDeleteSubject(subjectId);
    if (error) {
      setSubjectError(error);
    }
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[26px] font-bold tracking-tight text-app-ink leading-tight">
          {t.settings.title}
        </h1>
      </div>

      {profileLoading && !profile ? (
        <LoadingState />
      ) : profileError && !profile ? (
        <ErrorState message={profileError} onRetry={onRetryProfile} />
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <section
              aria-labelledby="settings-account-heading"
              className="rounded-[20px] bg-white border border-app-border p-4 space-y-3.5"
            >
              <h2
                id="settings-account-heading"
                className="text-xs font-bold uppercase tracking-wider text-app-muted"
              >
                {t.settings.accountSectionTitle}
              </h2>

              {userEmail && (
                <div className="rounded-2xl bg-app-bg border border-app-border px-3.5 py-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-app-muted">
                    {t.settings.accountEmailLabel}
                  </p>
                  <p className="text-sm font-medium text-app-ink truncate mt-0.5">
                    {userEmail}
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor={firstNameId}
                  className="block text-xs font-semibold text-app-muted mb-1.5"
                >
                  {t.settings.firstNameLabel}
                </label>
                <input
                  id={firstNameId}
                  type="text"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setSavedMsg(null);
                  }}
                  placeholder={t.settings.firstNamePlaceholder}
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-app-pill text-sm text-app-ink focus:outline-none focus:ring-2 focus:ring-app-ink"
                />
              </div>
            </section>

            <section
              aria-labelledby="settings-reminders-heading"
              className="rounded-[20px] bg-white border border-app-border p-4 space-y-3.5"
            >
              <h2
                id="settings-reminders-heading"
                className="text-xs font-bold uppercase tracking-wider text-app-muted"
              >
                {t.settings.remindersSectionTitle}
              </h2>

              <div className="rounded-2xl bg-app-bg border border-app-border p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <BellIcon className="w-4 h-4 text-app-amber shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-app-ink">
                        {t.settings.notificationsTitle}
                      </p>
                      <p className="text-xs text-app-muted">
                        {t.settings.notificationsHint}
                      </p>
                    </div>
                  </div>
                  {push.isSubscribed && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700 shrink-0">
                      {t.settings.pushActiveBadge}
                    </span>
                  )}
                </div>

                {push.iosNeedsInstall ? (
                  <div className="rounded-2xl bg-app-cream border border-[#F2E3C6] p-3 flex items-start gap-2.5">
                    <ShareIcon className="w-4 h-4 text-app-amber shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-app-ink">
                        {t.settings.iosInstallTitle}
                      </p>
                      <p className="mt-0.5 text-xs text-app-ink/80 leading-relaxed">
                        {t.settings.iosInstallInstructions}
                      </p>
                    </div>
                  </div>
                ) : !push.supported ? (
                  <p className="text-xs text-app-muted">{t.settings.pushUnsupported}</p>
                ) : !push.vapidConfigured ? (
                  <p className="text-xs text-app-muted">{t.settings.pushNotConfigured}</p>
                ) : !push.isSubscribed ? (
                  <button
                    type="button"
                    onClick={() => void push.enablePush()}
                    disabled={push.busy || push.checking}
                    className="w-full min-h-[44px] rounded-full bg-app-ink text-white text-xs font-semibold active:scale-[0.99] transition disabled:opacity-60"
                  >
                    {push.busy ? t.settings.enablingPush : t.settings.enablePushButton}
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void push.sendTestPush()}
                      disabled={push.testing || push.busy}
                      className="min-h-[44px] px-3 rounded-full bg-app-ink text-white text-xs font-semibold active:scale-[0.99] transition disabled:opacity-60"
                    >
                      {push.testing ? t.settings.testingPush : t.settings.testPushButton}
                    </button>
                    <button
                      type="button"
                      onClick={() => void push.disablePush()}
                      disabled={push.busy || push.testing}
                      className="min-h-[44px] px-3 rounded-full bg-white border border-app-border text-xs font-semibold text-app-ink hover:bg-app-pill transition disabled:opacity-60"
                    >
                      {push.busy ? t.settings.disablingPush : t.settings.disablePushButton}
                    </button>
                  </div>
                )}

                {push.error && (
                  <p className="text-xs font-medium text-red-600" role="alert">
                    {push.error}
                  </p>
                )}

                {push.statusMessage && (
                  <p className="text-xs font-medium text-emerald-700" role="status">
                    {push.statusMessage}
                  </p>
                )}
              </div>

              <div className="pt-1 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <label
                    htmlFor={reminderTimeId}
                    className="block text-xs font-semibold text-app-ink"
                  >
                    {t.settings.defaultReminderTimeLabel}
                  </label>
                  <p className="text-[11px] text-app-muted">
                    {t.settings.defaultReminderTimeHint}
                  </p>
                </div>
                <input
                  id={reminderTimeId}
                  type="time"
                  value={defaultReminderTime}
                  onChange={(e) => {
                    setDefaultReminderTime(e.target.value);
                    setSavedMsg(null);
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-app-pill text-sm font-medium text-app-ink focus:outline-none focus:ring-2 focus:ring-app-ink shrink-0"
                />
              </div>

              <div className="pt-2.5 border-t border-app-border flex items-center justify-between gap-3">
                <label
                  htmlFor={timezoneId}
                  className="text-xs font-semibold text-app-ink shrink-0"
                >
                  {t.settings.timezoneLabel}
                </label>
                <select
                  id={timezoneId}
                  value={timezone}
                  onChange={(e) => {
                    setTimezone(e.target.value);
                    setSavedMsg(null);
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-app-pill text-xs font-medium text-app-ink focus:outline-none focus:ring-2 focus:ring-app-ink"
                >
                  {tzChoices.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {errorMsg && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {errorMsg}
              </p>
            )}

            {savedMsg && (
              <p className="text-xs font-medium text-emerald-700" role="status">
                {savedMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[48px] rounded-full bg-app-ink text-white text-sm font-semibold active:scale-[0.99] transition disabled:opacity-60"
            >
              {saving ? t.common.saving : t.common.save}
            </button>
          </form>

          <section
            aria-labelledby="settings-subjects-heading"
            className="rounded-[20px] bg-white border border-app-border p-4 space-y-3"
          >
            <h2
              id="settings-subjects-heading"
              className="text-xs font-bold uppercase tracking-wider text-app-muted"
            >
              {t.settings.subjectsSectionTitle}
            </h2>

            {customSubjects.length === 0 ? (
              <p className="text-xs text-app-muted">{t.settings.customSubjectsEmpty}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {customSubjects.map((subject) => (
                  <span
                    key={subject.id}
                    className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-app-pill text-xs font-semibold text-app-ink"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span>{subject.name}</span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSubject(subject.id)}
                      aria-label={t.settings.deleteSubjectAria(subject.name)}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-app-muted hover:text-red-600 hover:bg-white transition"
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {subjectError && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {subjectError}
              </p>
            )}

            <form onSubmit={handleAddSubject} className="flex items-center gap-2">
              <label htmlFor={newSubjectId} className="sr-only">
                {t.settings.customSubjectPlaceholder}
              </label>
              <input
                id={newSubjectId}
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder={t.settings.customSubjectPlaceholder}
                className="flex-1 min-h-[44px] px-3.5 rounded-2xl bg-app-pill text-sm text-app-ink placeholder:text-app-muted/70 focus:outline-none focus:ring-2 focus:ring-app-ink"
              />
              <button
                type="submit"
                disabled={!newSubjectName.trim() || subjectBusy}
                className="min-h-[44px] px-4 rounded-2xl bg-app-ink text-white text-xs font-semibold disabled:opacity-40 active:scale-95 transition shrink-0"
              >
                {t.settings.customSubjectAddButton}
              </button>
            </form>
          </section>

          <div className="space-y-2.5 pt-1">
            {profile?.is_admin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full min-h-[48px] rounded-full bg-app-ink text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition"
              >
                <ShieldIcon className="w-4 h-4 text-app-amber" />
                <span>{t.settings.adminLink}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void onSignOut()}
              className="w-full min-h-[48px] rounded-full bg-white border border-app-border text-sm font-semibold text-app-ink flex items-center justify-center gap-2 hover:bg-app-pill transition"
            >
              <LogOutIcon className="w-4 h-4" />
              <span>{t.settings.logoutButton}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
