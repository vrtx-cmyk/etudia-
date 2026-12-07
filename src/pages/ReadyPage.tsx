import { t } from '../i18n';
import { CheckIcon } from '../components/icons/Icons';

interface ReadyPageProps {
  onBackHome: () => void;
}

export function ReadyPage({ onBackHome }: ReadyPageProps) {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <div
        aria-hidden="true"
        className="w-24 h-24 rounded-full bg-app-ink text-white flex items-center justify-center shadow-lg shadow-black/15"
      >
        <CheckIcon className="w-11 h-11" />
      </div>

      <h1 className="mt-7 text-[28px] font-bold tracking-tight text-app-ink leading-tight">
        {t.ready.title}
      </h1>
      <p className="mt-2.5 text-sm text-app-muted max-w-[260px] leading-relaxed">
        {t.ready.description}
      </p>

      <button
        type="button"
        onClick={onBackHome}
        className="mt-8 w-full max-w-[280px] min-h-[48px] rounded-full bg-app-ink text-white text-sm font-semibold active:scale-[0.99] transition"
      >
        {t.ready.backHome}
      </button>
    </div>
  );
}
