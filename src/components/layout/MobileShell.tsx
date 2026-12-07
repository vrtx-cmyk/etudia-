import type { ReactNode } from 'react';
import { localeConfig } from '../../i18n';

interface MobileShellProps {
  children: ReactNode;
  header?: ReactNode;
  bottomNav?: ReactNode;
}

export function MobileShell({ children, header, bottomNav }: MobileShellProps) {
  return (
    <div
      lang={localeConfig.lang}
      dir={localeConfig.dir}
      className="min-h-screen w-full bg-app-desktop flex justify-center"
    >
      <div className="w-full max-w-[430px] min-w-[320px] min-h-screen bg-app-bg flex flex-col relative sm:border-x sm:border-[#E4E4E7]">
        {header}
        <main className="flex-1 px-5 pt-2 safe-main-bottom">{children}</main>
        {bottomNav}
      </div>
    </div>
  );
}
