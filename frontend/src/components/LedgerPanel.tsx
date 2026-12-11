import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { TX_TYPE_LABELS, tr } from '../i18n/translations';
import type { TransactionItem, TransactionType } from '../types/simfast';
import {
  formatDateTime,
  normalizePersian,
} from '../utils/format';
import { PriceDisplay } from './PriceDisplay';

type TxFilter = 'ALL' | TransactionType;

const TX_BADGE_STYLES: Record<TransactionType, string> = {
  DEPOSIT:
    'bg-[#ECFDF5] dark:bg-[#0D3326] text-[#047857] dark:text-[#6EE7B7] border border-[#A7F3D0] dark:border-[#10B981]/40',
  HOLD:
    'bg-[#FFFBEB] dark:bg-[#3A2810] text-[#92400E] dark:text-[#FCD34D] border border-[#FDE68A] dark:border-[#92400E]',
  COMMIT:
    'bg-[#EBF4FF] dark:bg-[#19283D] text-[#1366C9] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-[#3B516E]',
  REFUND:
    'bg-[#FFF1F2] dark:bg-[#3F1D26] text-[#BE123C] dark:text-[#FDA4AF] border border-[#FECDD3] dark:border-[#9F1239]',
};

export function LedgerPanel() {
  const {
    user,
    wallet,
    transactions,
    lang,
    currency,
    isHistoryLoading,
    refreshHistory,
    openAuthModal,
    openTopUpModal,
    pushToast,
  } = useApp();

  const [txFilter, setTxFilter] = useState<TxFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTx = useMemo(() => {
    const q = normalizePersian(searchQuery);
    return transactions.filter((tx) => {
      if (txFilter !== 'ALL' && tx.type !== txFilter) return false;
      if (!q) return true;
      const haystack = normalizePersian(
        `${tx.id} ${tx.order_id ?? ''} ${tx.reference_id ?? ''} ${tx.type} ${tx.description}`,
      );
      return haystack.includes(q);
    });
  }, [transactions, txFilter, searchQuery]);

  const totalDeposits = useMemo(
    () => transactions.filter((t) => t.type === 'DEPOSIT').reduce((acc, t) => acc + t.amount, 0),
    [transactions],
  );
  const totalCommitted = useMemo(
    () => transactions.filter((t) => t.type === 'COMMIT').reduce((acc, t) => acc + t.amount, 0),
    [transactions],
  );

  const handleExportCsv = () => {
    if (filteredTx.length === 0) {
      pushToast(tr(lang, 'تراکنشی برای خروجی وجود ندارد', 'No transactions to export'), 'info');
      return;
    }
    const headers = ['ID', 'Type', 'Amount_IRT', 'Order_ID', 'Reference', 'Description', 'Created_At'];
    const escapeCsv = (val: string | number | null | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredTx.map((tx: TransactionItem) =>
      [
        tx.id,
        tx.type,
        tx.amount,
        tx.order_id ?? '',
        tx.reference_id ?? '',
        tx.description,
        tx.created_at,
      ]
        .map(escapeCsv)
        .join(','),
    );
    const csv = `\uFEFF${[headers.join(','), ...rows].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `simfast-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(tr(lang, 'فایل CSV دفترکل دانلود شد', 'Ledger CSV exported'), 'success');
  };

  if (!user) {
    return (
      <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-6 text-center space-y-3">
        <Wallet className="w-8 h-8 text-[#1567C7] dark:text-[#60A5FA] mx-auto" aria-hidden="true" />
        <div className="text-sm font-bold text-[#1E293B] dark:text-white">
          {tr(lang, 'دفترکل مالی و کیف پول اتمی', 'Atomic Wallet & Financial Ledger')}
        </div>
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
          {tr(
            lang,
            'برای مشاهده موجودی قابل برداشت، مبالغ بلوکه شده و تاریخچه کامل تراکنش‌ها وارد حساب کاربری خود شوید.',
            'Sign in to inspect your available/locked pockets and full transaction history.',
          )}
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('login')}
          className="px-4 py-2 rounded-lg bg-[#1567C7] hover:bg-[#1257AA] text-white text-xs font-semibold tactile-btn"
        >
          {tr(lang, 'ورود به حساب کاربری', 'Sign In')}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'جیب قابل برداشت (Available)', 'Available Balance')}
            </div>
            <div className="font-extrabold text-base text-[#047857] dark:text-[#4ADE80] mt-1">
              <PriceDisplay amount={wallet.available_balance} currency={currency} lang={lang} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => openTopUpModal()}
            className="px-2.5 py-1.5 rounded-lg bg-[#1567C7] hover:bg-[#1257AA] text-white text-[11px] font-semibold flex items-center gap-1 tactile-btn"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{tr(lang, 'شارژ', 'Top Up')}</span>
          </button>
        </div>

        <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'جیب بلوکه موقت (Locked)', 'Locked Balance')}
            </div>
            <div className="font-extrabold text-base text-[#B45309] dark:text-[#FBBF24] mt-1">
              <PriceDisplay amount={wallet.locked_balance} currency={currency} lang={lang} />
            </div>
          </div>
          <Lock className="w-5 h-5 text-[#F59E0B] flex-shrink-0" aria-hidden="true" />
        </div>

        <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'مجموع شارژ / هزینه قطعی', 'Total Deposits / Committed')}
            </div>
            <div className="num-fa text-xs font-bold text-[#1E293B] dark:text-white mt-1 flex items-center gap-1.5 flex-wrap">
              <PriceDisplay amount={totalDeposits} currency={currency} lang={lang} sign="+" className="text-[#047857] dark:text-[#4ADE80]" />
              <span className="text-[#94A3B8]">/</span>
              <PriceDisplay amount={totalCommitted} currency={currency} lang={lang} sign="-" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[#64748B] dark:text-[#94A3B8]">
            <ArrowDownLeft className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
            <ArrowUpRight className="w-4 h-4 text-[#1567C7]" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Filters & CSV Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'DEPOSIT', 'HOLD', 'COMMIT', 'REFUND'] as TxFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setTxFilter(f)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                txFilter === f
                  ? 'border-[#1567C7] bg-[#EBF4FF] dark:bg-[#19283D] text-[#1567C7] dark:text-[#60A5FA]'
                  : 'border-[#E2E8F0] dark:border-[#314358] text-[#475569] dark:text-[#CBD5E1]'
              }`}
            >
              {f === 'ALL' ? tr(lang, 'همه', 'All') : f}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search
              className="w-3.5 h-3.5 text-[#64748B] absolute top-1/2 -translate-y-1/2 start-2.5"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(lang, 'جستجو در تراکنش‌ها...', 'Search ledger...')}
              className="w-full ps-8 pe-3 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#3B516E] text-xs text-[#1E293B] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1567C7]"
            />
          </div>

          <button
            type="button"
            onClick={() => void refreshHistory()}
            disabled={isHistoryLoading}
            aria-label={tr(lang, 'بروزرسانی دفترکل', 'Refresh ledger')}
            className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#3B516E] text-[#475569] dark:text-[#CBD5E1] tactile-btn"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isHistoryLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#3B516E] text-xs font-semibold text-[#1E293B] dark:text-white flex items-center gap-1.5 tactile-btn"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      {filteredTx.length === 0 ? (
        <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
          {tr(lang, 'تراکنشی با این فیلتر یافت نشد.', 'No transactions match this filter.')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#314358]">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#F8FAFC] dark:bg-[#253447] text-[#64748B] dark:text-[#94A3B8] border-b border-[#E2E8F0] dark:border-[#314358]">
              <tr>
                <th className="px-3 py-2.5 text-start font-semibold">#</th>
                <th className="px-3 py-2.5 text-start font-semibold">{tr(lang, 'نوع', 'Type')}</th>
                <th className="px-3 py-2.5 text-start font-semibold">{tr(lang, 'مبلغ', 'Amount')}</th>
                <th className="px-3 py-2.5 text-start font-semibold">{tr(lang, 'سفارش / مرجع', 'Order / Ref')}</th>
                <th className="px-3 py-2.5 text-start font-semibold">{tr(lang, 'توضیحات', 'Description')}</th>
                <th className="px-3 py-2.5 text-end font-semibold">{tr(lang, 'تاریخ', 'Date')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#314358] bg-white dark:bg-[#1E2B3B]">
              {filteredTx.map((tx) => {
                const sign: '+' | '-' = tx.type === 'DEPOSIT' || tx.type === 'REFUND' ? '+' : '-';
                const displayDesc =
                  lang === 'en' && /[\u0600-\u06FF]/.test(tx.description)
                    ? `${TX_TYPE_LABELS[tx.type].en}${tx.order_id ? ` (#${tx.order_id})` : ''}`
                    : tx.description;
                return (
                  <tr key={tx.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#253447]/60">
                    <td className="px-3 py-2.5 mono-ltr text-[#64748B] dark:text-[#94A3B8]">
                      #{tx.id}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        title={tr(lang, TX_TYPE_LABELS[tx.type].fa, TX_TYPE_LABELS[tx.type].en)}
                        className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold mono-ltr ${TX_BADGE_STYLES[tx.type]}`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td
                      className={`px-3 py-2.5 font-bold ${
                        sign === '+'
                          ? 'text-[#047857] dark:text-[#4ADE80]'
                          : 'text-[#1E293B] dark:text-white'
                      }`}
                    >
                      <PriceDisplay amount={tx.amount} currency={currency} lang={lang} sign={sign} />
                    </td>
                    <td className="px-3 py-2.5 mono-ltr text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                      {tx.order_id ? `ORD-${tx.order_id}` : tx.reference_id ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[#334155] dark:text-[#CBD5E1]">
                      {displayDesc}
                    </td>
                    <td className="px-3 py-2.5 text-end mono-ltr text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {formatDateTime(tx.created_at, lang)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
