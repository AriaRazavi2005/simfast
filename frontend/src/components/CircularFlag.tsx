import type { CountryCode } from '../types/simfast';

interface CircularFlagProps {
  code: CountryCode;
  size?: number;
  className?: string;
}

export function CircularFlag({ code, size = 24, className = '' }: CircularFlagProps) {
  const cls =
    `inline-block rounded-full overflow-hidden border border-slate-300/80 dark:border-slate-600 flex-shrink-0 ${className}`.trim();

  switch (code) {
    case 'us':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect width="24" height="24" fill="#FFFFFF" />
          <rect y="0" width="24" height="3.2" fill="#DC2626" />
          <rect y="6.4" width="24" height="3.2" fill="#DC2626" />
          <rect y="12.8" width="24" height="3.2" fill="#DC2626" />
          <rect y="19.2" width="24" height="3.2" fill="#DC2626" />
          <rect width="12" height="12.8" fill="#1E3A8A" />
          <circle cx="3.5" cy="3.5" r="0.9" fill="#FFFFFF" />
          <circle cx="8" cy="3.5" r="0.9" fill="#FFFFFF" />
          <circle cx="5.7" cy="6.4" r="0.9" fill="#FFFFFF" />
          <circle cx="3.5" cy="9.4" r="0.9" fill="#FFFFFF" />
          <circle cx="8" cy="9.4" r="0.9" fill="#FFFFFF" />
        </svg>
      );

    case 'gb':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect width="24" height="24" fill="#012169" />
          <path d="M0 0 L24 24 M24 0 L0 24" stroke="#FFFFFF" strokeWidth="4.5" />
          <path d="M0 0 L24 24 M24 0 L0 24" stroke="#C8102E" strokeWidth="2.2" />
          <path d="M12 0 V24 M0 12 H24" stroke="#FFFFFF" strokeWidth="6.5" />
          <path d="M12 0 V24 M0 12 H24" stroke="#C8102E" strokeWidth="3.8" />
        </svg>
      );

    case 'ca':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect width="24" height="24" fill="#FFFFFF" />
          <rect x="0" width="5.5" height="24" fill="#DC2626" />
          <rect x="18.5" width="5.5" height="24" fill="#DC2626" />
          <path
            d="M12 5 L13.1 8 L15.4 7.2 L14.7 10.2 L16.7 11.2 L15.9 12.2 L16.3 13.4 L13.8 13.4 L14.1 15.1 L12.4 14.7 L12.4 17.5 L11.6 17.5 L11.6 14.7 L9.9 15.1 L10.2 13.4 L7.7 13.4 L8.1 12.2 L7.3 11.2 L9.3 10.2 L8.6 7.2 L10.9 8 Z"
            fill="#DC2626"
          />
        </svg>
      );

    case 'id':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect y="0" width="24" height="12" fill="#DC2626" />
          <rect y="12" width="24" height="12" fill="#FFFFFF" />
        </svg>
      );

    case 'de':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect y="0" width="24" height="8" fill="#0F172A" />
          <rect y="8" width="24" height="8" fill="#DC2626" />
          <rect y="16" width="24" height="8" fill="#F59E0B" />
        </svg>
      );

    case 'nl':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect y="0" width="24" height="8" fill="#B91C1C" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
          <rect y="16" width="24" height="8" fill="#1D4ED8" />
        </svg>
      );

    case 'fr':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect x="0" width="8" height="24" fill="#1D4ED8" />
          <rect x="8" width="8" height="24" fill="#FFFFFF" />
          <rect x="16" width="8" height="24" fill="#DC2626" />
        </svg>
      );

    case 'tr':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect width="24" height="24" fill="#E11D48" />
          <circle cx="10.4" cy="12" r="5.1" fill="#FFFFFF" />
          <circle cx="11.8" cy="12" r="4.05" fill="#E11D48" />
          <polygon
            points="14.1,12 15.51,11.5 15.55,10 16.46,11.19 17.9,10.77 17.05,12 17.9,13.23 16.46,12.81 15.55,14 15.51,12.5"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'se':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect width="24" height="24" fill="#006AA7" />
          <rect x="0" y="9.6" width="24" height="4.8" fill="#FECC00" />
          <rect x="7.2" y="0" width="4.4" height="24" fill="#FECC00" />
        </svg>
      );

    case 'es':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect y="0" width="24" height="6" fill="#AA151B" />
          <rect y="6" width="24" height="12" fill="#F1BF00" />
          <rect y="18" width="24" height="6" fill="#AA151B" />
          <rect x="6.5" y="9.3" width="3.4" height="5.4" rx="1.1" fill="#AA151B" />
          <rect x="7.4" y="10.4" width="1.6" height="2.4" rx="0.4" fill="#F1BF00" />
        </svg>
      );

    case 'br':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect width="24" height="24" fill="#009C3B" />
          <polygon points="12,3.4 21,12 12,20.6 3,12" fill="#FFDF00" />
          <circle cx="12" cy="12" r="4.4" fill="#002776" />
          <path d="M7.9 11.4 Q12 10.1 16.1 12.7" stroke="#FFFFFF" strokeWidth="1.1" fill="none" />
        </svg>
      );

    case 'in':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <rect y="0" width="24" height="8" fill="#FF9933" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
          <rect y="16" width="24" height="8" fill="#138808" />
          <circle cx="12" cy="12" r="3.1" fill="none" stroke="#1E3A8A" strokeWidth="0.9" />
          <circle cx="12" cy="12" r="0.7" fill="#1E3A8A" />
          <path
            d="M12 8.9 V15.1 M8.9 12 H15.1 M9.8 9.8 L14.2 14.2 M14.2 9.8 L9.8 14.2"
            stroke="#1E3A8A"
            strokeWidth="0.65"
          />
        </svg>
      );
  }
}
