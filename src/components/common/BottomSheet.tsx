import { useEffect, type ReactNode } from 'react';
import { t } from '../../i18n';
import { XIcon } from '../icons/Icons';

interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function BottomSheet({ open, title, onClose, children }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bottom-sheet-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto rounded-t-[24px] bg-white px-5 pt-3 pb-7 shadow-2xl safe-bottom"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#DCDCE0]" aria-hidden="true" />
        <div className="flex items-center justify-between mb-4">
          <h2
            id="bottom-sheet-title"
            className="text-[19px] font-bold tracking-tight text-app-ink"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-app-muted hover:bg-app-pill hover:text-app-ink transition"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
