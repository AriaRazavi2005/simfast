import { AppProvider, useApp } from './context/AppContext';
import { API_BASE_URL, USE_MOCK_API } from './services/api';
import { formatNumber } from './utils/format';

function PartOneStatusShell() {
  const { catalog, isCatalogLoading, catalogError, wallet, user } = useApp();

  return (
    <main className="min-h-screen bg-[#EDF0F4] dark:bg-[#16202C] text-[#1E293B] dark:text-white flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#314358] p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#314358] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#1567C7] text-white flex items-center justify-center text-xs font-extrabold mono-ltr">
              SF
            </span>
            <div>
              <h1 className="text-base font-bold">سیم‌فست — پارت ۱ (هسته اصلی فرانت‌اند)</h1>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                زیرساخت تایپ‌ها، ارتباط با API و حافظه مشترک آماده است
              </p>
            </div>
          </div>
          <span className="mono-ltr text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#EBF4FF] dark:bg-[#253447] text-[#1567C7] dark:text-[#60A5FA]">
            {USE_MOCK_API ? 'MOCK MODE' : API_BASE_URL}
          </span>
        </div>

        {isCatalogLoading ? (
          <p className="text-xs text-[#64748B]">در حال بارگذاری کاتالوگ سرویس‌ها...</p>
        ) : catalogError ? (
          <p className="text-xs text-rose-600">{catalogError}</p>
        ) : (
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-3">
              <div className="text-[#64748B] dark:text-[#94A3B8]">سرویس‌ها</div>
              <div className="mono-ltr text-lg font-extrabold text-[#1567C7] mt-1">
                {formatNumber(catalog.services.length)}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-3">
              <div className="text-[#64748B] dark:text-[#94A3B8]">کشورها</div>
              <div className="mono-ltr text-lg font-extrabold text-[#1567C7] mt-1">
                {formatNumber(catalog.countries.length)}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] p-3">
              <div className="text-[#64748B] dark:text-[#94A3B8]">تعرفه‌ها</div>
              <div className="mono-ltr text-lg font-extrabold text-[#047857] mt-1">
                {formatNumber(catalog.offers.length)}
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] px-4 py-3 flex items-center justify-between text-xs">
          <span className="text-[#475569] dark:text-[#CBD5E1]">
            وضعیت کاربر: {user ? user.phone_number : 'مهمان (وارد نشده)'}
          </span>
          <span className="mono-ltr font-bold text-[#047857]">
            {formatNumber(wallet.available_balance)} IRT
          </span>
        </div>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <AppProvider>
      <PartOneStatusShell />
    </AppProvider>
  );
}
