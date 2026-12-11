import type { ServiceCode } from '../types/simfast';

interface ServiceIconProps {
  code: ServiceCode;
  size?: number;
  className?: string;
}

export function ServiceIcon({ code, size = 24, className = '' }: ServiceIconProps) {
  const cls = `flex-shrink-0 ${className}`.trim();

  switch (code) {
    case 'telegram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#229ED9" />
          <path
            d="M17.2 7.4L15.1 17.2c-.16.7-.57.87-1.15.54l-3.18-2.34-1.53 1.48c-.17.17-.31.31-.64.31l.23-3.24 5.89-5.32c.26-.23-.06-.35-.4-.13L7.06 13.08l-3.13-.98c-.68-.21-.69-.68.14-1.01l12.24-4.72c.57-.21 1.07.14.89 1.03z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'whatsapp':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#22C55E" />
          <path
            d="M12.02 5.2a6.73 6.73 0 00-5.84 10.09L5.3 18.6l3.4-.89a6.73 6.73 0 103.32-12.51zm3.74 9.45c-.16.45-.94.86-1.3.91-.34.05-.77.08-1.24-.07-.29-.09-.66-.21-1.13-.41-1.99-.86-3.29-2.88-3.39-3.01-.1-.13-.81-1.08-.81-2.06 0-.98.51-1.46.7-1.66.18-.2.4-.25.54-.25h.39c.12 0 .29-.05.45.34.16.4.55 1.37.6 1.47.05.1.08.22.02.35-.07.13-.1.22-.2.33-.1.12-.21.26-.3.35-.1.1-.2.21-.09.41.12.2.52.86 1.12 1.39.77.69 1.42.9 1.62 1 .2.1.32.08.43-.05.12-.13.5-.58.63-.78.13-.2.27-.17.45-.1.18.07 1.17.55 1.37.65.2.1.33.15.38.23.05.09.05.49-.11.94z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'openai':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#0F766E" />
          <path
            d="M12 6.5a3.2 3.2 0 012.9 1.85 3.2 3.2 0 012.2 4.65 3.2 3.2 0 01-2.1 4.5 3.2 3.2 0 01-6 0 3.2 3.2 0 01-2.1-4.5A3.2 3.2 0 019.1 8.35 3.2 3.2 0 0112 6.5z"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.7"
          />
          <circle cx="12" cy="12" r="2.2" fill="#FFFFFF" />
        </svg>
      );

    case 'google':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="11.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          <path
            d="M18.64 12.2c0-.48-.04-.95-.12-1.4H12v2.65h3.73a3.2 3.2 0 01-1.38 2.1v1.74h2.24c1.31-1.2 2.05-2.98 2.05-5.09z"
            fill="#4285F4"
          />
          <path
            d="M12 18.96c1.87 0 3.44-.62 4.59-1.67l-2.24-1.74c-.62.42-1.42.67-2.35.67-1.8 0-3.33-1.22-3.88-2.86H5.8v1.8A6.95 6.95 0 0012 18.96z"
            fill="#34A853"
          />
          <path
            d="M8.12 13.36a4.16 4.16 0 010-2.72V8.84H5.8a6.95 6.95 0 000 6.32l2.32-1.8z"
            fill="#FBBC05"
          />
          <path
            d="M12 7.78c1.02 0 1.93.35 2.65 1.04l1.99-1.99C15.43 5.71 13.87 5.04 12 5.04A6.95 6.95 0 005.8 8.84l2.32 1.8c.55-1.64 2.08-2.86 3.88-2.86z"
            fill="#EA4335"
          />
        </svg>
      );

    case 'instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#E11D48" />
          <rect
            x="6.5"
            y="6.5"
            width="11"
            height="11"
            rx="3.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          <circle cx="12" cy="12" r="2.6" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="15.3" cy="8.7" r="0.9" fill="#FFFFFF" />
        </svg>
      );

    case 'apple':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#0F172A" />
          <path
            d="M15.4 16.9c-.56.83-1.15 1.65-2.05 1.66-.9.02-1.19-.53-2.21-.53-1.03 0-1.34.52-2.2.55-.88.03-1.55-.89-2.11-1.7C5.67 15.2 4.79 12.15 5.97 10.1c.59-1.02 1.63-1.66 2.77-1.68.86-.01 1.68.58 2.21.58.53 0 1.52-.72 2.56-.61.44.02 1.66.18 2.44 1.33-.06.04-1.46.86-1.44 2.56.02 2.03 1.78 2.71 1.8 2.72-.02.05-.28.97-.91 1.9zM13.5 7.9c.42-.51.7-1.22.63-1.92-.61.03-1.34.4-1.77.91-.38.44-.72 1.16-.63 1.85.68.05 1.35-.33 1.77-.84z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'amazon':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="11.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          <path
            d="M14.3 13.7c-.4.48-.98.76-1.63.76-1.06 0-1.73-.74-1.73-1.82 0-1.32 1.07-2.06 2.66-2.06.24 0 .48.02.7.06v1.1c0 .77-.01 1.4-.4 1.96h.4zm1.9 1.15c-.22-.2-.26-.52-.26-.93v-2.67c0-1.13.08-2.17-.75-2.96-.67-.62-1.76-.84-2.59-.84-1.65 0-3.13.62-3.48 2.38-.03.16.08.25.19.27l1.36.15c.14-.01.24-.14.27-.28.14-.67.7-.99 1.35-.99.37 0 .79.13 1 .45.24.35.21.84.21 1.27v.23c-.96.11-2.22.19-3.13.6-.99.45-1.67 1.31-1.67 2.58 0 1.65 1.04 2.48 2.38 2.48 1.13 0 1.75-.27 2.63-1.15.29.42.39.62.92 1.07.12.06.27.06.38-.03l1.19-1.03c.13-.11.12-.29 0-.4z"
            fill="#0F172A"
          />
          <path d="M6.4 16.9Q12 19.7 17.5 16.5" stroke="#F59E0B" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          <path d="M16.1 15.8l1.7.6-.4 1.6" stroke="#F59E0B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );

    case 'facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#1877F2" />
          <path
            d="M13.6 19v-6.2h2.1l.32-2.4h-2.42V8.86c0-.7.2-1.18 1.2-1.18h1.28V5.52c-.22-.03-.98-.1-1.87-.1-1.85 0-3.12 1.13-3.12 3.2v1.78H9v2.4h2.09V19h2.51z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'discord':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#5865F2" />
          <path
            d="M16.9 7.8a10.4 10.4 0 00-2.6-.8l-.3.6a9.6 9.6 0 00-4 0l-.3-.6a10.4 10.4 0 00-2.6.8C5.4 10.3 5 12.8 5.2 15.2a10.6 10.6 0 003.2 1.6l.6-1a6.6 6.6 0 01-1-.5l.2-.2a7.6 7.6 0 007.6 0l.2.2a6.6 6.6 0 01-1 .5l.6 1a10.6 10.6 0 003.2-1.6c.3-2.8-.5-5.2-1.9-7.4z"
            fill="#FFFFFF"
          />
          <circle cx="9.6" cy="12.5" r="1.25" fill="#5865F2" />
          <circle cx="14.4" cy="12.5" r="1.25" fill="#5865F2" />
        </svg>
      );

    case 'tiktok':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#0F172A" />
          <path
            transform="translate(-0.6, -0.45)"
            d="M13.2 6.2H15.4C15.5 7.9 16.8 9.2 18.6 9.3V11.4C17.4 11.3 16.3 10.9 15.4 10.3V14.6A3.9 3.9 0 1 1 11.5 10.7V12.9A1.7 1.7 0 1 0 13.2 14.6V6.2Z"
            fill="#25F4EE"
          />
          <path
            transform="translate(0.55, 0.45)"
            d="M13.2 6.2H15.4C15.5 7.9 16.8 9.2 18.6 9.3V11.4C17.4 11.3 16.3 10.9 15.4 10.3V14.6A3.9 3.9 0 1 1 11.5 10.7V12.9A1.7 1.7 0 1 0 13.2 14.6V6.2Z"
            fill="#FE2C55"
          />
          <path
            d="M13.2 6.2H15.4C15.5 7.9 16.8 9.2 18.6 9.3V11.4C17.4 11.3 16.3 10.9 15.4 10.3V14.6A3.9 3.9 0 1 1 11.5 10.7V12.9A1.7 1.7 0 1 0 13.2 14.6V6.2Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'microsoft':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="11.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          <rect x="6.4" y="6.4" width="5.1" height="5.1" fill="#F25022" />
          <rect x="12.5" y="6.4" width="5.1" height="5.1" fill="#7FBA00" />
          <rect x="6.4" y="12.5" width="5.1" height="5.1" fill="#00A4EF" />
          <rect x="12.5" y="12.5" width="5.1" height="5.1" fill="#FFB900" />
        </svg>
      );

    case 'spotify':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#1DB954" />
          <path
            d="M6.8 9.4c3.4-1 7.6-.8 10.6.9"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M7.6 12.6c2.8-.8 6.2-.6 8.7.7"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M8.5 15.6c2.2-.6 4.7-.4 6.7.6"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );

    case 'twitter':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#0F172A" />
          <path
            fillRule="evenodd"
            d="M7 6.5h2.8l7.2 11h-2.8L7 6.5zm1.4 1h.9l6.3 9h-.9l-6.3-9z"
            fill="#FFFFFF"
          />
          <path d="M15.8 6.5h1.4l-9 11H6.8l9-11z" fill="#FFFFFF" />
        </svg>
      );

    case 'netflix':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#0F172A" />
          <path d="M7.8 18V6h2.4v12H7.8z" fill="#B91C1C" />
          <path d="M13.8 18V6h2.4v12h-2.4z" fill="#B91C1C" />
          <path d="M7.8 6h2.4l6 12h-2.4L7.8 6z" fill="#EF4444" />
        </svg>
      );

    case 'steam':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#1B2838" />
          <circle cx="14.5" cy="9.5" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
          <circle cx="14.5" cy="9.5" r="1.15" fill="#FFFFFF" />
          <circle cx="9.2" cy="14.8" r="2.2" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
          <path
            d="M5.5 13.1l4.2 1.8M11.6 10.6l-1.9 2.9M14.3 12.5l-3.6 2.1"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'linkedin':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={cls} aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#0A66C2" />
          <rect x="6.4" y="10" width="2.2" height="7.2" rx="0.4" fill="#FFFFFF" />
          <circle cx="7.5" cy="7.6" r="1.3" fill="#FFFFFF" />
          <path
            d="M10.5 10h2.1v1h.04c.3-.56 1.02-1.15 2.1-1.15 2.25 0 2.66 1.48 2.66 3.4v3.95h-2.2v-3.5c0-.83-.02-1.9-1.16-1.9-1.16 0-1.34.9-1.34 1.84v3.56h-2.2V10z"
            fill="#FFFFFF"
          />
        </svg>
      );
  }
}
