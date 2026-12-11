import {
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Info,
  MailCheck,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Tag,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { SERVICE_CATEGORY_LABELS, tr } from '../i18n/translations';
import type { CountryCode, ServiceCategory, ServiceCode } from '../types/simfast';
import {
  formatNumber,
  formatPriceFull,
  normalizePersian,
} from '../utils/format';
import { CircularFlag } from './CircularFlag';
import { PriceDisplay } from './PriceDisplay';
import { ServiceIcon } from './ServiceIcon';

type CategoryFilter = 'all' | ServiceCategory;

const CATEGORY_FILTERS: CategoryFilter[] = ['all', 'messengers', 'ai_tech', 'shop_media'];

const SMART_BUY_CAPS = [
  { toman: 35000, tone: 'coral' as const },
  { toman: 45000, tone: 'coral' as const },
  { toman: 60000, tone: 'coral' as const },
  { toman: 80000, tone: 'green' as const },
  { toman: 120000, tone: 'green' as const },
];

interface OrderSidebarProps {
  inBottomSheet?: boolean;
}

export function OrderSidebar({ inBottomSheet = false }: OrderSidebarProps) {
  const {
    user,
    catalog,
    isCatalogLoading,
    catalogError,
    reloadCatalog,
    currency,
    lang,
    favorites,
    isBuyingId,
    toggleFavorite,
    setMainTab,
    openAuthModal,
    openTopUpModal,
    openInfoModal,
    buyOffer,
    setIsMobileBuyOpen,
  } = useApp();

  const [buyMode, setBuyMode] = useState<'manual' | 'smart'>('manual');
  const [selectedService, setSelectedService] = useState<ServiceCode | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<CountryCode | null>(null);
  const [orderSwapped, setOrderSwapped] = useState(false);

  const [serviceCategory, setServiceCategory] = useState<CategoryFilter>('all');
  const [serviceSearch, setServiceSearch] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [showAllServices, setShowAllServices] = useState(false);
  const [showAllCountries, setShowAllCountries] = useState(false);
  const [countrySort, setCountrySort] = useState<'popularity' | 'price' | 'stock'>('popularity');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [showMaxPriceFilter, setShowMaxPriceFilter] = useState(false);

  const [smartMaxPrice, setSmartMaxPrice] = useState<number | null>(null);
  const [smartSearch, setSmartSearch] = useState('');

  const isRtl = lang === 'fa';
  const searchIconPosClass = isRtl ? 'right-3.5' : 'left-3.5';
  const searchInputPadClass = isRtl ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5';
  const badgePosClass = isRtl ? 'right-3.5' : 'left-3.5';

  const matchingServices = useMemo(() => {
    const q = normalizePersian(serviceSearch);
    const items = catalog.services
      .filter((svc) => serviceCategory === 'all' || svc.category === serviceCategory)
      .map((svc) => {
        const matchingOffers = catalog.offers.filter(
          (o) => o.service_code === svc.code && (!selectedCountry || o.country_code === selectedCountry),
        );
        const minPrice =
          matchingOffers.length > 0 ? Math.min(...matchingOffers.map((o) => o.price)) : svc.min_price;
        const stock =
          matchingOffers.length > 0
            ? matchingOffers.reduce((sum, o) => sum + o.stock, 0)
            : svc.total_stock;
        return { ...svc, minPrice, stock };
      })
      .filter((svc) => {
        if (!q) return true;
        return normalizePersian(`${svc.name_fa} ${svc.name_en} ${svc.code}`).includes(q);
      });

    items.sort((a, b) => {
      const aFav = favorites.has(`svc:${a.code}`) ? 1 : 0;
      const bFav = favorites.has(`svc:${b.code}`) ? 1 : 0;
      if (aFav !== bFav) return bFav - aFav;
      return b.popularity - a.popularity;
    });

    return items;
  }, [catalog.offers, catalog.services, favorites, selectedCountry, serviceCategory, serviceSearch]);

  const displayedServices = useMemo(() => {
    const q = normalizePersian(serviceSearch);
    if (!q && serviceCategory === 'all' && !showAllServices) {
      return matchingServices.slice(0, 4);
    }
    return matchingServices;
  }, [matchingServices, serviceCategory, serviceSearch, showAllServices]);

  const matchingCountries = useMemo(() => {
    const q = normalizePersian(countrySearch);
    const items = catalog.countries
      .map((cty) => {
        const matchingOffers = catalog.offers.filter(
          (o) => o.country_code === cty.code && (!selectedService || o.service_code === selectedService),
        );
        const minPrice =
          matchingOffers.length > 0 ? Math.min(...matchingOffers.map((o) => o.price)) : cty.min_price;
        const stock =
          matchingOffers.length > 0
            ? matchingOffers.reduce((sum, o) => sum + o.stock, 0)
            : cty.total_stock;
        return { ...cty, minPrice, stock };
      })
      .filter((cty) => {
        if (!q) return true;
        return normalizePersian(`${cty.name_fa} ${cty.name_en} ${cty.code}`).includes(q);
      });

    items.sort((a, b) => {
      const aFav = favorites.has(`cty:${a.code}`) ? 1 : 0;
      const bFav = favorites.has(`cty:${b.code}`) ? 1 : 0;
      if (aFav !== bFav) return bFav - aFav;
      if (countrySort === 'price') return a.minPrice - b.minPrice;
      if (countrySort === 'stock') return b.stock - a.stock;
      return b.popularity - a.popularity;
    });

    return items;
  }, [catalog.countries, catalog.offers, countrySearch, countrySort, favorites, selectedService]);

  const displayedCountries = useMemo(() => {
    const q = normalizePersian(countrySearch);
    if (!q && !showAllCountries) {
      return matchingCountries.slice(0, 4);
    }
    return matchingCountries;
  }, [countrySearch, matchingCountries, showAllCountries]);

  const operatorOffers = useMemo(() => {
    if (!selectedService || !selectedCountry) return [];
    const cap = Number(maxPriceInput);
    const hasCap = Number.isFinite(cap) && cap > 0;
    return catalog.offers.filter(
      (o) =>
        o.service_code === selectedService &&
        o.country_code === selectedCountry &&
        (!hasCap || o.price <= cap),
    );
  }, [catalog.offers, maxPriceInput, selectedCountry, selectedService]);

  const smartBuyServices = useMemo(() => {
    const q = normalizePersian(smartSearch);
    return catalog.services
      .map((svc) => {
        const matchingOffers = catalog.offers.filter(
          (o) =>
            o.service_code === svc.code &&
            o.stock > 0 &&
            (!smartMaxPrice || o.price <= smartMaxPrice),
        );
        const minPrice =
          matchingOffers.length > 0 ? Math.min(...matchingOffers.map((o) => o.price)) : svc.min_price;
        const bestOffer = [...matchingOffers].sort(
          (a, b) => b.delivery_rate - a.delivery_rate || a.price - b.price,
        )[0];
        return {
          ...svc,
          minPrice,
          eligibleCount: matchingOffers.length,
          bestOffer,
        };
      })
      .filter((svc) => {
        if (svc.eligibleCount === 0) return false;
        if (!q) return true;
        return normalizePersian(`${svc.name_fa} ${svc.name_en} ${svc.code}`).includes(q);
      });
  }, [catalog.offers, catalog.services, smartMaxPrice, smartSearch]);

  const selectedServiceMeta = catalog.services.find((s) => s.code === selectedService) ?? null;
  const selectedCountryMeta = catalog.countries.find((c) => c.code === selectedCountry) ?? null;

  const cycleCountrySort = () => {
    setCountrySort((prev) =>
      prev === 'popularity' ? 'price' : prev === 'price' ? 'stock' : 'popularity',
    );
  };

  const countrySortLabel =
    countrySort === 'popularity'
      ? tr(lang, 'محبوب ترین', 'Popular')
      : countrySort === 'price'
        ? tr(lang, 'ارزان ترین', 'Lowest price')
        : tr(lang, 'بیشترین موجودی', 'Most stock');

  const renderCatalogStateFallback = (emptyText: string) => {
    if (isCatalogLoading && catalog.services.length === 0) {
      return (
        <div className="rounded-xl bg-white dark:bg-[#253447] p-4 text-center text-xs text-[#64748B] dark:text-[#CBD5E1]">
          {tr(lang, 'در حال دریافت فهرست سرویس ها...', 'Loading catalog...')}
        </div>
      );
    }
    if (catalogError && catalog.services.length === 0) {
      return (
        <div className="rounded-xl bg-white dark:bg-[#253447] border border-rose-200 dark:border-rose-800 p-4 text-center space-y-2">
          <div className="text-xs text-[#BE123C] dark:text-rose-300">{catalogError}</div>
          <button
            type="button"
            onClick={() => reloadCatalog()}
            className="px-3 py-1.5 rounded-lg bg-[#1567C7] hover:bg-[#1257AA] text-white text-xs font-semibold tactile-btn"
          >
            {tr(lang, 'تلاش مجدد', 'Retry')}
          </button>
        </div>
      );
    }
    return (
      <div className="rounded-xl bg-white dark:bg-[#253447] p-4 text-center text-xs text-[#64748B] dark:text-[#CBD5E1]">
        {emptyText}
      </div>
    );
  };

  const serviceBlock = (stepNumber: number) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#1E293B] dark:text-white">
          {stepNumber}. {tr(lang, 'انتخاب سرویس', 'Select Service')}
        </h3>
        {stepNumber === 1 && (
          <button
            type="button"
            onClick={() => setOrderSwapped((prev) => !prev)}
            title={tr(lang, 'جابجایی ترتیب انتخاب سرویس و کشور', 'Swap service and country order')}
            aria-label={tr(
              lang,
              'جابجایی ترتیب انتخاب سرویس و کشور',
              'Swap service and country order',
            )}
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#EBF4FF] dark:bg-[#253447] text-[#1366C9] dark:text-[#4DA3FF] hover:bg-[#DBEAFE] flex items-center justify-center tactile-btn"
          >
            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {selectedServiceMeta ? (
        <div className="h-12 rounded-xl bg-white dark:bg-[#253447] px-3 flex items-center justify-between gap-2 five-item-card border border-[#E2E8F0] dark:border-[#314358]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedService(null)}
              aria-label={tr(
                lang,
                `پاک کردن انتخاب ${selectedServiceMeta.name_fa}`,
                `Clear ${selectedServiceMeta.name_en}`,
              )}
              className="w-9 h-9 rounded-full bg-[#EBF4FF] dark:bg-[#192433] text-[#1366C9] dark:text-[#4DA3FF] hover:bg-[#DBEAFE] flex items-center justify-center flex-shrink-0 tactile-btn"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <ServiceIcon code={selectedServiceMeta.code} size={24} />
            <span className="text-sm font-semibold text-[#1366C9] dark:text-[#4DA3FF] truncate">
              {lang === 'en' ? selectedServiceMeta.name_en : selectedServiceMeta.name_fa}
            </span>
          </div>
          <span className="text-xs text-[#64748B] dark:text-[#CBD5E1] flex-shrink-0">
            {tr(lang, 'انتخاب شده', 'Selected')}
          </span>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <label htmlFor="five-service-search" className="visually-hidden">
              {tr(lang, 'جستجوی سرویس یا وب سایت', 'Search service or app')}
            </label>
            <Search
              className={`w-4 h-4 text-[#1778E5] dark:text-[#4DA3FF] absolute ${searchIconPosClass} top-1/2 -translate-y-1/2 pointer-events-none`}
              aria-hidden="true"
            />
            <input
              id="five-service-search"
              type="search"
              value={serviceSearch}
              onChange={(e) => setServiceSearch(e.target.value)}
              placeholder={tr(lang, 'جستجوی سرویس یا اپلیکیشن...', 'Search service or app...')}
              className={`w-full h-11 rounded-full bg-white dark:bg-[#253447] border-[1.5px] border-[#1778E5] dark:border-[#4DA3FF] ${searchInputPadClass} text-xs sm:text-sm text-[#1E293B] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8]`}
            />
          </div>

          {/* Service Category Filter Strip */}
          <div
            role="group"
            aria-label={tr(lang, 'فیلتر دسته بندی سرویس ها', 'Filter services by category')}
            className="flex flex-wrap items-center gap-1.5"
          >
            {CATEGORY_FILTERS.map((cat) => {
              const active = serviceCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setServiceCategory(cat)}
                  className={`px-2.5 py-1.5 min-h-[34px] rounded-lg border text-[11px] font-semibold transition-colors tactile-btn ${
                    active
                      ? 'bg-[#1567C7] border-[#1567C7] text-white'
                      : 'bg-white dark:bg-[#253447] border-[#E2E8F0] dark:border-[#314358] text-[#475569] dark:text-[#CBD5E1] hover:border-[#1567C7] dark:hover:border-[#4DA3FF]'
                  }`}
                >
                  {SERVICE_CATEGORY_LABELS[cat][lang]}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
            {displayedServices.length === 0
              ? renderCatalogStateFallback(tr(lang, 'سرویسی یافت نشد.', 'No services found.'))
              : displayedServices.map((svc) => {
                  const isFav = favorites.has(`svc:${svc.code}`);
                  const svcName = lang === 'en' ? svc.name_en : svc.name_fa;
                  return (
                    <div
                      key={svc.code}
                      className="rounded-xl bg-white dark:bg-[#253447] border border-[#EAECEF] dark:border-[#314358] hover:border-[#1778E5] dark:hover:border-[#4DA3FF] px-3 py-2 flex items-center justify-between gap-2 five-item-card transition-colors"
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(`svc:${svc.code}`)}
                          aria-label={
                            isFav
                              ? tr(lang, `حذف ${svcName} از علاقه مندی ها`, `Remove ${svcName} from favorites`)
                              : tr(lang, `افزودن ${svcName} به علاقه مندی ها`, `Add ${svcName} to favorites`)
                          }
                          aria-pressed={isFav}
                          className="p-1.5 rounded text-[#64748B] dark:text-[#94A3B8] hover:text-[#F59E0B]"
                        >
                          <Star
                            className={`w-4 h-4 ${isFav ? 'fill-[#F59E0B] text-[#F59E0B]' : ''}`}
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedService(svc.code)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-start py-1"
                        >
                          <ServiceIcon code={svc.code} size={24} />
                          <span className="text-sm font-medium text-[#1E293B] dark:text-white truncate">
                            {svcName}
                          </span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedService(svc.code)}
                        className="text-end flex-shrink-0"
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            {tr(lang, 'از', 'from')}
                          </span>
                          <span className="text-xs font-bold text-[#1E293B] dark:text-white bg-[#F1F5F9] dark:bg-[#192433] px-2.5 py-0.5 rounded-full">
                            <PriceDisplay amount={svc.minPrice} currency={currency} lang={lang} />
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80] mt-0.5 tabular-nums">
                          {formatNumber(svc.stock)} {tr(lang, 'شماره', 'pcs')}
                        </div>
                      </button>
                    </div>
                  );
                })}
          </div>

          {!serviceSearch && serviceCategory === 'all' && matchingServices.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllServices((prev) => !prev)}
              className="w-full py-2 min-h-[38px] inline-flex items-center justify-center gap-1 text-xs font-semibold text-[#1366C9] dark:text-[#4DA3FF] hover:underline"
            >
              <span>
                {showAllServices
                  ? tr(lang, 'نمایش کمتر', 'Show less')
                  : tr(
                      lang,
                      `نمایش همه (${formatNumber(matchingServices.length)})`,
                      `Show all (${formatNumber(matchingServices.length)})`,
                    )}
              </span>
              {showAllServices ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );

  const countryBlock = (stepNumber: number) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#1E293B] dark:text-white">
          {stepNumber}. {tr(lang, 'انتخاب کشور', 'Select Country')}
        </h3>
        {stepNumber === 1 && (
          <button
            type="button"
            onClick={() => setOrderSwapped((prev) => !prev)}
            title={tr(lang, 'جابجایی ترتیب انتخاب سرویس و کشور', 'Swap service and country order')}
            aria-label={tr(
              lang,
              'جابجایی ترتیب انتخاب سرویس و کشور',
              'Swap service and country order',
            )}
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#EBF4FF] dark:bg-[#253447] text-[#1366C9] dark:text-[#4DA3FF] hover:bg-[#DBEAFE] flex items-center justify-center tactile-btn"
          >
            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {selectedCountryMeta ? (
        <div className="h-12 rounded-xl bg-white dark:bg-[#253447] px-3 flex items-center justify-between gap-2 five-item-card border border-[#E2E8F0] dark:border-[#314358]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedCountry(null)}
              aria-label={tr(
                lang,
                `پاک کردن انتخاب ${selectedCountryMeta.name_fa}`,
                `Clear ${selectedCountryMeta.name_en}`,
              )}
              className="w-9 h-9 rounded-full bg-[#EBF4FF] dark:bg-[#192433] text-[#1366C9] dark:text-[#4DA3FF] hover:bg-[#DBEAFE] flex items-center justify-center flex-shrink-0 tactile-btn"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <CircularFlag code={selectedCountryMeta.code} size={24} />
            <span className="text-sm font-semibold text-[#1366C9] dark:text-[#4DA3FF] truncate">
              {lang === 'en' ? selectedCountryMeta.name_en : selectedCountryMeta.name_fa}
            </span>
          </div>
          <span className="text-xs text-[#64748B] dark:text-[#CBD5E1] flex-shrink-0">
            {tr(lang, 'انتخاب شده', 'Selected')}
          </span>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <label htmlFor="five-country-search" className="visually-hidden">
                {tr(lang, 'جستجوی کشور', 'Search country')}
              </label>
              <Search
                className={`w-4 h-4 text-[#1778E5] dark:text-[#4DA3FF] absolute ${searchIconPosClass} top-1/2 -translate-y-1/2 pointer-events-none`}
                aria-hidden="true"
              />
              <input
                id="five-country-search"
                type="search"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder={tr(lang, 'جستجوی کشور...', 'Search country...')}
                className={`w-full h-11 rounded-full bg-white dark:bg-[#253447] border-[1.5px] border-[#1778E5] dark:border-[#4DA3FF] ${searchInputPadClass} text-xs sm:text-sm text-[#1E293B] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8]`}
              />
            </div>

            <button
              type="button"
              onClick={cycleCountrySort}
              className="h-11 px-2.5 rounded-full bg-white dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1] inline-flex items-center gap-1 flex-shrink-0 tactile-btn"
              title={tr(lang, 'تغییر مرتب سازی کشورها', 'Change country sort order')}
            >
              <SlidersHorizontal
                className="w-3.5 h-3.5 text-[#1366C9] dark:text-[#4DA3FF]"
                aria-hidden="true"
              />
              <span>{countrySortLabel}</span>
            </button>
          </div>

          <div className="space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
            {displayedCountries.length === 0
              ? renderCatalogStateFallback(tr(lang, 'کشوری یافت نشد.', 'No countries found.'))
              : displayedCountries.map((cty) => {
                  const isFav = favorites.has(`cty:${cty.code}`);
                  const ctyName = lang === 'en' ? cty.name_en : cty.name_fa;
                  return (
                    <div
                      key={cty.code}
                      className="rounded-xl bg-white dark:bg-[#253447] border border-[#EAECEF] dark:border-[#314358] hover:border-[#1778E5] dark:hover:border-[#4DA3FF] px-3 py-2 flex items-center justify-between gap-2 five-item-card transition-colors"
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(`cty:${cty.code}`)}
                          aria-label={
                            isFav
                              ? tr(lang, `حذف ${ctyName} از علاقه مندی`, `Remove ${ctyName} from favorites`)
                              : tr(lang, `افزودن ${ctyName} به علاقه مندی`, `Add ${ctyName} to favorites`)
                          }
                          aria-pressed={isFav}
                          className="p-1.5 rounded text-[#64748B] dark:text-[#94A3B8] hover:text-[#F59E0B]"
                        >
                          <Star
                            className={`w-4 h-4 ${isFav ? 'fill-[#F59E0B] text-[#F59E0B]' : ''}`}
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedCountry(cty.code)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-start py-1"
                        >
                          <CircularFlag code={cty.code} size={24} />
                          <span className="text-sm font-medium text-[#1E293B] dark:text-white truncate">
                            {ctyName}
                          </span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedCountry(cty.code)}
                        className="text-end flex-shrink-0"
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            {tr(lang, 'از', 'from')}
                          </span>
                          <span className="text-xs font-bold text-[#1E293B] dark:text-white bg-[#F1F5F9] dark:bg-[#192433] px-2.5 py-0.5 rounded-full">
                            <PriceDisplay amount={cty.minPrice} currency={currency} lang={lang} />
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80] mt-0.5 tabular-nums">
                          {formatNumber(cty.stock)} {tr(lang, 'شماره', 'pcs')}
                        </div>
                      </button>
                    </div>
                  );
                })}
          </div>

          {!countrySearch && matchingCountries.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllCountries((prev) => !prev)}
              className="w-full py-2 min-h-[38px] inline-flex items-center justify-center gap-1 text-xs font-semibold text-[#1366C9] dark:text-[#4DA3FF] hover:underline"
            >
              <span>
                {showAllCountries
                  ? tr(lang, 'نمایش کمتر', 'Show less')
                  : tr(
                      lang,
                      `نمایش همه (${formatNumber(matchingCountries.length)})`,
                      `Show all (${formatNumber(matchingCountries.length)})`,
                    )}
              </span>
              {showAllCountries ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <aside
      aria-label={tr(lang, 'پنل سفارش و انتخاب شماره', 'Order and number selection panel')}
      className={
        inBottomSheet
          ? 'w-full space-y-4'
          : 'w-full p-4 sm:p-5 space-y-4 bg-[#F5F7FA] dark:bg-[#192433] border border-[#E2E8F0] dark:border-[#2A3B4F] rounded-2xl shadow-xs'
      }
    >
      {/* Signature 5sim Blue Top Brand Banner Card */}
      {!inBottomSheet && (
        <div className="bg-[#1567C7] text-white rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center font-extrabold mono-ltr text-sm flex-shrink-0">
              SF
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base leading-tight truncate">
                {tr(lang, 'شماره مجازی سیم‌فست', 'SimFast Numbers')}
              </div>
              <div className="text-xs text-[#E0F2FE] mt-0.5 truncate">
                {tr(lang, 'دریافت آنی پیامک (OTP)', 'SMS Activation & OTP')}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (user ? openTopUpModal() : openAuthModal('login'))}
            className="bg-white hover:bg-[#F8FAFC] text-[#1366C9] rounded-full px-3.5 py-2 text-xs font-semibold flex-shrink-0 tactile-btn"
          >
            {user ? tr(lang, 'شارژ سریع', 'Quick Top Up') : tr(lang, 'ورود به حساب', 'Sign In')}
          </button>
        </div>
      )}

      {/* Mode Tabs: Manual Buy vs Smart Buy + Info Button */}
      <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#2E3E52] px-1">
        <div
          role="tablist"
          aria-label={tr(lang, 'حالت خرید شماره', 'Purchase mode')}
          className="flex items-center gap-5 sm:gap-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={buyMode === 'manual'}
            onClick={() => setBuyMode('manual')}
            className={`pb-2.5 pt-1 text-sm font-semibold border-b-[3px] transition-colors ${
              buyMode === 'manual'
                ? 'border-[#F58220] text-[#C2410C] dark:text-[#FB923C]'
                : 'border-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#1E293B] dark:hover:text-white'
            }`}
          >
            {tr(lang, 'خرید دستی', 'Manual Buy')}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={buyMode === 'smart'}
            onClick={() => setBuyMode('smart')}
            className={`pb-2.5 pt-1 text-sm font-semibold border-b-[3px] transition-colors inline-flex items-center gap-1.5 ${
              buyMode === 'smart'
                ? 'border-[#F58220] text-[#C2410C] dark:text-[#FB923C]'
                : 'border-transparent text-[#475569] dark:text-[#CBD5E1] hover:text-[#1E293B] dark:hover:text-white'
            }`}
          >
            <span>{tr(lang, 'خرید هوشمند', 'Smart Buy')}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-[#C2410C] text-white text-[9px] font-bold leading-none">
              {tr(lang, 'جدید', 'NEW')}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={openInfoModal}
          aria-label={tr(lang, 'راهنمای خرید دستی و هوشمند', 'Manual and Smart Buy guide')}
          className="w-9 h-9 rounded-lg bg-[#EBF4FF] dark:bg-[#253447] text-[#1366C9] dark:text-[#4DA3FF] hover:bg-[#DBEAFE] flex items-center justify-center mb-1.5 tactile-btn"
        >
          <Info className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Quick Utility Links */}
      <div className="flex items-center justify-between px-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMainTab('prices');
            setIsMobileBuyOpen(false);
          }}
          className="inline-flex items-center gap-1.5 text-[#1366C9] dark:text-[#4DA3FF] hover:underline py-1"
        >
          <Tag className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{tr(lang, 'تعرفه ها و آمار', 'Prices & Stats')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMainTab('ledger');
            setIsMobileBuyOpen(false);
          }}
          className="inline-flex items-center gap-1.5 text-[#1366C9] dark:text-[#4DA3FF] hover:underline py-1"
        >
          <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{tr(lang, 'کیف پول و تراکنش ها', 'Wallet & Ledger')}</span>
        </button>
      </div>

      {buyMode === 'manual' ? (
        <div className="space-y-5">
          {/* Tablet 2-Column Layout for Steps 1 & 2, 1-Column on LG+ Sidebar & Mobile */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4">
            {orderSwapped ? (
              <>
                {countryBlock(1)}
                {serviceBlock(2)}
              </>
            ) : (
              <>
                {serviceBlock(1)}
                {countryBlock(2)}
              </>
            )}
          </div>

          {/* Step 3: Select Operator */}
          {selectedServiceMeta && selectedCountryMeta && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#1E293B] dark:text-white">
                  3. {tr(lang, 'انتخاب اپراتور', 'Select Operator')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowMaxPriceFilter((prev) => !prev)}
                  className="text-xs font-medium text-[#1366C9] dark:text-[#4DA3FF] hover:underline py-1"
                >
                  {showMaxPriceFilter
                    ? tr(lang, 'بستن فیلتر سقف قیمت', 'Close price cap')
                    : tr(lang, 'تنظیم سقف قیمت', 'Set max price')}
                </button>
              </div>

              {showMaxPriceFilter && (
                <div className="rounded-xl bg-white dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-2.5 flex items-center gap-2">
                  <label
                    htmlFor="operator-max-price"
                    className="text-xs text-[#475569] dark:text-[#CBD5E1]"
                  >
                    {tr(lang, 'حداکثر قیمت (تومان):', 'Max price (IRT):')}
                  </label>
                  <input
                    id="operator-max-price"
                    type="number"
                    min={0}
                    step={5000}
                    value={maxPriceInput}
                    onChange={(e) => setMaxPriceInput(e.target.value)}
                    placeholder={tr(lang, 'مثلا 45000', 'e.g. 45000')}
                    className="flex-1 min-w-0 bg-[#F8FAFC] dark:bg-[#192433] border border-[#CBD5E1] dark:border-[#314358] rounded-lg px-2.5 py-1.5 text-xs mono-ltr text-[#1E293B] dark:text-white"
                  />
                </div>
              )}

              {operatorOffers.length === 0 ? (
                <div className="rounded-xl bg-white dark:bg-[#253447] p-4 text-center text-xs text-[#64748B] dark:text-[#CBD5E1]">
                  {tr(lang, 'اپراتوری با این سقف قیمت موجود نیست.', 'No operators available under this price cap.')}
                </div>
              ) : (
                <div className="space-y-3">
                  {operatorOffers.map((offer) => {
                    const isBuying = isBuyingId === offer.id;
                    return (
                      <div
                        key={offer.id}
                        className="relative mt-2 rounded-xl bg-white dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] px-3.5 py-3 flex items-center justify-between gap-2 five-item-card"
                      >
                        {offer.badge && (
                          <span
                            className={`absolute -top-2.5 ${badgePosClass} px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-tight ${
                              offer.badge === 'BEST_RATE'
                                ? 'bg-[#C2F2F8] text-[#0E4D5C]'
                                : 'bg-[#B8F5B3] text-[#14532D]'
                            }`}
                          >
                            {offer.badge === 'BEST_RATE'
                              ? tr(lang, 'بهترین نرخ', 'BEST RATE')
                              : tr(lang, 'کمترین قیمت', 'LOW PRICE')}
                          </span>
                        )}

                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#1E293B] dark:text-white">
                            <span className="mono-ltr inline-block">{offer.operator_name}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-[#475569] dark:text-[#CBD5E1]">
                            <span className="inline-flex items-center gap-1">
                              <MailCheck
                                className="w-3.5 h-3.5 text-[#1366C9] dark:text-[#4DA3FF]"
                                aria-hidden="true"
                              />
                              <span className="tabular-nums font-medium">
                                {formatNumber(offer.delivery_rate)}%
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 flex-shrink-0">
                          <div className="text-end">
                            <div className="text-sm font-extrabold text-[#1E293B] dark:text-white">
                              <PriceDisplay amount={offer.price} currency={currency} lang={lang} />
                            </div>
                            <div className="text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                              {formatNumber(offer.stock)} {tr(lang, 'شماره', 'pcs')}
                            </div>
                          </div>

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
                              `خرید شماره ${offer.operator_name} به قیمت ${formatPriceFull(offer.price, currency, lang)}`,
                              `Buy ${offer.operator_name} number for ${formatPriceFull(offer.price, currency, lang)}`,
                            )}
                            className="w-11 h-11 sm:w-10 sm:h-10 rounded-[10px] bg-[#1567C7] hover:bg-[#1257AA] disabled:opacity-60 text-white flex items-center justify-center tactile-btn flex-shrink-0"
                          >
                            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                            <span className="sr-only">
                              {isBuying ? tr(lang, 'در حال ثبت...', 'Buying...') : tr(lang, 'خرید', 'Buy')}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Any operator auto-selection card */}
                  <div className="rounded-xl bg-white dark:bg-[#253447] border border-dashed border-[#CBD5E1] dark:border-[#3B516E] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1E293B] dark:text-white">
                        {tr(
                          lang,
                          'انتخاب خودکار بهترین اپراتور (Any operator)',
                          'Auto-select best operator (Any)',
                        )}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                        {tr(
                          lang,
                          'تخصیص خودکار از اپراتور با بالاترین نرخ دریافت',
                          'Automatically assigns the highest delivery rate route',
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(isBuyingId)}
                      onClick={() => {
                        const best = [...operatorOffers].sort(
                          (a, b) => b.delivery_rate - a.delivery_rate,
                        )[0];
                        if (best) {
                          buyOffer({
                            offerId: `any-${best.id}`,
                            serviceCode: best.service_code,
                            countryCode: best.country_code,
                            operatorName: 'any',
                            expectedPrice: best.price,
                          });
                        }
                      }}
                      aria-label={tr(
                        lang,
                        'خرید با انتخاب خودکار بهترین اپراتور',
                        'Buy with automatic best operator',
                      )}
                      className="w-11 h-11 sm:w-10 sm:h-10 rounded-[10px] bg-[#1567C7] hover:bg-[#1257AA] disabled:opacity-60 text-white flex items-center justify-center tactile-btn flex-shrink-0"
                    >
                      <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Smart Buy Tab */
        <div className="space-y-4">
          <div className="space-y-2 text-center">
            <div className="text-xs font-semibold text-[#1E293B] dark:text-white">
              {tr(lang, 'حداکثر قیمت قابل پرداخت', 'Maximum price cap')}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {SMART_BUY_CAPS.map((cap) => {
                const active = smartMaxPrice === cap.toman;
                const borderStyle =
                  cap.tone === 'coral'
                    ? active
                      ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239] dark:bg-[#3F1D26] dark:text-rose-200'
                      : 'bg-white dark:bg-[#253447] border-[#F5B7B1] dark:border-[#9B4D54] text-[#1E293B] dark:text-[#CBD5E1]'
                    : active
                      ? 'bg-[#ECFDF5] border-[#15803D] text-[#14532D] dark:bg-[#143326] dark:text-emerald-200'
                      : 'bg-white dark:bg-[#253447] border-[#A9DFBF] dark:border-[#2E6B4E] text-[#1E293B] dark:text-[#CBD5E1]';

                return (
                  <button
                    key={cap.toman}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setSmartMaxPrice((prev) => (prev === cap.toman ? null : cap.toman))
                    }
                    className={`px-2.5 py-1.5 rounded-full border text-[11px] font-semibold tactile-btn ${borderStyle}`}
                  >
                    <PriceDisplay
                      amount={cap.toman}
                      currency={currency}
                      lang={lang}
                      prefix={tr(lang, 'تا', '≤')}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative">
            <label htmlFor="smart-buy-search" className="visually-hidden">
              {tr(lang, 'جستجوی سرویس برای خرید هوشمند', 'Search service for Smart Buy')}
            </label>
            <Search
              className={`w-4 h-4 text-[#1778E5] dark:text-[#4DA3FF] absolute ${searchIconPosClass} top-1/2 -translate-y-1/2 pointer-events-none`}
              aria-hidden="true"
            />
            <input
              id="smart-buy-search"
              type="search"
              value={smartSearch}
              onChange={(e) => setSmartSearch(e.target.value)}
              placeholder={tr(
                lang,
                'انتخاب سریع سرویس برای خرید هوشمند...',
                'Quick select service for Smart Buy...',
              )}
              className={`w-full h-11 rounded-full bg-white dark:bg-[#253447] border-[1.5px] border-[#1778E5] dark:border-[#4DA3FF] ${searchInputPadClass} text-xs sm:text-sm text-[#1E293B] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8]`}
            />
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5">
            {smartBuyServices.length === 0 ? (
              renderCatalogStateFallback(
                tr(
                  lang,
                  'سرویسی در این بازه قیمتی یافت نشد.',
                  'No services matched this price range.',
                ),
              )
            ) : (
              smartBuyServices.map((svc) => {
                const isFav = favorites.has(`svc:${svc.code}`);
                const svcName = lang === 'en' ? svc.name_en : svc.name_fa;
                return (
                  <div
                    key={svc.code}
                    className="rounded-xl bg-white dark:bg-[#253447] border border-[#EAECEF] dark:border-[#314358] px-3 py-2 flex items-center justify-between gap-2 five-item-card"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(`svc:${svc.code}`)}
                        aria-label={
                          isFav
                            ? tr(lang, `حذف ${svcName} از علاقه مندی`, `Remove ${svcName} from favorites`)
                            : tr(lang, `نشان کردن ${svcName}`, `Favorite ${svcName}`)
                        }
                        aria-pressed={isFav}
                        className="p-1.5 rounded text-[#64748B] dark:text-[#94A3B8] hover:text-[#F59E0B]"
                      >
                        <Star
                          className={`w-4 h-4 ${isFav ? 'fill-[#F59E0B] text-[#F59E0B]' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                      <ServiceIcon code={svc.code} size={24} />
                      <span className="text-sm font-medium text-[#1E293B] dark:text-white truncate">
                        {svcName}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs font-bold text-[#1E293B] dark:text-white bg-[#F1F5F9] dark:bg-[#192433] px-2.5 py-1 rounded-full">
                        <PriceDisplay
                          amount={svc.minPrice}
                          currency={currency}
                          lang={lang}
                          prefix={tr(lang, 'از', 'from')}
                        />
                      </span>
                      <button
                        type="button"
                        disabled={!svc.bestOffer || Boolean(isBuyingId)}
                        onClick={() => {
                          if (svc.bestOffer) {
                            buyOffer({
                              catalogId: svc.bestOffer.catalog_id,
                              offerId: `smart-${svc.code}`,
                              serviceCode: svc.code,
                              maxPrice: smartMaxPrice ?? undefined,
                              expectedPrice: svc.bestOffer.price,
                            });
                          }
                        }}
                        aria-label={tr(lang, `خرید هوشمند ${svcName}`, `Smart Buy ${svcName}`)}
                        className="w-11 h-11 sm:w-10 sm:h-10 rounded-[10px] bg-[#1567C7] hover:bg-[#1257AA] disabled:opacity-60 text-white flex items-center justify-center tactile-btn"
                      >
                        <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="rounded-xl bg-white dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-3 text-xs text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
            <div className="font-bold text-[#1E293B] dark:text-white mb-1">
              {tr(lang, 'نحوه عملکرد خرید هوشمند:', 'How Smart Buy works:')}
            </div>
            {tr(
              lang,
              'سیستم به صورت خودکار بالاترین نرخ موفقیت دریافت پیامک را در محدوده سقف قیمت انتخابی شما پیدا و تخصیص می دهد.',
              'Automatically selects and assigns the carrier route with the highest SMS delivery rate within your chosen price cap.',
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
