import type { DisplayCurrency, Language } from '../types/simfast';
import { formatToman, toPersianDigits } from '../utils/format';

const USD_DISPLAY_RATE = 65000;

interface PriceDisplayProps {
  amount: number;
  currency: DisplayCurrency;
  lang: Language;
  className?: string;
  unitClassName?: string;
  prefix?: string;
  sign?: '+' | '-';
}

/**
 * Clean Iranian fintech currency display (inspired by Nobitex / Numberland / ZarinPal):
 * - FA + Toman: crisp bold Estedad Persian digits + subtle smaller "تومان" label
 * - EN + Toman: clean tabular digits + subtle IRT suffix
 * - USD mode:   clean $0.00 formatting
 */
export function PriceDisplay({
  amount,
  currency,
  lang,
  className = '',
  unitClassName = 'opacity-70',
  prefix,
  sign,
}: PriceDisplayProps) {
  const safe = Number.isFinite(amount) ? Math.abs(Math.round(amount)) : 0;

  if (currency === 'usd') {
    const usd = safe / USD_DISPLAY_RATE;
    return (
      <span className={`num-fa inline-flex items-baseline gap-1 ${className}`}>
        {prefix && <span className="text-[0.82em] font-normal opacity-75">{prefix}</span>}
        <span dir="ltr" className="tabular-nums">
          {sign ?? ''}${usd.toFixed(2)}
        </span>
      </span>
    );
  }

  const rawNum = formatToman(safe);
  const displayNum = lang === 'fa' ? toPersianDigits(rawNum) : rawNum;

  return (
    <span className={`num-fa inline-flex items-baseline gap-1 ${className}`}>
      {prefix && <span className="text-[0.82em] font-normal opacity-75">{prefix}</span>}
      <span dir="ltr" className="tabular-nums tracking-tight">
        {sign ?? ''}
        {displayNum}
      </span>
      <span className={`text-[0.74em] font-medium ${unitClassName}`}>
        {lang === 'fa' ? 'تومان' : 'IRT'}
      </span>
    </span>
  );
}
