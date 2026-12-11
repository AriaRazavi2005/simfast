import { Coins, CreditCard, ShieldCheck, Wallet, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { tr } from '../i18n/translations';
import type { PaymentMethod } from '../types/simfast';
import { formatToman, toLatinDigits, toPersianDigits } from '../utils/format';
import { PriceDisplay } from './PriceDisplay';

const AMOUNT_PRESETS = [50000, 100000, 250000, 500000, 1000000];

export function WalletTopUpModal() {
  const {
    isTopUpModalOpen,
    topUpInitialAmount,
    closeTopUpModal,
    wallet,
    lang,
    currency,
    topUpBalance,
  } = useApp();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [gateway, setGateway] = useState<PaymentMethod>('rial');
  const [amountInput, setAmountInput] = useState<string>('100000');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isTopUpModalOpen) {
      if (topUpInitialAmount && topUpInitialAmount >= 10000) {
        setAmountInput(String(topUpInitialAmount));
      } else {
        setAmountInput('100000');
      }
      setErrorMsg(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isTopUpModalOpen, topUpInitialAmount]);

  const parsedAmount = Number(toLatinDigits(amountInput).replace(/[^\d]/g, '')) || 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 10000 || parsedAmount > 50000000) {
      setErrorMsg(
        tr(
          lang,
          'مبلغ شارژ باید بین ۱۰,۰۰۰ تا ۵۰,۰۰۰,۰۰۰ تومان باشد.',
          'Amount must be between 10,000 and 50,000,000 IRT.',
        ),
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await topUpBalance(parsedAmount, gateway);
      if (ok) {
        closeTopUpModal();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isTopUpModalOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      onCancel={(e) => {
        e.preventDefault();
        closeTopUpModal();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) closeTopUpModal();
      }}
      aria-labelledby="topup-modal-title"
      className="m-auto w-full max-w-md rounded-2xl bg-white dark:bg-[#1E2B3B] text-[#1E293B] dark:text-white border border-[#E2E8F0] dark:border-[#314358] p-0 shadow-2xl backdrop:bg-[#0F172A]/60"
    >
      <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#314358] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-[#EBF4FF] dark:bg-[#253447] text-[#1567C7] dark:text-[#60A5FA] flex items-center justify-center">
            <Wallet className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 id="topup-modal-title" className="text-sm font-bold">
              {tr(lang, 'افزایش موجودی کیف پول', 'Wallet Top-Up')}
            </h2>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'انتخاب درگاه پرداخت و مبلغ شارژ', 'Select payment gateway and deposit amount')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={closeTopUpModal}
          aria-label={tr(lang, 'بستن', 'Close')}
          className="w-9 h-9 rounded-lg bg-[#F1F5F9] dark:bg-[#253447] text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {/* Dual-Pocket Summary */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-3">
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'موجودی قابل برداشت', 'Available Balance')}
            </div>
            <div className="font-bold text-sm text-[#047857] dark:text-[#4ADE80] mt-0.5">
              <PriceDisplay amount={wallet.available_balance} currency={currency} lang={lang} />
            </div>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#E2E8F0] dark:border-[#314358] p-3">
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {tr(lang, 'موجودی بلوکه شده', 'Locked Balance')}
            </div>
            <div className="font-bold text-sm text-[#B45309] dark:text-[#FBBF24] mt-0.5">
              <PriceDisplay amount={wallet.locked_balance} currency={currency} lang={lang} />
            </div>
          </div>
        </div>

        {/* Gateway Selector (MVP: Rial Shetab & Crypto USDT) */}
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
            {tr(lang, 'روش پرداخت', 'Payment Gateway')}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setGateway('rial')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                gateway === 'rial'
                  ? 'border-[#1567C7] bg-[#EBF4FF] dark:bg-[#19283D] text-[#1567C7] dark:text-[#60A5FA]'
                  : 'border-[#E2E8F0] dark:border-[#314358] text-[#475569] dark:text-[#CBD5E1]'
              }`}
            >
              <CreditCard className="w-4 h-4" aria-hidden="true" />
              <span>{tr(lang, 'درگاه ریالی (شتاب)', 'Rial (Shetab)')}</span>
            </button>
            <button
              type="button"
              onClick={() => setGateway('crypto')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                gateway === 'crypto'
                  ? 'border-[#1567C7] bg-[#EBF4FF] dark:bg-[#19283D] text-[#1567C7] dark:text-[#60A5FA]'
                  : 'border-[#E2E8F0] dark:border-[#314358] text-[#475569] dark:text-[#CBD5E1]'
              }`}
            >
              <Coins className="w-4 h-4" aria-hidden="true" />
              <span>{tr(lang, 'تتر (USDT TRC20)', 'Crypto (USDT)')}</span>
            </button>
          </div>
        </div>

        {/* Amount Input + Presets */}
        <div className="space-y-2">
          <label
            htmlFor="topup-amount-input"
            className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
          >
            {tr(lang, 'مبلغ شارژ (تومان)', 'Deposit Amount (IRT)')}
          </label>
          <input
            id="topup-amount-input"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={amountInput}
            onChange={(e) => setAmountInput(toLatinDigits(e.target.value).replace(/[^\d]/g, ''))}
            placeholder="100000"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border border-[#CBD5E1] dark:border-[#3B516E] text-sm font-bold mono-ltr text-[#1E293B] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1567C7]"
          />
          <div className="flex flex-wrap gap-1.5">
            {AMOUNT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountInput(String(preset))}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold num-fa border transition-colors ${
                  parsedAmount === preset
                    ? 'border-[#1567C7] bg-[#EBF4FF] dark:bg-[#19283D] text-[#1567C7] dark:text-[#60A5FA]'
                    : 'border-[#E2E8F0] dark:border-[#314358] text-[#475569] dark:text-[#CBD5E1]'
                }`}
              >
                {lang === 'fa' ? toPersianDigits(formatToman(preset)) : formatToman(preset)}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#253447] px-3 py-2 flex items-center gap-2 text-[11px] text-[#475569] dark:text-[#CBD5E1]">
          <ShieldCheck className="w-4 h-4 text-[#1567C7] flex-shrink-0" aria-hidden="true" />
          <span>
            {tr(
              lang,
              'مبلغ شارژ مستقیماً به جیب قابل برداشت (Available) اضافه و در دفترکل ثبت می‌شود.',
              'Funds credit your Available balance immediately and record a DEPOSIT ledger entry.',
            )}
          </span>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2.5 rounded-xl bg-[#1567C7] hover:bg-[#1257AA] disabled:opacity-60 text-white text-xs font-bold tactile-btn"
        >
          {isSubmitting ? (
            tr(lang, 'در حال پردازش...', 'Processing...')
          ) : (
            <span className="inline-flex items-baseline justify-center gap-1.5">
              <span>{tr(lang, 'پرداخت و شارژ', 'Deposit')}</span>
              <PriceDisplay amount={parsedAmount} currency="toman" lang={lang} unitClassName="opacity-85" />
            </span>
          )}
        </button>
      </form>
    </dialog>
  );
}
