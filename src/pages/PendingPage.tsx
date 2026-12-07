import { useState } from 'react';
import { t, localeConfig } from '../i18n';
import { paymentConfig } from '../lib/config';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import type { Profile } from '../types/database';
import {
  ClockIcon,
  GraduationCapLogo,
  LogOutIcon,
  MessageCircleIcon,
} from '../components/icons/Icons';

export type GateReason = 'pending' | 'rejected' | 'expired';

interface PendingPageProps {
  reason: GateReason;
  profile: Profile | null;
  userEmail: string | undefined;
  onRefreshStatus: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function PendingPage({
  reason,
  profile,
  userEmail,
  onRefreshStatus,
  onSignOut,
}: PendingPageProps) {
  const [refreshing, setRefreshing] = useState(false);

  const firstName = profile?.first_name?.trim() || t.lyoum.defaultStudentName;
  const email = userEmail ?? '';

  const title =
    reason === 'pending'
      ? t.pending.pendingTitle
      : reason === 'expired'
        ? t.pending.expiredTitle
        : t.pending.rejectedTitle;

  const description =
    reason === 'pending'
      ? t.pending.pendingDescription
      : reason === 'expired'
        ? t.pending.expiredDescription
        : t.pending.rejectedDescription;

  const whatsappMessage =
    reason === 'pending'
      ? t.pending.whatsappPrefillPending(firstName, email)
      : t.pending.whatsappPrefillRenewal(firstName, email);

  const whatsappUrl = paymentConfig.adminWhatsapp
    ? buildWhatsAppUrl(paymentConfig.adminWhatsapp, whatsappMessage)
    : null;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div
      lang={localeConfig.lang}
      dir={localeConfig.dir}
      className="min-h-screen w-full bg-app-desktop flex justify-center"
    >
      <div className="w-full max-w-[430px] min-h-screen bg-app-bg px-5 py-8 flex flex-col justify-between sm:border-x sm:border-[#E4E4E7]">
        <div className="space-y-5">
          <div className="flex items-center gap-2.5">
            <GraduationCapLogo className="w-7 h-7" />
            <span className="text-[20px] font-bold tracking-tight text-app-ink">
              {t.appName}
            </span>
          </div>

          <div className="rounded-[22px] bg-white border border-app-border p-5 space-y-3">
            <div className="w-11 h-11 rounded-full bg-app-cream text-app-amber flex items-center justify-center">
              <ClockIcon className="w-6 h-6" />
            </div>

            <h1 className="text-[22px] font-bold tracking-tight text-app-ink leading-snug">
              {title}
            </h1>
            <p className="text-sm text-app-muted leading-relaxed">{description}</p>
          </div>

          <div className="rounded-[22px] bg-app-ink text-white p-5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-white/75">
              {t.pending.priceTitle}
            </span>
            <span className="text-[20px] font-bold tracking-tight">
              {paymentConfig.priceLabel || t.pending.notConfiguredValue}
            </span>
          </div>

          <div className="rounded-[22px] bg-white border border-app-border p-5">
            <p className="text-sm text-app-ink leading-relaxed">
              {t.pending.paymentInstructions}
            </p>
          </div>
        </div>

        <div className="pt-6 space-y-2.5">
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] rounded-full bg-app-ink text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition"
            >
              <MessageCircleIcon className="w-4 h-4 text-app-amber" />
              <span>{t.pending.whatsappButton}</span>
            </a>
          ) : (
            <div className="rounded-2xl bg-white border border-app-border p-3 text-center text-xs text-app-muted">
              {t.pending.whatsappButton} — {t.pending.notConfiguredValue}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="w-full min-h-[46px] rounded-full bg-white border border-app-border text-sm font-semibold text-app-ink hover:bg-app-pill transition disabled:opacity-60"
          >
            {refreshing ? t.pending.checkingStatus : t.pending.refreshStatusButton}
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full min-h-[44px] rounded-full text-sm font-semibold text-app-muted hover:text-app-ink flex items-center justify-center gap-2 transition"
          >
            <LogOutIcon className="w-4 h-4" />
            <span>{t.pending.logoutButton}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
