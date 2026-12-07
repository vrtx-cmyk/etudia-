import { t } from '../../i18n';

export function LoadingState({ message = t.common.loading }: { message?: string }) {
  return (
    <div className="space-y-3 py-4" role="status" aria-live="polite">
      <div className="h-24 rounded-[20px] bg-white border border-app-border animate-pulse" />
      <div className="h-16 rounded-[18px] bg-white border border-app-border animate-pulse" />
      <div className="h-16 rounded-[18px] bg-white border border-app-border animate-pulse" />
      <p className="sr-only">{message}</p>
    </div>
  );
}

export function ErrorState({
  message = t.common.genericError,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="rounded-[18px] bg-white border border-app-border p-5 text-center"
      role="alert"
    >
      <p className="text-sm text-app-ink font-medium">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 min-h-[44px] px-4 rounded-full bg-app-ink text-white text-sm font-medium"
        >
          {t.common.retry}
        </button>
      )}
    </div>
  );
}

export function ConfigMissingState() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-app-desktop px-4">
      <div className="w-full max-w-[390px] rounded-[22px] bg-white border border-app-border p-6 text-center shadow-sm">
        <h1 className="text-lg font-bold tracking-tight text-app-ink">
          {t.common.missingConfigTitle}
        </h1>
        <p className="mt-2 text-sm text-app-muted leading-relaxed">
          {t.common.missingConfigBody}
        </p>
      </div>
    </div>
  );
}
