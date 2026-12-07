import { t } from '../../i18n';
import {
  BookCheckIcon,
  CalendarIcon,
  HomeIcon,
  PlusIcon,
  SettingsIcon,
} from '../icons/Icons';
import type { AppTab } from './Header';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onQuickAdd: () => void;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  onQuickAdd,
}: BottomNavProps) {
  return (
    <nav
      aria-label={t.nav.ariaLabel}
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-40 bg-white border-t border-app-border px-1.5 pt-1.5 safe-bottom"
    >
      <div className="grid grid-cols-5 items-end">
        <NavButton
          label={t.nav.lyoum}
          active={activeTab === 'lyoum'}
          onClick={() => onSelectTab('lyoum')}
          icon={<HomeIcon className="w-5 h-5" />}
        />

        <NavButton
          label={t.nav.devoirs}
          active={activeTab === 'devoirs'}
          onClick={() => onSelectTab('devoirs')}
          icon={<BookCheckIcon className="w-5 h-5" />}
        />

        <div className="flex justify-center pb-1">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label={t.nav.addTask}
            className="-mt-6 w-[52px] h-[52px] sm:w-14 sm:h-14 rounded-full bg-app-ink text-white shadow-lg shadow-black/20 flex items-center justify-center active:scale-95 transition"
          >
            <PlusIcon className="w-6 h-6" />
          </button>
        </div>

        <NavButton
          label={t.nav.examens}
          active={activeTab === 'examens'}
          onClick={() => onSelectTab('examens')}
          icon={<CalendarIcon className="w-5 h-5" />}
        />

        <NavButton
          label={t.nav.settings}
          active={activeTab === 'parametres'}
          onClick={() => onSelectTab('parametres')}
          icon={<SettingsIcon className="w-5 h-5" />}
        />
      </div>
    </nav>
  );
}

function NavButton({
  label,
  active,
  onClick,
  icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`min-h-[44px] px-0.5 py-1.5 flex flex-col items-center justify-center gap-1 transition ${
        active ? 'text-app-ink font-semibold' : 'text-app-muted font-normal hover:text-app-ink'
      }`}
    >
      {icon}
      <span className="text-[10.5px] sm:text-[11px] leading-none whitespace-nowrap">
        {label}
      </span>
      <span
        className={`h-[2.5px] w-5 rounded-full transition-opacity ${
          active ? 'bg-app-amber opacity-100' : 'opacity-0'
        }`}
      />
    </button>
  );
}
