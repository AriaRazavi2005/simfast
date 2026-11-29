import type {
  Language,
  MainTab,
  OrderStatus,
  ServiceCategory,
  TransactionType,
} from '../types/simfast';

export function tr(lang: Language, fa: string, en: string): string {
  return lang === 'en' ? en : fa;
}

export const MAIN_TAB_LABELS: Record<MainTab, { fa: string; en: string }> = {
  workspace: { fa: 'میزکار شماره ها', en: 'Activations' },
  prices: { fa: 'جدول تعرفه ها', en: 'Prices' },
  ledger: { fa: 'دفترکل و کیف پول', en: 'Ledger & Wallet' },
};

export const SERVICE_CATEGORY_LABELS: Record<'all' | ServiceCategory, { fa: string; en: string }> = {
  all: { fa: 'همه', en: 'All' },
  messengers: { fa: 'پیام رسان ها', en: 'Messengers' },
  ai_tech: { fa: 'هوش مصنوعی و فناوری', en: 'AI & Tech' },
  shop_media: { fa: 'خرید و رسانه', en: 'Shop & Media' },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, { fa: string; en: string }> = {
  WAITING_FOR_SMS: { fa: 'در انتظار پیامک', en: 'Waiting for SMS' },
  RECEIVED: { fa: 'کد دریافت شد', en: 'Received' },
  CANCELED: { fa: 'لغو و بازگشت وجه', en: 'Canceled (Refunded)' },
  TIMEOUT: { fa: 'منقضی و بازگشت وجه', en: 'Timeout (Refunded)' },
};

export const TX_TYPE_LABELS: Record<TransactionType, { fa: string; en: string }> = {
  DEPOSIT: { fa: 'واریز / شارژ کیف پول', en: 'Deposit / Top-up' },
  HOLD: { fa: 'بلوکه موقت سفارش', en: 'Order Hold' },
  COMMIT: { fa: 'کسر قطعی سفارش', en: 'Order Commit' },
  REFUND: { fa: 'آزادسازی / بازگشت وجه', en: 'Order Refund' },
};
