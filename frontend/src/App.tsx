import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { MainWorkspaceCard } from './components/MainWorkspaceCard';
import { MobileBuySheet } from './components/MobileBuySheet';
import { OrderSidebar } from './components/OrderSidebar';
import { TopHeader } from './components/TopHeader';
import { WalletTopUpModal } from './components/WalletTopUpModal';
import { AppProvider, useApp } from './context/AppContext';
import { tr } from './i18n/translations';

function SimFastWorkspace() {
  const { lang, setIsMobileBuyOpen, toasts, dismissToast } = useApp();

  return (
    <div
      dir={lang === 'en' ? 'ltr' : 'rtl'}
      className="min-h-screen bg-[#EDF0F4] dark:bg-[#16202C] text-[#1E293B] dark:text-white pb-10 md:pb-6"
    >
      <TopHeader />

      {/* Mobile Top Blue Brand Banner Card */}
      <div className="md:hidden px-4 pt-3">
        <div className="bg-[#1567C7] text-white rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 shadow-sm">
          <div className="min-w-0">
            <div className="font-bold text-base leading-tight">
              {tr(lang, 'شماره مجازی سیم‌فست', 'SimFast Virtual Numbers')}
            </div>
            <div className="text-xs text-[#E0F2FE] mt-0.5">
              {tr(lang, 'دریافت آنی کد تایید (OTP)', 'Instant SMS Activation & OTP')}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsMobileBuyOpen(true)}
            className="bg-[#B8F2FF] hover:bg-[#9BE9FA] text-[#0F2942] rounded-full px-4 py-2 min-h-[44px] text-xs font-bold tactile-btn flex-shrink-0"
          >
            {tr(lang, 'خرید شماره', 'Buy Number')}
          </button>
        </div>
      </div>

      {/* Desktop Asymmetric 2-Column Container (Sidebar on right in FA/RTL, left in EN/LTR) */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col lg:flex-row items-start gap-5">
        <div className="hidden md:block w-full lg:w-[370px] xl:w-[410px] flex-shrink-0">
          <OrderSidebar />
        </div>

        <main className="flex-1 w-full min-w-0">
          <MainWorkspaceCard />
        </main>
      </div>

      <MobileBuySheet />
      <AuthModal />
      <WalletTopUpModal />

      {/* Toast Notifications */}
      <div
        className="fixed bottom-5 end-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const styles =
            toast.kind === 'success'
              ? 'bg-[#ECFDF5] dark:bg-[#0F2922] border-[#A7F3D0] dark:border-[#047857] text-[#047857] dark:text-[#6EE7B7]'
              : toast.kind === 'error'
                ? 'bg-[#FFF1F2] dark:bg-[#3F1D26] border-[#FECDD3] dark:border-[#9F1239] text-[#BE123C] dark:text-[#FDA4AF]'
                : 'bg-[#EBF4FF] dark:bg-[#19283D] border-[#BFDBFE] dark:border-[#2E4A6F] text-[#1366C9] dark:text-[#93C5FD]';

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto border rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 shadow-sm ${styles}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {toast.kind === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                ) : toast.kind === 'error' ? (
                  <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                ) : (
                  <Info className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                )}
                <span className="break-words">{toast.text}</span>
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex-shrink-0"
                aria-label={tr(lang, 'بستن اعلان', 'Dismiss notification')}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <SimFastWorkspace />
    </AppProvider>
  );
}
