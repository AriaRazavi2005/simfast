import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Globe,
  Inbox,
  MessageSquare,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useApp } from '../context/AppContext';
import {
  MAIN_TAB_LABELS,
  ORDER_STATUS_LABELS,
  tr,
} from '../i18n/translations';
import type { CountryCode, ServiceCode } from '../types/simfast';
import {
  formatCountdown,
  formatNumber,
  formatTimeFa,
  formatToman,
  normalizePersian,
  toPersianDigits,
} from '../utils/format';
import { CircularFlag } from './CircularFlag';
import { LedgerPanel } from './LedgerPanel';
import { PriceDisplay } from './PriceDisplay';
import { ServiceIcon } from './ServiceIcon';

const PRICES_PAGE_SIZE = 24;

type PriceSort = 'delivery' | 'price_asc' | 'price_desc' | 'stock';

export function MainWorkspaceCard() {
  const {
    user,
    catalog,
    isCatalogLoading,
    catalogError,
    reloadCatalog,
    orders,
    transactions,
    activeOrders,
    activeOrder,
    selectActiveOrder,
    lang,
    currency,
    mainTab,
    setMainTab,
    soundEnabled,
    toggleSound,
    buyError,
    isBuyingId,
    isCancelingOrder,
    isSimulatingReceive,
    clearBuyError,
    openAuthModal,
    openTopUpModal,
    setIsMobileBuyOpen,
    buyOffer,
    simulateReceiveNow,
    cancelActiveOrder,
    clearActiveOrderBanner,
    pushToast,
  } = useApp();

  const [nowTick, setNowTick] = useState(() => Date.now());
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);
  const [ledgerTab, setLedgerTab] = useState<'orders' | 'transactions'>('orders');

  // Prices tab state
  const [priceSearch, setPriceSearch] = useState('');
  const [priceServiceFilter, setPriceServiceFilter] = useState<'all' | ServiceCode>('all');
  const [priceCountryFilter, setPriceCountryFilter] = useState<'all' | CountryCode>('all');
  const [priceSort, setPriceSort] = useState<PriceSort>('delivery');
  const [pricePage, setPricePage] = useState(1);

  const isRtl = lang === 'fa';
  const searchIconPosClass = isRtl ? 'right-3.5' : 'left-3.5';
  const searchInputPadClass = isRtl ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5';

  // Live 1s ticker for active order countdown and rental expiry countdowns
  const hasWaitingOrder = activeOrder?.status === 'WAITING_FOR_SMS';

  useEffect(() => {
    if (!hasWaitingOrder) return;
    setNowTick(Date.now());
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasWaitingOrder]);

  useEffect(() => {
    setPricePage(1);
  }, [priceSearch, priceServiceFilter, priceCountryFilter, priceSort]);

  const remainingSeconds = useMemo(() => {
    if (!activeOrder || activeOrder.status !== 'WAITING_FOR_SMS') return 0;
    return Math.max(0, Math.floor((Date.parse(activeOrder.expires_at) - nowTick) / 1000));
  }, [activeOrder, nowTick]);

  const totalNumbersOnline = useMemo(
    () => catalog.offers.reduce((sum, offer) => sum + offer.stock, 0),
    [catalog.offers],
  );

  const handleCopy = async (text: string, target: string, msgFa: string, msgEn: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      pushToast(tr(lang, msgFa, msgEn), 'success');
      window.setTimeout(() => {
        setCopiedTarget((prev) => (prev === target ? null : prev));
      }, 1500);
    } catch {
      pushToast(
        tr(lang, 'امکان دسترسی به کلیپ‌بورد مرورگر وجود ندارد.', 'Clipboard access is unavailable.'),
        'error',
      );
    }
  };

  const handleLedgerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setLedgerTab((prev) => (prev === 'orders' ? 'transactions' : 'orders'));
    }
  };


  const filteredPriceRows = useMemo(() => {
    const q = normalizePersian(priceSearch);
    const list = catalog.offers.filter((offer) => {
      if (priceServiceFilter !== 'all' && offer.service_code !== priceServiceFilter) return false;
      if (priceCountryFilter !== 'all' && offer.country_code !== priceCountryFilter) return false;
      if (!q) return true;
      const svc = catalog.services.find((s) => s.code === offer.service_code);
      const cty = catalog.countries.find((c) => c.code === offer.country_code);
      const hay = normalizePersian(
        `${svc?.name_fa ?? ''} ${svc?.name_en ?? ''} ${svc?.code ?? ''} ${cty?.name_fa ?? ''} ${cty?.name_en ?? ''} ${cty?.code ?? ''} ${offer.operator_name}`,
      );
      return hay.includes(q);
    });

    list.sort((a, b) => {
      if (priceSort === 'price_asc') return a.price - b.price || b.delivery_rate - a.delivery_rate;
      if (priceSort === 'price_desc') return b.price - a.price || b.delivery_rate - a.delivery_rate;
      if (priceSort === 'stock') return b.stock - a.stock || b.delivery_rate - a.delivery_rate;
      return b.delivery_rate - a.delivery_rate || a.price - b.price;
    });

    return list;
  }, [
    catalog.countries,
    catalog.offers,
    catalog.services,
    priceCountryFilter,
    priceSearch,
    priceServiceFilter,
    priceSort,
  ]);

  const totalPricePages = Math.max(1, Math.ceil(filteredPriceRows.length / PRICES_PAGE_SIZE));
  const safePricePage = Math.min(pricePage, totalPricePages);
  const paginatedPriceRows = useMemo(() => {
    const start = (safePricePage - 1) * PRICES_PAGE_SIZE;
    return filteredPriceRows.slice(start, start + PRICES_PAGE_SIZE);
  }, [filteredPriceRows, safePricePage]);

  const isDelegatedTab = mainTab === 'ledger';

  const pageTitle =
    mainTab === 'workspace'
      ? tr(
          lang,
          'شماره مجازی برای دریافت آنی پیامک (OTP)',
          'Virtual Numbers for Instant SMS Verification (OTP)',
        )
      : MAIN_TAB_LABELS[mainTab][lang];

  const pageSubtitle =
    mainTab === 'workspace'
      ? tr(
          lang,
          'انتخاب سرویس، کشور و اپراتور از پنل کنار صفحه با پشتیبانی از بلوکه اتمیک وجه (Hold) و عودت فوری',
          'Pick a service, country, and carrier route from the sidebar with atomic wallet Hold and instant Refund protection.',
        )
      : mainTab === 'prices'
        ? tr(
            lang,
            `مقایسه زنده نرخ تحویل، موجودی و تعرفه تمام ${formatNumber(catalog.services.length || 16)} سرویس در ${formatNumber(catalog.countries.length || 12)} کشور`,
            `Live carrier pricing, stock availability, and delivery rates across ${formatNumber(catalog.services.length || 16)} services and ${formatNumber(catalog.countries.length || 12)} countries.`,
          )
        : tr(
            lang,
            'مدیریت کیف پول دو جیبی (Available / Locked)، تاریخچه تراکنش‌ها و خروجی CSV',
            'Atomic dual-pocket wallet balances, financial ledger history, and CSV export.',
          );

  return (
    <div className="bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#2A3B4F] rounded-2xl p-4 sm:p-6 space-y-6">
      {/* Page H1 & Mobile Quick Buy CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#2E3E52] pb-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg sm:text-2xl font-bold text-[#1E293B] dark:text-white">
            {pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#CBD5E1] mt-1">
            {pageSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsMobileBuyOpen(true)}
            className="md:hidden bg-[#1567C7] hover:bg-[#1257AA] text-white text-xs font-semibold px-4 py-2.5 min-h-[44px] rounded-xl tactile-btn"
          >
            {tr(lang, 'خرید شماره', 'Buy Number')}
          </button>
        </div>
      </div>

      {/* Inline 400 Insufficient Funds / Order Error Alert */}
      {buyError && (
        <div
          role="alert"
          className="bg-[#FFF1F2] dark:bg-[#3F1D26] border border-[#FECDD3] dark:border-[#9F1239] text-[#BE123C] dark:text-[#FDA4AF] rounded-xl px-4 py-3 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <span className="font-semibold">{buyError.message}</span>
              {buyError.insufficientBalance && buyError.shortageAmount > 0 && (
                <span className="ms-1.5">
                  ({tr(lang, 'کسری:', 'Shortage:')}{' '}
                  <strong className="mono-ltr">{formatToman(buyError.shortageAmount)}</strong>{' '}
                  {tr(lang, 'تومان', 'IRT')})
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {buyError.insufficientBalance && (
              <button
                type="button"
                onClick={() =>
                  openTopUpModal(
                    Math.max(100000, Math.ceil(buyError.shortageAmount / 50000) * 50000),
                  )
                }
                className="bg-[#1567C7] hover:bg-[#1257AA] text-white text-xs font-semibold px-3.5 py-2 min-h-[40px] rounded-lg tactile-btn"
              >
                {tr(lang, 'شارژ فوری کیف پول', 'Top Up Now')}
              </button>
            )}
            <button
              type="button"
              onClick={clearBuyError}
              className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
              aria-label={tr(lang, 'بستن پیام خطا', 'Dismiss error')}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* TAB: WORKSPACE */}
      {mainTab === 'workspace' && (
        <div className="space-y-6">
          <section
            aria-labelledby="five-otp-terminal-heading"
            className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-4 sm:p-5 space-y-4"
          >
            {/* Terminal Top Bar + Sound Toggle + Status */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2
                id="five-otp-terminal-heading"
                className="text-base font-bold text-[#1E293B] dark:text-white flex items-center gap-2"
              >
                <MessageSquare
                  className="w-4 h-4 text-[#1366C9] dark:text-[#60A5FA]"
                  aria-hidden="true"
                />
                <span>{tr(lang, 'پنل فعال دریافت کد پیامک (OTP)', 'Active SMS Terminal')}</span>
              </h2>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  aria-pressed={soundEnabled}
                  onClick={toggleSound}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-white dark:bg-[#1E2B3B] border border-[#CBD5E1] dark:border-[#3B516E] text-xs font-semibold text-[#1E293B] dark:text-white tactile-btn"
                >
                  {soundEnabled ? (
                    <Volume2
                      className="w-3.5 h-3.5 text-[#047857] dark:text-[#4ADE80]"
                      aria-hidden="true"
                    />
                  ) : (
                    <VolumeX
                      className="w-3.5 h-3.5 text-[#475569] dark:text-[#CBD5E1]"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {soundEnabled
                      ? tr(lang, 'صدای اعلان: روشن', 'Sound: On')
                      : tr(lang, 'صدای اعلان: خاموش', 'Sound: Off')}
                  </span>
                </button>

                {!activeOrder ? (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#3B516E] text-[#475569] dark:text-[#CBD5E1]">
                    {tr(lang, 'آماده ثبت سفارش', 'Ready for Order')}
                  </span>
                ) : (
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                      activeOrder.status === 'WAITING_FOR_SMS'
                        ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-[#3A2810] dark:text-[#FCD34D] dark:border-[#92400E]'
                        : activeOrder.status === 'RECEIVED'
                          ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] dark:bg-[#0D3326] dark:text-[#6EE7B7] dark:border-[#10B981]/40'
                          : 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3] dark:bg-[#3F1D26] dark:text-[#FDA4AF] dark:border-[#9F1239]'
                    }`}
                  >
                    {ORDER_STATUS_LABELS[activeOrder.status][lang]}
                  </span>
                )}
              </div>
            </div>

            {/* Multi-Order Concurrent Selector Bar */}
            {activeOrders.length > 0 && (
              <div
                aria-label={tr(lang, 'سفارش های فعال همزمان', 'Concurrent active orders')}
                className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#314358] rounded-xl p-2"
              >
                <span className="text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] px-1.5">
                  {tr(lang, 'خطوط فعال:', 'Active lines:')}{' '}
                  <span className="mono-ltr">
                    {formatNumber(activeOrders.length)} / {formatNumber(5)}
                  </span>
                </span>
                {activeOrders.map((ord) => {
                  const selected = activeOrder?.id === ord.id;
                  const svcName = lang === 'en' ? ord.service_name_en : ord.service_name_fa;
                  const statusDotColor =
                    ord.status === 'WAITING_FOR_SMS' ? 'bg-[#F59E0B]' : 'bg-[#10B981]';
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectActiveOrder(ord.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border text-xs font-semibold transition-colors tactile-btn ${
                        selected
                          ? 'bg-[#1567C7] border-[#1567C7] text-white'
                          : 'bg-[#F8FAFC] dark:bg-[#253447] border-[#E2E8F0] dark:border-[#314358] text-[#1E293B] dark:text-white hover:border-[#1567C7]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          selected ? 'bg-white' : statusDotColor
                        }`}
                        aria-hidden="true"
                      />
                      <CircularFlag code={ord.country_code} size={16} />
                      <span className="mono-ltr">#{ord.id}</span>
                      <span>{svcName}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {!activeOrder ? (
              <div className="rounded-xl bg-white dark:bg-[#1E2B3B] border border-dashed border-[#CBD5E1] dark:border-[#3B516E] p-5 space-y-4">
                {!user && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0] dark:border-[#2E3E52]">
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-[#CBD5E1]">
                      {tr(
                        lang,
                        'برای خرید فوری شماره و دریافت کدهای تایید تک‌مرحله‌ای وارد حساب کاربری خود شوید.',
                        'Sign in to allocate virtual numbers, receive single-SMS OTPs, and manage your atomic wallet.',
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="bg-[#1567C7] hover:bg-[#1257AA] text-white text-xs font-semibold px-4 py-2.5 min-h-[44px] rounded-xl tactile-btn"
                    >
                      {tr(
                        lang,
                        'ورود به حساب (500,000 تومان موجودی)',
                        'Sign In / Quick Account (500,000 IRT)',
                      )}
                    </button>
                  </div>
                )}

                {/* Operational Architecture Strip (purpose-built, non-generic) */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                  <div className="md:col-span-7 rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-4 border border-[#E2E8F0] dark:border-[#314358] space-y-2">
                    <div className="flex items-center gap-2 font-bold text-[#1E293B] dark:text-white">
                      <ShieldCheck
                        className="w-4 h-4 text-[#1366C9] dark:text-[#60A5FA]"
                        aria-hidden="true"
                      />
                      <span>
                        {tr(
                          lang,
                          'چرخه سفارش و بلوکه موقت (Hold / Commit / Refund)',
                          'Order Lifecycle & Atomic Hold Protection',
                        )}
                      </span>
                    </div>
                    <p className="text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                      {tr(
                        lang,
                        'پس از انتخاب سرویس و کشور از پنل خرید، مبلغ سفارش به مدت 15 دقیقه در جیب بلوکه قرار می گیرد. با دریافت کد پیامک تایید، کسر قطعی انجام می شود و در صورت لغو یا انقضا وجه کامل بازمی گردد.',
                        'Selecting an operator holds the price in your Locked pocket for 15:00. Funds commit only when your single-SMS OTP arrives, or refund 100% instantly on cancel or timeout.',
                      )}
                    </p>
                  </div>

                  <div className="md:col-span-5 rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-4 border border-[#E2E8F0] dark:border-[#314358] flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="font-bold text-[#1E293B] dark:text-white">
                        {tr(lang, 'آماده تخصیص خط جدید', 'Ready for New Allocation')}
                      </div>
                      <p className="text-[#475569] dark:text-[#CBD5E1]">
                        {tr(
                          lang,
                          'امکان مدیریت سفارش‌های فعال همزمان و بررسی آنی تراکنش‌های کیف پول.',
                          'Manage concurrent active activations and inspect atomic wallet ledger entries.',
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setMainTab('prices')}
                        className="px-3 py-2 min-h-[38px] rounded-lg bg-white dark:bg-[#1E2B3B] border border-[#CBD5E1] dark:border-[#3B516E] text-[#1366C9] dark:text-[#60A5FA] font-semibold tactile-btn"
                      >
                        {tr(lang, 'مشاهده تعرفه ها', 'Browse Prices')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMainTab('ledger')}
                        className="px-3 py-2 min-h-[38px] rounded-lg bg-white dark:bg-[#1E2B3B] border border-[#CBD5E1] dark:border-[#3B516E] text-[#1E293B] dark:text-white font-semibold tactile-btn"
                      >
                        {tr(lang, 'دفترکل و کیف پول', 'Ledger & Wallet')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#314358] p-4 space-y-4">
                {activeOrder.status === 'WAITING_FOR_SMS' && (
                  <div className="bg-[#FFFBEB] dark:bg-[#3A2810] border border-[#FDE68A] dark:border-[#92400E] text-[#92400E] dark:text-[#FCD34D] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full bg-[#F59E0B] waiting-pulse-bounded flex-shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-semibold">
                        {tr(
                          lang,
                          'در انتظار دریافت پیامک از اپراتور...',
                          'Waiting for incoming SMS from carrier...',
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span
                        id="five-order-countdown"
                        className="mono-ltr font-bold text-sm text-[#92400E] dark:text-[#FCD34D] tabular-nums"
                      >
                        {formatCountdown(remainingSeconds)}
                      </span>
                    </div>
                  </div>
                )}

                {activeOrder.status === 'RECEIVED' && (
                  <div className="bg-[#ECFDF5] dark:bg-[#0D3326] border border-[#A7F3D0] dark:border-[#10B981]/40 text-[#047857] dark:text-[#6EE7B7] rounded-lg px-3.5 py-2.5 text-xs font-semibold flex flex-wrap items-baseline gap-1">
                    <span>{tr(lang, 'کد فعال سازی دریافت شد. مبلغ', 'SMS received. Committed')}</span>
                    <PriceDisplay amount={activeOrder.price} currency={currency} lang={lang} className="font-extrabold" />
                    <span>
                      {tr(
                        lang,
                        'از موجودی بلوکه شده کسر قطعی (COMMIT) گردید.',
                        'from your locked balance (COMMIT).',
                      )}
                    </span>
                  </div>
                )}

                {(activeOrder.status === 'CANCELED' || activeOrder.status === 'TIMEOUT') && (
                  <div className="bg-[#FFF1F2] dark:bg-[#3F1D26] border border-[#FECDD3] dark:border-[#9F1239] text-[#BE123C] dark:text-[#FDA4AF] rounded-lg px-3.5 py-2.5 text-xs font-semibold flex flex-wrap items-baseline gap-1">
                    <span>{tr(lang, 'سفارش لغو شد و مبلغ', 'Order refunded. Amount')}</span>
                    <PriceDisplay amount={activeOrder.price} currency={currency} lang={lang} className="font-extrabold" />
                    <span>
                      {tr(
                        lang,
                        'بلافاصله به موجودی آزاد بازگشت.',
                        'returned immediately to your available balance.',
                      )}
                    </span>
                  </div>
                )}

                {/* Phone Number Row */}
                <div className="bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CircularFlag code={activeOrder.country_code} size={28} />
                    <ServiceIcon code={activeOrder.service_code} size={22} />
                    <div className="min-w-0">
                      <div className="text-xs text-[#475569] dark:text-[#CBD5E1] flex flex-wrap items-center gap-1.5">
                        <span className="mono-ltr font-bold text-[#1366C9] dark:text-[#60A5FA]">
                          #{activeOrder.id}
                        </span>
                        <span>
                          {lang === 'en' ? activeOrder.service_name_en : activeOrder.service_name_fa}
                        </span>
                        <span>
                          ({lang === 'en' ? activeOrder.country_name_en : activeOrder.country_name_fa} /{' '}
                          <span className="mono-ltr">{activeOrder.operator_name}</span>)
                        </span>
                      </div>
                      <div
                        id="five-virtual-phone"
                        className="mono-ltr text-base sm:text-lg font-extrabold text-[#1E293B] dark:text-white mt-0.5 tabular-nums"
                      >
                        {activeOrder.virtual_number}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        activeOrder.virtual_number,
                        'phone',
                        'شماره مجازی کپی شد.',
                        'Virtual number copied.',
                      )
                    }
                    className="inline-flex items-center gap-1.5 bg-white dark:bg-[#1E2B3B] border border-[#CBD5E1] dark:border-[#3B516E] text-[#1E293B] dark:text-white text-xs font-semibold px-3.5 py-2 min-h-[40px] rounded-lg tactile-btn"
                  >
                    {copiedTarget === 'phone' ? (
                      <>
                        <Check
                          className="w-3.5 h-3.5 text-[#047857] dark:text-[#4ADE80]"
                          aria-hidden="true"
                        />
                        <span className="text-[#047857] dark:text-[#4ADE80]">
                          {tr(lang, 'کپی شد!', 'Copied!')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{tr(lang, 'کپی شماره', 'Copy Number')}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Incoming SMS Inbox Bubble List */}
                <div className="bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
                      <Inbox
                        className="w-4 h-4 text-[#1366C9] dark:text-[#60A5FA]"
                        aria-hidden="true"
                      />
                      <span>
                        {tr(lang, 'صندوق پیامک های دریافتی', 'Incoming SMS Inbox')} (
                        <span className="mono-ltr">{formatNumber(activeOrder.messages.length)}</span>)
                      </span>
                    </div>

                    {activeOrder.status === 'WAITING_FOR_SMS' && (
                      <button
                        type="button"
                        disabled={isSimulatingReceive}
                        onClick={() => simulateReceiveNow(activeOrder.id)}
                        className="bg-white dark:bg-[#1E2B3B] border border-[#BFDBFE] dark:border-[#3B516E] text-[#1366C9] dark:text-[#60A5FA] hover:bg-[#EBF4FF] dark:hover:bg-[#19283D] text-xs font-semibold px-3 py-1.5 min-h-[36px] rounded-lg tactile-btn"
                      >
                        {isSimulatingReceive
                          ? tr(lang, 'در حال بررسی شبکه...', 'Checking carrier...')
                          : tr(lang, 'دریافت آنی پیامک', 'Receive SMS Now')}
                      </button>
                    )}
                  </div>

                  {activeOrder.messages.length > 0 ? (
                    <div className="space-y-2.5" aria-live="polite">
                      {activeOrder.messages.map((msg, idx) => {
                        const isLatest = idx === activeOrder.messages.length - 1;
                        const copyId = `otp-${msg.id}`;
                        return (
                          <div
                            key={msg.id}
                            className="rounded-xl bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#314358] p-3.5 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                              <div className="flex items-center gap-2">
                                <span className="mono-ltr font-bold text-[#1E293B] dark:text-white">
                                  {msg.sender}
                                </span>
                                {activeOrder.messages.length > 1 && (
                                  <span className="mono-ltr px-1.5 py-0.5 rounded bg-[#EBF4FF] dark:bg-[#19283D] text-[#1366C9] dark:text-[#93C5FD] text-[10px] font-bold">
                                    SMS #{formatNumber(idx + 1)}
                                    {isLatest ? ` (${tr(lang, 'جدیدترین', 'Latest')})` : ''}
                                  </span>
                                )}
                              </div>
                              <span className="mono-ltr tabular-nums">
                                {formatTimeFa(msg.received_at, lang)}
                              </span>
                            </div>

                            <p
                              dir="ltr"
                              className="text-xs sm:text-sm text-[#1E293B] dark:text-[#F8FAFC] leading-relaxed text-start"
                            >
                              {msg.text}
                            </p>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#2E3E52]">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                                  {tr(lang, 'کد تایید:', 'OTP Code:')}
                                </span>
                                <span
                                  id={isLatest ? 'five-received-otp' : undefined}
                                  className="mono-ltr text-xl font-extrabold text-[#047857] dark:text-[#4ADE80] tracking-widest tabular-nums"
                                >
                                  {msg.code}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    msg.code,
                                    copyId,
                                    'کد فعال سازی کپی شد.',
                                    'OTP code copied.',
                                  )
                                }
                                className="inline-flex items-center gap-1.5 bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold px-3.5 py-2 min-h-[38px] rounded-lg tactile-btn"
                              >
                                {copiedTarget === copyId ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{tr(lang, 'کپی شد!', 'Copied!')}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{tr(lang, 'کپی کد', 'Copy Code')}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : activeOrder.status === 'RECEIVED' && activeOrder.otp_code ? (
                    <div className="rounded-xl bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#314358] p-3.5 flex items-center justify-between gap-3">
                      <div
                        id="five-received-otp"
                        className="mono-ltr text-2xl font-extrabold text-[#047857] dark:text-[#4ADE80] tracking-widest tabular-nums"
                      >
                        {activeOrder.otp_code}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            activeOrder.otp_code ?? '',
                            'otp-fallback',
                            'کد فعال سازی کپی شد.',
                            'OTP code copied.',
                          )
                        }
                        className="inline-flex items-center gap-1.5 bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold px-3.5 py-2 rounded-lg tactile-btn"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{tr(lang, 'کپی کد', 'Copy Code')}</span>
                      </button>
                    </div>
                  ) : activeOrder.status === 'WAITING_FOR_SMS' ? (
                    <div className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                      {tr(
                        lang,
                        'پیامک بلافاصله پس از ارسال از سمت اپراتور در این صندوق ظاهر می شود.',
                        'Incoming carrier messages will appear here automatically as soon as delivered.',
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                      {tr(
                        lang,
                        'کدی برای این سفارش ثبت نشد.',
                        'No verification SMS was received on this activation.',
                      )}
                    </div>
                  )}
                </div>

                {/* Order Action Controls */}
                {activeOrder.status === 'WAITING_FOR_SMS' ? (
                  <button
                    type="button"
                    disabled={isCancelingOrder}
                    onClick={() => cancelActiveOrder(activeOrder.id)}
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold py-2.5 px-4 rounded-xl tactile-btn min-h-[44px]"
                  >
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isCancelingOrder
                        ? tr(lang, 'در حال لغو سفارش...', 'Canceling order...')
                        : tr(lang, 'لغو و عودت آنی وجه', 'Cancel & Refund')}
                    </span>
                  </button>
) : (
                  <button
                    type="button"
                    onClick={clearActiveOrderBanner}
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#1567C7] hover:bg-[#1257AA] text-white text-xs sm:text-sm font-semibold py-2.5 px-4 rounded-xl tactile-btn min-h-[44px]"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>{tr(lang, 'آماده برای خرید جدید', 'Ready for New Order')}</span>
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Live Platform Overview Strip */}
          <section
            aria-label={tr(lang, 'نمای کلی شبکه سیم‌فست', 'Live platform overview')}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] px-4 py-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                  {tr(lang, 'گره های فعال اپراتور', 'Active Carrier Nodes')}
                </div>
                <div className="text-sm font-bold text-[#1E293B] dark:text-white mt-0.5 tabular-nums">
                  {formatNumber(catalog.countries.length || 12)}{' '}
                  {tr(lang, 'کشور', 'Countries')}
                </div>
              </div>
              <Globe className="w-4 h-4 text-[#1366C9] dark:text-[#60A5FA]" aria-hidden="true" />
            </div>

            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] px-4 py-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                  {tr(lang, 'شماره های آماده تحویل', 'Total Numbers Online')}
                </div>
                <div className="num-fa text-sm font-bold text-[#047857] dark:text-[#4ADE80] mt-0.5 tabular-nums">
                  {formatNumber(totalNumbersOnline)}
                </div>
              </div>
              <Phone className="w-4 h-4 text-[#047857] dark:text-[#4ADE80]" aria-hidden="true" />
            </div>

            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] px-4 py-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                  {tr(lang, 'میانگین زمان تحویل', 'Average Delivery Time')}
                </div>
                <div className="num-fa text-sm font-bold text-[#1E293B] dark:text-white mt-0.5 tabular-nums">
                  {tr(lang, '۴.۲ ثانیه', '4.2s')}
                </div>
              </div>
              <Activity className="w-4 h-4 text-[#1366C9] dark:text-[#60A5FA]" aria-hidden="true" />
            </div>
          </section>

          {/* Compact Recent Orders / Financial Ledger Preview */}
          {user && (
            <section
              aria-label={tr(lang, 'گزارش سفارش ها و دفتر کل کیف پول', 'Recent orders and ledger preview')}
              className="rounded-xl border border-[#E2E8F0] dark:border-[#2E3E52] overflow-hidden"
            >
              <div
                role="tablist"
                aria-label={tr(lang, 'تب های سوابق', 'Activity history tabs')}
                className="bg-[#F8FAFC] dark:bg-[#233142] border-b border-[#E2E8F0] dark:border-[#2E3E52] flex text-xs font-semibold"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={ledgerTab === 'orders'}
                  onClick={() => setLedgerTab('orders')}
                  onKeyDown={handleLedgerKeyDown}
                  className={`flex-1 py-2.5 px-3 border-b-2 transition-colors ${
                    ledgerTab === 'orders'
                      ? 'bg-white dark:bg-[#1E2B3B] border-[#F58220] text-[#C2410C] dark:text-[#FB923C]'
                      : 'border-transparent text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  {tr(lang, 'سفارش های اخیر', 'Recent Orders')} (
                  <span className="num-fa">{formatNumber(orders.length)}</span>)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={ledgerTab === 'transactions'}
                  onClick={() => setLedgerTab('transactions')}
                  onKeyDown={handleLedgerKeyDown}
                  className={`flex-1 py-2.5 px-3 border-b-2 transition-colors ${
                    ledgerTab === 'transactions'
                      ? 'bg-white dark:bg-[#1E2B3B] border-[#F58220] text-[#C2410C] dark:text-[#FB923C]'
                      : 'border-transparent text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  {tr(lang, 'دفتر کل تراکنش ها', 'Ledger Preview')} (
                  <span className="num-fa">{formatNumber(transactions.length)}</span>)
                </button>
              </div>

              {ledgerTab === 'orders' ? (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#2E3E52] max-h-64 overflow-y-auto">
                  {orders.length === 0 ? (
                    <div className="p-5 text-center text-xs text-[#475569] dark:text-[#CBD5E1]">
                      {tr(lang, 'هنوز سفارشی ثبت نشده است.', 'No orders placed yet.')}
                    </div>
                  ) : (
                    orders.map((o) => {
                      const canSelect = o.status === 'WAITING_FOR_SMS' || o.status === 'RECEIVED';
                      const statusStyle =
                        o.status === 'RECEIVED'
                          ? 'bg-[#ECFDF5] text-[#047857] dark:bg-[#0D3326] dark:text-[#6EE7B7]'
                          : o.status === 'WAITING_FOR_SMS'
                            ? 'bg-[#FFFBEB] text-[#92400E] dark:bg-[#3A2810] dark:text-[#FCD34D]'
                            : 'bg-[#FFF1F2] text-[#BE123C] dark:bg-[#3F1D26] dark:text-[#FDA4AF]';

                      return (
                        <div
                          key={o.id}
                          className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-[#F8FAFC] dark:hover:bg-[#253447]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CircularFlag code={o.country_code} size={20} />
                            <div className="min-w-0">
                              <div className="font-semibold text-[#1E293B] dark:text-white truncate">
                                <span className="mono-ltr text-[#1366C9] dark:text-[#60A5FA] me-1">
                                  #{o.id}
                                </span>
                                {lang === 'en' ? o.service_name_en : o.service_name_fa} (
                                {lang === 'en' ? o.country_name_en : o.country_name_fa} /{' '}
                                {o.operator_name})
                              </div>
                              <div className="mono-ltr text-[11px] text-[#475569] dark:text-[#CBD5E1] text-start">
                                {o.virtual_number}
                                {o.otp_code ? ` | OTP: ${o.otp_code}` : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            {canSelect && activeOrder?.id !== o.id && (
                              <button
                                type="button"
                                onClick={() => selectActiveOrder(o.id)}
                                className="px-2 py-1 rounded bg-[#EBF4FF] dark:bg-[#19283D] text-[#1366C9] dark:text-[#93C5FD] text-[10px] font-semibold tactile-btn"
                              >
                                {tr(lang, 'نمایش', 'Open')}
                              </button>
                            )}
                            <div className="text-end">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${statusStyle}`}
                              >
                                {ORDER_STATUS_LABELS[o.status][lang]}
                              </span>
                              <div className="font-bold text-[#1E293B] dark:text-white mt-0.5">
                                <PriceDisplay amount={o.price} currency={currency} lang={lang} />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#2E3E52] max-h-64 overflow-y-auto">
                  {transactions.map((tx) => {
                    const credit = tx.type === 'DEPOSIT' || tx.type === 'REFUND';
                    return (
                      <div
                        key={tx.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-[#F8FAFC] dark:hover:bg-[#253447]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`mono-ltr px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                tx.type === 'DEPOSIT'
                                  ? 'bg-[#EBF4FF] text-[#1366C9] dark:bg-[#19283D] dark:text-[#93C5FD]'
                                  : tx.type === 'HOLD'
                                    ? 'bg-[#FFFBEB] text-[#92400E] dark:bg-[#3A2810] dark:text-[#FCD34D]'
                                    : tx.type === 'COMMIT'
                                      ? 'bg-[#ECFDF5] text-[#047857] dark:bg-[#0D3326] dark:text-[#6EE7B7]'
                                      : 'bg-[#FFF1F2] text-[#BE123C] dark:bg-[#3F1D26] dark:text-[#FDA4AF]'
                              }`}
                            >
                              {tx.type}
                            </span>
                            <span className="font-medium text-[#1E293B] dark:text-white truncate">
                              {tx.description}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#475569] dark:text-[#CBD5E1] mt-0.5">
                            <span className="mono-ltr">{tx.reference_id}</span> |{' '}
                            {tr(lang, 'آزاد:', 'Avail:')}{' '}
                            <span className="num-fa">
                              {lang === 'fa' ? toPersianDigits(formatToman(tx.balance_after_available)) : formatToman(tx.balance_after_available)}
                            </span>{' '}
                            | {tr(lang, 'بلوکه:', 'Locked:')}{' '}
                            <span className="num-fa">
                              {lang === 'fa' ? toPersianDigits(formatToman(tx.balance_after_locked)) : formatToman(tx.balance_after_locked)}
                            </span>
                          </div>
                        </div>
                        <div
                          className={`font-bold flex-shrink-0 ${
                            credit
                              ? 'text-[#047857] dark:text-[#4ADE80]'
                              : 'text-[#1E293B] dark:text-white'
                          }`}
                        >
                          <PriceDisplay
                            amount={tx.amount}
                            currency={currency}
                            lang={lang}
                            sign={credit ? '+' : '-'}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div className="p-2.5 bg-[#F8FAFC] dark:bg-[#233142] text-center">
                    <button
                      type="button"
                      onClick={() => setMainTab('ledger')}
                      className="text-xs font-semibold text-[#1366C9] dark:text-[#60A5FA] hover:underline"
                    >
                      {tr(lang, 'مشاهده دفتر کل کامل و خروجی CSV', 'Open Full Ledger & CSV Export')}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB: FULL PRICES TABLE */}
      {mainTab === 'prices' && (
        <div className="space-y-4">
          {/* Search + Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <label htmlFor="prices-table-search" className="visually-hidden">
                {tr(lang, 'جستجو در جدول تعرفه ها', 'Search pricing table')}
              </label>
              <Search
                className={`w-4 h-4 text-[#1778E5] dark:text-[#60A5FA] absolute ${searchIconPosClass} top-1/2 -translate-y-1/2 pointer-events-none`}
                aria-hidden="true"
              />
              <input
                id="prices-table-search"
                type="search"
                value={priceSearch}
                onChange={(e) => setPriceSearch(e.target.value)}
                placeholder={tr(
                  lang,
                  'جستجوی سرویس، کشور یا اپراتور...',
                  'Search service, country, or operator...',
                )}
                className={`w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border-[1.5px] border-[#1778E5] dark:border-[#4DA3FF] ${searchInputPadClass} text-xs text-[#1E293B] dark:text-white`}
              />
            </div>

            <div>
              <label htmlFor="prices-service-filter" className="visually-hidden">
                {tr(lang, 'فیلتر سرویس', 'Filter by service')}
              </label>
              <select
                id="prices-service-filter"
                value={priceServiceFilter}
                onChange={(e) => setPriceServiceFilter(e.target.value as 'all' | ServiceCode)}
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#314358] px-3 text-xs font-medium text-[#1E293B] dark:text-white"
              >
                <option value="all">{tr(lang, 'همه سرویس ها (16)', 'All Services (16)')}</option>
                {catalog.services.map((svc) => (
                  <option key={svc.code} value={svc.code}>
                    {lang === 'en' ? svc.name_en : svc.name_fa}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prices-country-filter" className="visually-hidden">
                {tr(lang, 'فیلتر کشور', 'Filter by country')}
              </label>
              <select
                id="prices-country-filter"
                value={priceCountryFilter}
                onChange={(e) => setPriceCountryFilter(e.target.value as 'all' | CountryCode)}
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#314358] px-3 text-xs font-medium text-[#1E293B] dark:text-white"
              >
                <option value="all">{tr(lang, 'همه کشورها (12)', 'All Countries (12)')}</option>
                {catalog.countries.map((cty) => (
                  <option key={cty.code} value={cty.code}>
                    {lang === 'en' ? cty.name_en : cty.name_fa}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prices-sort-select" className="visually-hidden">
                {tr(lang, 'مرتب سازی جدول قیمت', 'Sort price rows')}
              </label>
              <select
                id="prices-sort-select"
                value={priceSort}
                onChange={(e) => setPriceSort(e.target.value as PriceSort)}
                className="w-full h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#314358] px-3 text-xs font-medium text-[#1E293B] dark:text-white"
              >
                <option value="delivery">
                  {tr(lang, 'بالاترین نرخ تحویل', 'Highest Delivery Rate')}
                </option>
                <option value="price_asc">{tr(lang, 'ارزان ترین قیمت', 'Lowest Price')}</option>
                <option value="price_desc">{tr(lang, 'گران ترین قیمت', 'Highest Price')}</option>
                <option value="stock">{tr(lang, 'بیشترین موجودی', 'Most Stock')}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-[#CBD5E1]">
            <span>
              {tr(lang, 'تعداد پیشنهادهای منطبق:', 'Matching carrier offers:')}{' '}
              <strong className="mono-ltr text-[#1E293B] dark:text-white">
                {formatNumber(filteredPriceRows.length)}
              </strong>
            </span>
            <span className="mono-ltr">
              {tr(lang, 'صفحه', 'Page')} {formatNumber(safePricePage)} /{' '}
              {formatNumber(totalPricePages)}
            </span>
          </div>

          {isCatalogLoading && catalog.offers.length === 0 ? (
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-6 text-center text-xs text-[#475569] dark:text-[#CBD5E1]">
              {tr(lang, 'در حال دریافت جدول تعرفه ها...', 'Loading pricing catalog...')}
            </div>
          ) : catalogError && catalog.offers.length === 0 ? (
            <div className="rounded-xl bg-[#FFF1F2] dark:bg-[#3F1D26] border border-[#FECDD3] dark:border-[#9F1239] p-6 text-center space-y-3">
              <div className="text-xs text-[#BE123C] dark:text-[#FDA4AF]">{catalogError}</div>
              <button
                type="button"
                onClick={() => reloadCatalog()}
                className="px-4 py-2 rounded-lg bg-[#1567C7] text-white text-xs font-semibold tactile-btn"
              >
                {tr(lang, 'تلاش مجدد', 'Retry')}
              </button>
            </div>
          ) : filteredPriceRows.length === 0 ? (
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-6 text-center space-y-3">
              <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                {tr(
                  lang,
                  'هیچ اپراتوری با فیلترهای انتخابی یافت نشد.',
                  'No carrier offers match your current filters.',
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setPriceSearch('');
                  setPriceServiceFilter('all');
                  setPriceCountryFilter('all');
                }}
                className="px-4 py-2 rounded-lg bg-[#1567C7] text-white text-xs font-semibold tactile-btn"
              >
                {tr(lang, 'بازنشانی فیلترها', 'Reset Filters')}
              </button>
            </div>
          ) : (
            <>
              <div
                tabIndex={0}
                role="region"
                aria-label={tr(lang, 'جدول کامل قیمت ها', 'Full pricing and delivery table')}
                className="table-wrapper rounded-xl border border-[#E2E8F0] dark:border-[#2E3E52]"
              >
                <table className="responsive-sim-table w-full text-start border-collapse">
                  <thead className="bg-[#F8FAFC] dark:bg-[#233142] border-b border-[#E2E8F0] dark:border-[#2E3E52] text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                    <tr>
                      <th scope="col" className="py-2.5 px-3 text-start">
                        {tr(lang, 'سرویس', 'Service')}
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-start">
                        {tr(lang, 'کشور', 'Country')}
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-start">
                        {tr(lang, 'اپراتور', 'Operator')}
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-start">
                        {tr(lang, 'نرخ تحویل', 'Delivery Rate')}
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-start">
                        {tr(lang, 'موجودی', 'Stock')}
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-start">
                        {tr(lang, 'قیمت', 'Price')}
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-end">
                        {tr(lang, 'خرید', 'Buy')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2E3E52] text-xs">
                    {paginatedPriceRows.map((offer) => {
                      const svc = catalog.services.find((s) => s.code === offer.service_code);
                      const cty = catalog.countries.find((c) => c.code === offer.country_code);
                      const svcName = lang === 'en' ? svc?.name_en : svc?.name_fa;
                      const ctyName = lang === 'en' ? cty?.name_en : cty?.name_fa;
                      const barColor =
                        offer.delivery_rate >= 94
                          ? 'bg-[#047857] dark:bg-[#34D399]'
                          : offer.delivery_rate >= 88
                            ? 'bg-[#1567C7] dark:bg-[#60A5FA]'
                            : 'bg-[#D97706] dark:bg-[#FBBF24]';

                      return (
                        <tr
                          key={offer.id}
                          className="offer-row hover:bg-[#F8FAFC] dark:hover:bg-[#253447]"
                        >
                          <td data-label={tr(lang, 'سرویس', 'Service')} className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <ServiceIcon code={offer.service_code} size={20} />
                              <span className="font-semibold text-[#1E293B] dark:text-white">
                                {svcName}
                              </span>
                            </div>
                          </td>
                          <td data-label={tr(lang, 'کشور', 'Country')} className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <CircularFlag code={offer.country_code} size={20} />
                              <span className="text-[#1E293B] dark:text-[#CBD5E1]">{ctyName}</span>
                            </div>
                          </td>
                          <td data-label={tr(lang, 'اپراتور', 'Operator')} className="px-3 py-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="mono-ltr font-semibold text-[#1E293B] dark:text-white">
                                {offer.operator_name}
                              </span>
                              {offer.badge && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    offer.badge === 'BEST_RATE'
                                      ? 'bg-[#E0F2FE] text-[#0369A1] dark:bg-[#19283D] dark:text-[#93C5FD]'
                                      : 'bg-[#DCFCE7] text-[#15803D] dark:bg-[#0D3326] dark:text-[#6EE7B7]'
                                  }`}
                                >
                                  {offer.badge === 'BEST_RATE'
                                    ? tr(lang, 'بهترین نرخ', 'BEST')
                                    : tr(lang, 'ارزان ترین', 'LOW')}
                                </span>
                              )}
                            </div>
                          </td>
                          <td
                            data-label={tr(lang, 'نرخ تحویل', 'Delivery Rate')}
                            className="px-3 py-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-[#E2E8F0] dark:bg-[#314358] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${barColor}`}
                                  style={{ width: `${Math.min(100, Math.max(0, offer.delivery_rate))}%` }}
                                />
                              </div>
                              <span className="num-fa font-semibold text-[#1366C9] dark:text-[#60A5FA] tabular-nums">
                                {formatNumber(offer.delivery_rate)}%
                              </span>
                            </div>
                          </td>
                          <td data-label={tr(lang, 'موجودی', 'Stock')} className="px-3 py-2.5">
                            <span className="num-fa text-[#047857] dark:text-[#4ADE80] font-semibold tabular-nums">
                              {formatNumber(offer.stock)} {tr(lang, 'عدد', 'pcs')}
                            </span>
                          </td>
                          <td data-label={tr(lang, 'قیمت', 'Price')} className="px-3 py-2.5">
                            <span className="font-bold text-[#1E293B] dark:text-white">
                              <PriceDisplay amount={offer.price} currency={currency} lang={lang} />
                            </span>
                          </td>
                          <td className="action-cell px-3 py-2.5 text-end">
                            <button
                              type="button"
                              disabled={offer.stock <= 0 || Boolean(isBuyingId)}
                              onClick={() =>
                                buyOffer({
                                  catalogId: offer.catalog_id,
                                  offerId: offer.id,
                                  serviceCode: offer.service_code,
                                  countryCode: offer.country_code,
                                  operatorName: offer.operator_name,
                                  expectedPrice: offer.price,
                                })
                              }
                              aria-label={tr(
                                lang,
                                `خرید ${svcName ?? ''} ${ctyName ?? ''} (${offer.operator_name})`,
                                `Buy ${svcName ?? ''} ${ctyName ?? ''} (${offer.operator_name})`,
                              )}
                              className="w-10 h-10 rounded-lg bg-[#1567C7] hover:bg-[#1257AA] disabled:opacity-50 text-white inline-flex items-center justify-center tactile-btn"
                            >
                              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPricePages > 1 && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    disabled={safePricePage <= 1}
                    onClick={() => setPricePage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 min-h-[40px] rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#3B516E] disabled:opacity-50 text-xs font-semibold text-[#1E293B] dark:text-white tactile-btn"
                  >
                    {tr(lang, 'صفحه قبل', 'Previous')}
                  </button>
                  <span className="num-fa text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                    {formatNumber(safePricePage)} / {formatNumber(totalPricePages)}
                  </span>
                  <button
                    type="button"
                    disabled={safePricePage >= totalPricePages}
                    onClick={() => setPricePage((p) => Math.min(totalPricePages, p + 1))}
                    className="px-4 py-2 min-h-[40px] rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#3B516E] disabled:opacity-50 text-xs font-semibold text-[#1E293B] dark:text-white tactile-btn"
                  >
                    {tr(lang, 'صفحه بعد', 'Next')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB: LEDGER & WALLET */}
      {isDelegatedTab && <LedgerPanel />}
    </div>
  );
}
