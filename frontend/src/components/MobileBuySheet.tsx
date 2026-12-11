import { X } from 'lucide-react';
import { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { tr } from '../i18n/translations';
import { OrderSidebar } from './OrderSidebar';

export function MobileBuySheet() {
  const { lang, isMobileBuyOpen, setIsMobileBuyOpen } = useApp();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileBuyOpen) {
        setIsMobileBuyOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileBuyOpen, setIsMobileBuyOpen]);

  if (!isMobileBuyOpen) return null;

  return (
    <div
      className="md:hidden fixed inset-0 z-40 bg-[#0F172A]/60 flex items-end"
      onClick={() => setIsMobileBuyOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-buy-sheet-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[84dvh] bg-[#F5F7FA] dark:bg-[#192433] rounded-t-2xl flex flex-col overflow-hidden pb-6"
      >
        {/* Top Handle & Header matching 5sim mobile Buy drawer */}
        <div className="px-4 pt-2.5 pb-3 border-b border-[#E2E8F0] dark:border-[#2E3E52] bg-white dark:bg-[#1E2B3B]">
          <div className="w-10 h-1 rounded-full bg-[#CBD5E1] dark:bg-[#475569] mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <h2
              id="mobile-buy-sheet-title"
              className="text-sm font-bold text-[#1E293B] dark:text-white"
            >
              {tr(lang, 'خرید شماره مجازی', 'Buy Virtual Number')}
            </h2>
            <button
              type="button"
              onClick={() => setIsMobileBuyOpen(false)}
              aria-label={tr(lang, 'بستن پنل خرید', 'Close purchase panel')}
              className="w-11 h-11 rounded-full bg-[#F1F5F9] dark:bg-[#253447] text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center tactile-btn"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          <OrderSidebar inBottomSheet />
        </div>
      </div>
    </div>
  );
}
