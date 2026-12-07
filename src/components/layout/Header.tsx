import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { GraduationCapLogo, SearchIcon } from '../icons/Icons';

export type AppTab = 'lyoum' | 'devoirs' | 'examens' | 'parametres';

interface HeaderProps {
  activeTab: AppTab;
  onSearchClick: () => void;
}

export function Header({ activeTab, onSearchClick }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const showSearch = activeTab === 'devoirs' || activeTab === 'examens';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 4);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 bg-app-bg px-5 pb-3 safe-top flex items-center justify-between border-b transition-colors ${
        scrolled ? 'border-app-border' : 'border-transparent'
      }`}
    >
      <div className="flex items-center gap-2.5 min-h-[44px]">
        <GraduationCapLogo className="w-7 h-7" />
        <span className="text-[20px] font-bold tracking-tight text-app-ink leading-none">
          {t.appName}
        </span>
      </div>

      {showSearch && (
        <button
          type="button"
          onClick={onSearchClick}
          aria-label={t.nav.search}
          className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-app-ink hover:bg-app-pill active:scale-95 transition"
        >
          <SearchIcon className="w-5 h-5" />
        </button>
      )}
    </header>
  );
}
