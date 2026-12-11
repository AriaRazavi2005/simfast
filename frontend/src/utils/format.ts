import type { DisplayCurrency, Language } from '../types/simfast';

const USD_DISPLAY_RATE = 65000;

export function toLatinDigits(value: string | number): string {
  return String(value)
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'] as const;

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatNumber(val: number, sep: ',' | ' ' = ','): string {
  const safe = Number.isFinite(val) ? val : 0;
  const formatted = Number.isInteger(safe)
    ? Math.abs(safe).toLocaleString('en-US')
    : Math.abs(safe).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const withSep = sep === ' ' ? formatted.replace(/,/g, ' ') : formatted;
  return safe < 0 ? `-${withSep}` : withSep;
}

export function formatToman(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return safe.toLocaleString('en-US');
}

export function formatTomanSigned(amount: number, sign: '+' | '-'): string {
  const safe = Number.isFinite(amount) ? Math.abs(Math.round(amount)) : 0;
  return `${sign}${safe.toLocaleString('en-US')}`;
}

export function formatPriceCompact(
  amountToman: number,
  currency: DisplayCurrency,
  lang: Language = 'fa',
): string {
  if (currency === 'usd') {
    const usd = (Number.isFinite(amountToman) ? Math.max(0, amountToman) : 0) / USD_DISPLAY_RATE;
    return `$${usd.toFixed(2)}`;
  }
  return lang === 'en' ? `${formatToman(amountToman)} IRT` : `${formatToman(amountToman)} ت`;
}

export function formatPriceFull(
  amountToman: number,
  currency: DisplayCurrency,
  lang: Language = 'fa',
): string {
  if (currency === 'usd') {
    const usd = (Number.isFinite(amountToman) ? Math.max(0, amountToman) : 0) / USD_DISPLAY_RATE;
    return `$${usd.toFixed(2)}`;
  }
  return lang === 'en' ? `${formatToman(amountToman)} IRT` : `${formatToman(amountToman)} تومان`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimeFa(iso: string, _lang?: Language): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return toLatinDigits(
      new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).format(d),
    );
  } catch {
    return '';
  }
}

export function formatDateTime(iso: string, _lang: Language = 'fa'): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return toLatinDigits(
      new Intl.DateTimeFormat('en-GB', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(d),
    );
  } catch {
    return '';
  }
}

export function normalizePersian(input: string): string {
  return toLatinDigits(input)
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
}
