export type Language = 'fa' | 'en';
export type ThemeMode = 'light' | 'dark';
export type DisplayCurrency = 'toman' | 'usd';

export type MainTab = 'workspace' | 'prices' | 'ledger';
export type SidebarMode = 'smart' | 'manual';

export type ServiceCategory = 'messengers' | 'ai_tech' | 'shop_media';

export type OrderStatus = 'WAITING_FOR_SMS' | 'RECEIVED' | 'CANCELED' | 'TIMEOUT';
export type TransactionType = 'DEPOSIT' | 'HOLD' | 'COMMIT' | 'REFUND';
export type PaymentMethod = 'rial' | 'crypto';

export type InfoModalTopic = 'architecture' | 'refund' | 'terms' | null;

export class ApiError extends Error {
  status: number;
  detail: string;
  error_code?: string;

  constructor(status: number, detail: string, error_code?: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.error_code = error_code;
  }
}

export type ServiceCode =
  | 'telegram'
  | 'whatsapp'
  | 'openai'
  | 'google'
  | 'instagram'
  | 'apple'
  | 'amazon'
  | 'facebook'
  | 'discord'
  | 'tiktok'
  | 'microsoft'
  | 'spotify'
  | 'twitter'
  | 'netflix'
  | 'steam'
  | 'linkedin';

export type CountryCode =
  | 'us'
  | 'gb'
  | 'ca'
  | 'id'
  | 'de'
  | 'nl'
  | 'fr'
  | 'tr'
  | 'se'
  | 'es'
  | 'br'
  | 'in';

export interface User {
  id: number;
  phone_number: string;
  role: 'user' | 'admin';
  full_name?: string;
  is_demo?: boolean;
}

export interface WalletState {
  available_balance: number;
  locked_balance: number;
  updated_at?: string;
}

export interface SmsMessage {
  id: string;
  sender: string;
  code: string;
  text: string;
  received_at: string;
}

export interface OrderItem {
  id: number;
  catalog_id?: number;
  service_code: ServiceCode;
  service_name_fa: string;
  service_name_en: string;
  country_code: CountryCode;
  country_name_fa: string;
  country_name_en: string;
  operator_name: string;
  virtual_number: string;
  otp_code: string | null;
  messages: SmsMessage[];
  price: number;
  status: OrderStatus;
  created_at: string;
  expires_at: string;
}

export interface TransactionItem {
  id: number;
  user_phone?: string;
  type: TransactionType;
  amount: number;
  order_id: number | null;
  reference_id: string;
  description: string;
  balance_after_available: number;
  balance_after_locked: number;
  created_at: string;
}

export interface ServiceItem {
  code: ServiceCode;
  name_fa: string;
  name_en: string;
  category: ServiceCategory;
  popularity: number;
  min_price: number;
  total_stock: number;
}

export interface CountryItem {
  code: CountryCode;
  name_fa: string;
  name_en: string;
  dial_code?: string;
  popularity: number;
  min_price: number;
  total_stock: number;
}

export interface OperatorOffer {
  id: string;
  catalog_id: number;
  service_code: ServiceCode;
  country_code: CountryCode;
  operator_name: string;
  price: number;
  stock: number;
  delivery_rate: number;
  badge?: 'BEST_RATE' | 'LOW_PRICE';
}

export interface CatalogSnapshot {
  services: ServiceItem[];
  countries: CountryItem[];
  offers: OperatorOffer[];
  updated_at: string;
}

export interface CatalogItemApi {
  id: number;
  service_code: ServiceCode;
  service_name: string;
  country_code: CountryCode;
  country_name: string;
  operator_name: string;
  price_toman: number;
  stock_count: number;
  success_rate: number;
}

export interface BuyRequest {
  catalogId?: number;
  offerId: string;
  serviceCode: ServiceCode;
  countryCode?: CountryCode;
  operatorName?: string;
  maxPrice?: number;
  expectedPrice: number;
}

export interface BuyErrorState {
  message: string;
  insufficientBalance: boolean;
  shortageAmount: number;
}

export interface AuthResponse {
  access_token?: string;
  token_type?: string;
  user: User;
  wallet: WalletState;
}

export interface TopUpResponse {
  payment_id?: string;
  payment_url?: string;
  gateway: PaymentMethod;
  amount: number;
  wallet: WalletState;
  transaction: TransactionItem;
}

export interface HistoryResponse {
  wallet: WalletState;
  orders: OrderItem[];
  transactions: TransactionItem[];
}

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  kind: ToastKind;
  text: string;
}
