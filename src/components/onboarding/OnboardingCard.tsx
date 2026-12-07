import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { isInAppBrowser, isIosDevice } from '../../lib/push';
import type { PushNotificationsState } from '../../hooks/usePushNotifications';
import { BellIcon, CheckIcon, ShareIcon } from '../icons/Icons';

const SNOOZE_KEY = 'etudia_onboarding_snooze_until';
const DONE_KEY = 'etudia_onboarding_done';
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

function readInitialSnoozed(): boolean {
  try {
    if (localStorage.getItem(DONE_KEY) === '1') return true;
    const raw = localStorage.getItem(SNOOZE_KEY);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

interface OnboardingCardProps {
  isStandalone: boolean;
  canPromptInstall: boolean;
  installing: boolean;
  onPromptInstall: () => Promise<void>;
  push: PushNotificationsState;
}

export function OnboardingCard({
  isStandalone,
  canPromptInstall,
  installing,
  onPromptInstall,
  push,
}: OnboardingCardProps) {
  const [hidden, setHidden] = useState<boolean>(() => readInitialSnoozed());
  const [inApp] = useState<boolean>(() => isInAppBrowser());
  const [isIos] = useState<boolean>(() => isIosDevice());

  const installDone = isStandalone;
  const notificationsDone = push.isSubscribed;
  const allDone = installDone && notificationsDone;

  useEffect(() => {
    if (!allDone) return;
    try {
      localStorage.setItem(DONE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setHidden(true);
  }, [allDone]);

  if (hidden || allDone) {
    return null;
  }

  const handleLater = () => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + THREE_DAYS_MS));
    } catch {
      // Ignore storage errors
    }
    setHidden(true);
  };

  const showNotificationButton =
    !notificationsDone &&
    push.supported &&
    push.vapidConfigured &&
    (!isIos || isStandalone);

  return (
    <section
      aria-labelledby="onboarding-card-title"
      className="rounded-[22px] bg-white border border-app-border p-4 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-app-cream text-app-amber flex items-center justify-center shrink-0">
            <BellIcon className="w-5 h-5" />
          </div>
          <h2
            id="onboarding-card-title"
            className="text-[16px] font-bold tracking-tight text-app-ink leading-snug"
          >
            {t.onboarding.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={handleLater}
          className="min-h-[36px] px-2.5 -mr-1 rounded-full text-xs font-semibold text-app-muted hover:text-app-ink hover:bg-app-pill transition shrink-0"
        >
          {t.onboarding.laterButton}
        </button>
      </div>

      {inApp ? (
        <div className="rounded-2xl bg-app-cream border border-[#F2E3C6] p-3.5">
          <p className="text-sm font-semibold text-app-ink">
            {t.onboarding.inAppBrowserMessage}
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          <li className="rounded-2xl bg-app-bg border border-app-border p-3 space-y-2">
            <div className="flex items-center gap-2.5">
              <StepCheckCircle done={installDone} stepNumber={1} />
              <span
                className={`text-sm font-semibold ${
                  installDone ? 'line-through text-app-muted' : 'text-app-ink'
                }`}
              >
                {t.onboarding.stepInstall}
              </span>
            </div>

            {!installDone && (
              <div className="pl-8 space-y-2">
                {isIos ? (
                  <p className="text-xs text-app-muted leading-relaxed flex items-start gap-1.5">
                    <ShareIcon className="w-3.5 h-3.5 text-app-amber shrink-0 mt-0.5" />
                    <span>{t.onboarding.installStepsIos}</span>
                  </p>
                ) : canPromptInstall ? (
                  <button
                    type="button"
                    onClick={() => void onPromptInstall()}
                    disabled={installing}
                    className="min-h-[44px] px-4 rounded-full bg-app-ink text-white text-xs font-semibold active:scale-95 transition disabled:opacity-60"
                  >
                    {installing
                      ? t.onboarding.installingButton
                      : t.onboarding.installButton}
                  </button>
                ) : (
                  <p className="text-xs text-app-muted leading-relaxed">
                    {t.onboarding.installManualAndroid}
                  </p>
                )}
              </div>
            )}
          </li>

          <li className="rounded-2xl bg-app-bg border border-app-border p-3 space-y-2">
            <div className="flex items-center gap-2.5">
              <StepCheckCircle done={notificationsDone} stepNumber={2} />
              <span
                className={`text-sm font-semibold ${
                  notificationsDone ? 'line-through text-app-muted' : 'text-app-ink'
                }`}
              >
                {t.onboarding.stepNotifications}
              </span>
            </div>

            {!notificationsDone && (
              <div className="pl-8 space-y-2">
                {isIos && !isStandalone ? (
                  <p className="text-xs text-app-muted leading-relaxed">
                    {t.onboarding.iosNotificationsWaitInstall}
                  </p>
                ) : !push.supported ? (
                  <p className="text-xs text-app-muted">{t.settings.pushUnsupported}</p>
                ) : !push.vapidConfigured ? (
                  <p className="text-xs text-app-muted">{t.settings.pushNotConfigured}</p>
                ) : (
                  <>
                    {showNotificationButton && (
                      <button
                        type="button"
                        onClick={() => void push.enablePush()}
                        disabled={push.busy || push.checking}
                        className="min-h-[44px] px-4 rounded-full bg-app-ink text-white text-xs font-semibold active:scale-95 transition disabled:opacity-60"
                      >
                        {push.busy
                          ? t.settings.enablingPush
                          : t.onboarding.stepNotifications}
                      </button>
                    )}

                    {push.permission === 'denied' && (
                      <p className="text-xs font-medium text-red-600 leading-relaxed" role="alert">
                        {t.onboarding.notificationsDenied}
                      </p>
                    )}

                    {push.permission !== 'denied' && push.error && (
                      <p className="text-xs font-medium text-red-600 leading-relaxed" role="alert">
                        {push.error}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </li>
        </ol>
      )}
    </section>
  );
}

function StepCheckCircle({ done, stepNumber }: { done: boolean; stepNumber: number }) {
  return (
    <span
      aria-hidden="true"
      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
        done
          ? 'bg-app-ink text-white'
          : 'bg-white border border-[#D1D1D6] text-app-ink'
      }`}
    >
      {done ? <CheckIcon className="w-3.5 h-3.5" /> : stepNumber}
    </span>
  );
}
