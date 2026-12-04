import { AlertCircle, CheckCircle2, Info, LogOut, ShieldCheck, UserPlus, Wallet as WalletIcon, X } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { TopHeader } from './components/TopHeader';
import { AppProvider, useApp } from './context/AppContext';
import { MAIN_TAB_LABELS, tr } from './i18n/translations';
import { API_BASE_URL, USE_MOCK_API } from './services/api';
import { formatNumber, formatPriceFull } from './utils/format';

function PartTwoWorkspace() {
  const {
    user,
    wallet,
    lang,
    currency,
    mainTab,
    catalog,
    isCatalogLoading,
    catalogError,
    isTopUpModalOpen,
    closeTopUpModal,
    openAuthModal,
    signOut,
    toasts,
    dismissToast,
  } = useApp();

  return (
    <div
      dir={lang === 'en' ? 'ltr' : 'rtl'}
      className="min-h-screen bg-[#EDF0F4] dark:bg-[#16202C] text-[#1E293B] dark:text-white pb-10"
    >
      <TopHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        {/* Header & Auth Identity Card */}
        <section className="rounded-2xl bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#314358] p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#314358] pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#1567C7]/10 text-[#1567C7] dark:text-[#60A5FA] flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-sm sm:text-base font-bold">
                  {tr(lang, 'حساب کاربری و وضعیت کیف پول سیم‌فست', 'SimFast Account & Wallet Status')}
                </h1>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {tr(
                    lang,
                    'مدیریت ورود و خروج، نشست فعال و نمایش آنی موجودی دوجیبی',
                    'Manage sign-in, active session, and real-time dual-pocket wallet balances',
                  )}
                </p>
              </div>
            </div>

            {USE_MOCK_API && (
              <span className="mono-ltr text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#EBF4FF] dark:bg-[#253447] text-[#1567C7] dark:text-[#60A5FA]">
                MOCK MODE
              </span>
            )}
            {!USE_MOCK_API && (
              <span className="mono-ltr text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#ECFDF5] dark:bg-[#0F2922] text-[#047857] dark:text-[#6EE7B7]">
                {API_BASE_URL}
              </span>
            )}
          </div>

          {user ? (
            <div className="rounded-xl bg-[#ECFDF5] dark:bg-[#0F2922] border border-[#A7F3D0] dark:border-[#047857] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-[#047857] dark:text-[#6EE7B7]">
                  <span>{tr(lang, 'حساب کاربری فعال', 'Active Signed-in Account')}</span>
                  <span className="mono-ltr px-2 py-0.5 rounded-full bg-white/70 dark:bg-black/20 text-[11px]">
                    ID #{user.id}
                  </span>
                </div>
                <div className="text-sm font-extrabold mono-ltr text-[#065F46] dark:text-white">
                  {user.phone_number}
                </div>
              </div>

              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#1E2B3B] hover:bg-rose-50 dark:hover:bg-[#3F1D26] border border-[#FECDD3] dark:border-[#9F1239] text-[#BE123C] dark:text-[#FDA4AF] px-3.5 py-2 text-xs font-semibold tactile-btn"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tr(lang, 'خروج از حساب', 'Sign Out')}</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#1E293B] dark:text-white">
                  {tr(lang, 'هنوز وارد حساب کاربری نشده‌اید', 'Not Signed In Yet')}
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {tr(
                    lang,
                    'برای شارژ کیف پول و خرید شماره مجازی، وارد شوید یا حساب جدید بسازید.',
                    'Sign in or create an account to top up your wallet and purchase virtual numbers.',
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="rounded-xl bg-[#1567C7] hover:bg-[#1257AA] text-white px-3.5 py-2 text-xs font-semibold tactile-btn"
                >
                  {tr(lang, 'ورود', 'Sign In')}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#1E2B3B] border border-[#CBD5E1] dark:border-[#3B516E] text-[#1E293B] dark:text-white px-3.5 py-2 text-xs font-semibold tactile-btn"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tr(lang, 'ثبت نام', 'Register')}</span>
                </button>
              </div>
            </div>
          )}

          {isTopUpModalOpen && (
            <div className="rounded-xl bg-[#EBF4FF] dark:bg-[#19283D] border border-[#BFDBFE] dark:border-[#2E4A6F] px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#1366C9] dark:text-[#93C5FD]">
              <div className="flex items-center gap-2">
                <WalletIcon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                <span>
                  {tr(
                    lang,
                    'پنجره شارژ کیف پول (درگاه شتاب و کریپتو) در مرحله بعدی فعال می‌شود.',
                    'Wallet Top-Up modal (Rial & Crypto gateways) will be enabled in the next step.',
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={closeTopUpModal}
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                aria-label={tr(lang, 'بستن پیام', 'Dismiss message')}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        {/* Dual-Pocket Wallet & Catalog Summary Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#314358] p-5 shadow-sm space-y-3">
            <h2 className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'موجودی کیف پول', 'Wallet Balance')}
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-3">
                <div className="text-[#64748B] dark:text-[#94A3B8]">
                  {tr(lang, 'موجودی آزاد', 'Available')}
                </div>
                <div className="mono-ltr text-sm font-extrabold text-[#047857] dark:text-[#6EE7B7] mt-1">
                  {formatPriceFull(wallet.available_balance, currency, lang)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-3">
                <div className="text-[#64748B] dark:text-[#94A3B8]">
                  {tr(lang, 'موجودی بلوکه‌شده', 'Locked')}
                </div>
                <div className="mono-ltr text-sm font-extrabold text-amber-600 dark:text-amber-400 mt-1">
                  {formatPriceFull(wallet.locked_balance, currency, lang)}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#314358] p-5 shadow-sm space-y-3">
            <h2 className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'آمار سرویس‌های فعال', 'Active Service Catalog')}
            </h2>
            {isCatalogLoading ? (
              <p className="text-xs text-[#64748B]">{tr(lang, 'در حال بارگذاری...', 'Loading catalog...')}</p>
            ) : catalogError ? (
              <p className="text-xs text-rose-600">{catalogError}</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-2.5">
                  <div className="text-[#64748B] dark:text-[#94A3B8]">{tr(lang, 'سرویس', 'Services')}</div>
                  <div className="mono-ltr text-base font-extrabold text-[#1567C7] mt-0.5">
                    {formatNumber(catalog.services.length)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-2.5">
                  <div className="text-[#64748B] dark:text-[#94A3B8]">{tr(lang, 'کشور', 'Countries')}</div>
                  <div className="mono-ltr text-base font-extrabold text-[#1567C7] mt-0.5">
                    {formatNumber(catalog.countries.length)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-2.5">
                  <div className="text-[#64748B] dark:text-[#94A3B8]">{tr(lang, 'تعرفه', 'Offers')}</div>
                  <div className="mono-ltr text-base font-extrabold text-[#047857] mt-0.5">
                    {formatNumber(catalog.offers.length)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Active Tab Indicator */}
        <section className="rounded-2xl bg-white dark:bg-[#1E2B3B] border border-dashed border-[#CBD5E1] dark:border-[#3B516E] p-4 text-xs flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'بخش انتخاب‌شده: ', 'Selected Section: ')}
            </span>
            <strong className="text-[#1567C7] dark:text-[#60A5FA]">
              {MAIN_TAB_LABELS[mainTab][lang]}
            </strong>
          </div>
          <span className="text-[#64748B] dark:text-[#94A3B8]">
            {tr(
              lang,
              'پنل خرید شماره، شارژ کیف پول و دریافت آنی پیامک در مرحله بعدی متصل می‌شود.',
              'Virtual number checkout, wallet top-up, and live OTP panel will be connected next.',
            )}
          </span>
        </section>
      </main>

      <AuthModal />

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
      <PartTwoWorkspace />
    </AppProvider>
  );
}
