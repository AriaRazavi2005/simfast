import { Globe, LogOut, Moon, Plus, Sun, Wallet as WalletIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MAIN_TAB_LABELS, tr } from '../i18n/translations';
import type { MainTab } from '../types/simfast';
import { formatNumber, formatPriceCompact, formatToman } from '../utils/format';

const SUB_NAV_TABS: MainTab[] = ['workspace', 'prices', 'ledger'];

export function TopHeader() {
  const {
    user,
    wallet,
    catalog,
    theme,
    currency,
    lang,
    mainTab,
    toggleTheme,
    toggleCurrency,
    toggleLang,
    setMainTab,
    openAuthModal,
    openTopUpModal,
    signOut,
  } = useApp();

  const serviceCount = catalog.services.length || 16;

  return (
    <header className="w-full sticky top-0 z-30">
      {/* Top Navy Bar */}
      <div className="bg-[#253852] dark:bg-[#202C3D] text-white border-b border-[#1E2E44] dark:border-[#182230]">
        <div className="max-w-[1440px] mx-auto min-h-14 py-1.5 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          {/* Start side: Brand Mark + Operational Status */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={() => setMainTab('workspace')}
              className="flex items-center gap-2 flex-shrink-0 text-start"
            >
              <span className="w-8 h-8 rounded-lg bg-[#1567C7] flex items-center justify-center text-xs font-extrabold mono-ltr flex-shrink-0 shadow-xs">
                SF
              </span>
              <span className="font-bold text-sm sm:text-base text-white whitespace-nowrap">
                {tr(lang, 'سیم‌فست', 'SimFast')}
              </span>
            </button>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[#E2E8F0] bg-[#19283D]/80 border border-[#3B516E]/70 rounded-full px-3 py-1">
              <span
                className="w-2 h-2 rounded-full bg-[#10B981] flex-shrink-0"
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">
                {tr(
                  lang,
                  `پایداری 99.94% | ${formatNumber(serviceCount)} سرویس فعال`,
                  `99.94% Uptime | ${formatNumber(serviceCount)} Services`,
                )}
              </span>
            </div>
          </div>

          {/* End side: Auth / Dual-Pocket Wallet + Theme + Currency + Language Controls */}
          <div className="flex items-center gap-1 sm:gap-2 justify-end">
            {user ? (
              <>
                {/* Full Dual-Pocket Wallet Pill (sm+) */}
                <div
                  className="hidden sm:flex items-center gap-2.5 bg-[#19283D] dark:bg-[#16202C] border border-[#3B516E] rounded-lg px-3 h-10 text-xs"
                  aria-label={tr(lang, 'وضعیت موجودی کیف پول', 'Wallet balance status')}
                >
                  <WalletIcon className="w-3.5 h-3.5 text-[#93C5FD]" aria-hidden="true" />
                  <div className="flex items-center gap-1">
                    <span className="text-[#CBD5E1]">{tr(lang, 'آزاد:', 'Available:')}</span>
                    <strong
                      id="five-available-balance"
                      className="mono-ltr text-emerald-400 font-bold tabular-nums"
                    >
                      {currency === 'usd'
                        ? formatPriceCompact(wallet.available_balance, 'usd', lang)
                        : formatToman(wallet.available_balance)}
                    </strong>
                    {currency === 'toman' && (
                      <span className="text-[#CBD5E1]">{tr(lang, 'ت', 'IRT')}</span>
                    )}
                  </div>
                  <span className="text-[#64748B]" aria-hidden="true">
                    |
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[#CBD5E1]">{tr(lang, 'بلوکه:', 'Locked:')}</span>
                    <strong
                      id="five-locked-balance"
                      className="mono-ltr text-amber-400 font-bold tabular-nums"
                    >
                      {currency === 'usd'
                        ? formatPriceCompact(wallet.locked_balance, 'usd', lang)
                        : formatToman(wallet.locked_balance)}
                    </strong>
                    {currency === 'toman' && (
                      <span className="text-[#CBD5E1]">{tr(lang, 'ت', 'IRT')}</span>
                    )}
                  </div>
                </div>

                {/* Compact Mobile Balance + Top-Up Pill (< sm) */}
                <button
                  type="button"
                  onClick={() => openTopUpModal()}
                  className="sm:hidden inline-flex items-center gap-1 bg-[#19283D] border border-[#3B516E] rounded-lg px-2 h-9 text-[11px] tactile-btn"
                  aria-label={tr(lang, 'موجودی کیف پول و شارژ', 'Wallet balance and top up')}
                >
                  <WalletIcon className="w-3 h-3 text-[#93C5FD]" aria-hidden="true" />
                  <strong className="mono-ltr text-emerald-400 font-bold tabular-nums">
                    {currency === 'usd'
                      ? formatPriceCompact(wallet.available_balance, 'usd', lang)
                      : formatToman(wallet.available_balance)}
                  </strong>
                  <span className="w-3.5 h-3.5 rounded bg-[#1567C7] text-white flex items-center justify-center">
                    <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openTopUpModal()}
                  className="hidden sm:inline-flex items-center gap-1 whitespace-nowrap flex-shrink-0 bg-[#1567C7] hover:bg-[#1257AA] text-white rounded-lg px-2.5 sm:px-3 h-10 text-xs font-semibold tactile-btn"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tr(lang, 'شارژ', 'Top Up')}</span>
                </button>

                <button
                  type="button"
                  onClick={signOut}
                  className="hidden md:inline-flex items-center gap-1.5 bg-[#364A63] hover:bg-[#435975] text-white rounded-lg px-3 h-10 text-xs font-medium tactile-btn"
                  aria-label={tr(lang, 'خروج از حساب کاربری', 'Sign out')}
                >
                  <span className="mono-ltr text-[11px]">{user.phone_number}</span>
                  <LogOut className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="bg-[#364A63] hover:bg-[#435975] text-white rounded-lg px-2.5 sm:px-4 h-9 sm:h-10 text-xs sm:text-sm font-medium tactile-btn"
                >
                  {tr(lang, 'ورود', 'Sign In')}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="border border-[#94A3B8] hover:bg-white/10 text-white rounded-lg px-2.5 sm:px-4 h-9 sm:h-10 text-xs sm:text-sm font-medium tactile-btn"
                >
                  {tr(lang, 'ثبت نام', 'Register')}
                </button>
              </>
            )}

            {/* Theme Switch Button (Light / Dark) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              aria-label={
                theme === 'dark'
                  ? tr(lang, 'تغییر به تم روشن', 'Switch to light theme')
                  : tr(lang, 'تغییر به تم تیره', 'Switch to dark theme')
              }
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#364A63] hover:bg-[#435975] text-white flex items-center justify-center tactile-btn"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {/* Currency Display Toggle (sm+; available in mobile drawer on <sm) */}
            <button
              type="button"
              onClick={toggleCurrency}
              aria-label={
                currency === 'toman'
                  ? tr(lang, 'نمایش قیمت ها به دلار', 'Display prices in USD')
                  : tr(lang, 'نمایش قیمت ها به تومان', 'Display prices in IRT')
              }
              className="hidden sm:inline-flex items-center justify-center h-10 px-2.5 sm:px-3 rounded-lg bg-[#364A63] hover:bg-[#435975] text-white text-xs font-semibold mono-ltr tactile-btn"
            >
              {currency === 'toman' ? 'IRT' : 'USD $'}
            </button>

            {/* Prominent Language Switcher (FA / EN) */}
            <button
              type="button"
              onClick={toggleLang}
              aria-label={tr(
                lang,
                'تغییر زبان به انگلیسی (EN)',
                'Switch language to Persian (FA)',
              )}
              className="h-9 sm:h-10 px-1.5 sm:px-2 rounded-lg bg-[#19283D] hover:bg-[#1E314A] border border-[#3B516E] text-white text-[11px] font-bold inline-flex items-center gap-1 tactile-btn mono-ltr"
            >
              <Globe className="hidden sm:block w-3.5 h-3.5 text-[#93C5FD]" aria-hidden="true" />
              <span
                className={`px-1 sm:px-1.5 py-0.5 rounded ${
                  lang === 'fa' ? 'bg-[#1567C7] text-white' : 'text-[#CBD5E1]'
                }`}
              >
                FA
              </span>
              <span
                className={`px-1 sm:px-1.5 py-0.5 rounded ${
                  lang === 'en' ? 'bg-[#1567C7] text-white' : 'text-[#CBD5E1]'
                }`}
              >
                EN
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Bar (Desktop & Tablet) */}
      <nav
        aria-label={tr(lang, 'منوی ناوبری ثانویه', 'Primary workspace navigation')}
        className="hidden md:block bg-white dark:bg-[#233142] border-b border-[#E2E8F0] dark:border-[#2E3E52]"
      >
        <div className="max-w-[1440px] mx-auto min-h-12 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 lg:gap-6 overflow-x-auto no-scrollbar">
            {SUB_NAV_TABS.map((tabId) => {
              const active = mainTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setMainTab(tabId)}
                  aria-current={active ? 'page' : undefined}
                  className={`h-12 px-1 text-[13px] lg:text-sm font-medium border-b-2 whitespace-nowrap flex-shrink-0 transition-colors ${
                    active
                      ? 'border-[#1567C7] text-[#1366C9] dark:text-[#4DA3FF] dark:border-[#4DA3FF] font-semibold'
                      : 'border-transparent text-[#1E293B] dark:text-[#CBD5E1] hover:text-[#1366C9] dark:hover:text-[#4DA3FF]'
                  }`}
                >
                  {MAIN_TAB_LABELS[tabId][lang]}
                </button>
              );
            })}
          </div>

          {user && (
            <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#475569] dark:text-[#CBD5E1] flex-shrink-0">
              <span>{tr(lang, 'حساب فعال:', 'Active:')}</span>
              <span className="mono-ltr font-semibold">{user.phone_number}</span>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
