import {
  ApiError,
  type AuthResponse,
  type BuyRequest,
  type CatalogItemApi,
  type CatalogSnapshot,
  type CountryCode,
  type CountryItem,
  type DisplayCurrency,
  type HistoryResponse,
  type Language,
  type OperatorOffer,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type ServiceCategory,
  type ServiceCode,
  type ServiceItem,
  type SmsMessage,
  type ThemeMode,
  type TopUpResponse,
  type TransactionItem,
  type User,
  type WalletState,
} from '../types/simfast';

export { ApiError };
export const ORDER_TTL_MS = 15 * 60 * 1000;

const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
export const API_BASE_URL = (ENV.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
export const USE_MOCK_API = (ENV.VITE_USE_MOCK_API ?? 'true') !== 'false' || !API_BASE_URL;

const DB_STORAGE_KEY = 'simfast_mvp_mock_db_v1';
const SESSION_STORAGE_KEY = 'simfast_mvp_session_v1';
const LANG_STORAGE_KEY = 'simfast_lang';
const THEME_STORAGE_KEY = 'simfast_theme';
const CURRENCY_STORAGE_KEY = 'simfast_currency';
const SOUND_STORAGE_KEY = 'simfast_sound';
const FAVORITES_STORAGE_KEY = 'simfast_favorites';

const DEMO_PHONE = '09123456789';
const DEMO_PASSWORD = 'demo1234';

interface StoredSession {
  token: string;
  user: User;
  wallet: WalletState;
}

interface MockUserRecord {
  user: User;
  password: string;
  wallet: WalletState;
}

interface MockDatabase {
  users: Record<string, MockUserRecord>;
  orders: (OrderItem & { user_phone?: string })[];
  transactions: TransactionItem[];
  stockOverrides: Record<string, number>;
  nextUserId: number;
  nextOrderId: number;
  nextTxId: number;
}

const SERVICE_DEFS: Array<{
  code: ServiceCode;
  name_fa: string;
  name_en: string;
  category: ServiceCategory;
  popularity: number;
  basePrice: number;
}> = [
  { code: 'telegram', name_fa: 'تلگرام', name_en: 'Telegram', category: 'messengers', popularity: 100, basePrice: 29000 },
  { code: 'whatsapp', name_fa: 'واتساپ', name_en: 'WhatsApp', category: 'messengers', popularity: 96, basePrice: 34000 },
  { code: 'openai', name_fa: 'اوپن‌ای‌آی (ChatGPT)', name_en: 'OpenAI / ChatGPT', category: 'ai_tech', popularity: 94, basePrice: 42000 },
  { code: 'google', name_fa: 'گوگل / جیمیل', name_en: 'Google / Gmail', category: 'ai_tech', popularity: 92, basePrice: 24000 },
  { code: 'instagram', name_fa: 'اینستاگرام', name_en: 'Instagram', category: 'messengers', popularity: 89, basePrice: 26000 },
  { code: 'apple', name_fa: 'اپل آیدی', name_en: 'Apple ID', category: 'ai_tech', popularity: 86, basePrice: 48000 },
  { code: 'amazon', name_fa: 'آمازون', name_en: 'Amazon', category: 'shop_media', popularity: 82, basePrice: 31000 },
  { code: 'microsoft', name_fa: 'مایکروسافت', name_en: 'Microsoft', category: 'ai_tech', popularity: 80, basePrice: 22000 },
  { code: 'discord', name_fa: 'دیسکورد', name_en: 'Discord', category: 'messengers', popularity: 77, basePrice: 19500 },
  { code: 'tiktok', name_fa: 'تیک‌تاک', name_en: 'TikTok', category: 'shop_media', popularity: 74, basePrice: 21000 },
  { code: 'twitter', name_fa: 'ایکس (توییتر)', name_en: 'X (Twitter)', category: 'messengers', popularity: 71, basePrice: 28000 },
  { code: 'facebook', name_fa: 'فیسبوک', name_en: 'Facebook', category: 'messengers', popularity: 68, basePrice: 18500 },
  { code: 'steam', name_fa: 'استیم', name_en: 'Steam', category: 'ai_tech', popularity: 65, basePrice: 25000 },
  { code: 'spotify', name_fa: 'اسپاتیفای', name_en: 'Spotify', category: 'shop_media', popularity: 62, basePrice: 23000 },
  { code: 'netflix', name_fa: 'نتفلیکس', name_en: 'Netflix', category: 'shop_media', popularity: 59, basePrice: 39000 },
  { code: 'linkedin', name_fa: 'لینکدین', name_en: 'LinkedIn', category: 'messengers', popularity: 55, basePrice: 32000 },
];

const COUNTRY_DEFS: Array<{
  code: CountryCode;
  name_fa: string;
  name_en: string;
  dial_code: string;
  popularity: number;
  priceMultiplier: number;
}> = [
  { code: 'us', name_fa: 'آمریکا', name_en: 'USA', dial_code: '+1', popularity: 98, priceMultiplier: 1.25 },
  { code: 'gb', name_fa: 'انگلیس', name_en: 'United Kingdom', dial_code: '+44', popularity: 94, priceMultiplier: 1.15 },
  { code: 'nl', name_fa: 'هلند', name_en: 'Netherlands', dial_code: '+31', popularity: 90, priceMultiplier: 1.08 },
  { code: 'de', name_fa: 'آلمان', name_en: 'Germany', dial_code: '+49', popularity: 87, priceMultiplier: 1.2 },
  { code: 'ca', name_fa: 'کانادا', name_en: 'Canada', dial_code: '+1', popularity: 84, priceMultiplier: 1.18 },
  { code: 'id', name_fa: 'اندونزی', name_en: 'Indonesia', dial_code: '+62', popularity: 82, priceMultiplier: 0.72 },
  { code: 'tr', name_fa: 'ترکیه', name_en: 'Turkey', dial_code: '+90', popularity: 78, priceMultiplier: 0.92 },
  { code: 'fr', name_fa: 'فرانسه', name_en: 'France', dial_code: '+33', popularity: 75, priceMultiplier: 1.12 },
  { code: 'se', name_fa: 'سوئد', name_en: 'Sweden', dial_code: '+46', popularity: 71, priceMultiplier: 1.05 },
  { code: 'es', name_fa: 'اسپانیا', name_en: 'Spain', dial_code: '+34', popularity: 68, priceMultiplier: 1.02 },
  { code: 'br', name_fa: 'برزیل', name_en: 'Brazil', dial_code: '+55', popularity: 64, priceMultiplier: 0.85 },
  { code: 'in', name_fa: 'هند', name_en: 'India', dial_code: '+91', popularity: 60, priceMultiplier: 0.78 },
];

const OPERATOR_NAMES = ['virtual21', 'virtual40', 'virtual58'];

function randDigits(len: number): string {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

function generateVirtualPhone(countryCode: CountryCode): string {
  switch (countryCode) {
    case 'us':
      return `+1 (${200 + Math.floor(Math.random() * 750)}) ${200 + Math.floor(Math.random() * 750)}-${randDigits(4)}`;
    case 'gb':
      return `+44 7${randDigits(3)} ${randDigits(6)}`;
    case 'ca':
      return `+1 (${300 + Math.floor(Math.random() * 650)}) ${200 + Math.floor(Math.random() * 750)}-${randDigits(4)}`;
    case 'id':
      return `+62 8${randDigits(2)} ${randDigits(4)} ${randDigits(4)}`;
    case 'de':
      return `+49 15${randDigits(1)} ${randDigits(8)}`;
    case 'nl':
      return `+31 6 ${randDigits(8)}`;
    case 'fr':
      return `+33 6 ${randDigits(2)} ${randDigits(2)} ${randDigits(2)} ${randDigits(2)}`;
    case 'tr':
      return `+90 5${randDigits(2)} ${randDigits(3)} ${randDigits(4)}`;
    case 'se':
      return `+46 7${randDigits(1)} ${randDigits(3)} ${randDigits(4)}`;
    case 'es':
      return `+34 6${randDigits(2)} ${randDigits(3)} ${randDigits(3)}`;
    case 'br':
      return `+55 11 9${randDigits(4)}-${randDigits(4)}`;
    case 'in':
      return `+91 98${randDigits(2)} ${randDigits(6)}`;
  }
}

function generateOtpCode(): string {
  return String(Math.floor(10000 + Math.random() * 90000));
}

function buildSmsMessage(serviceCode: ServiceCode, code: string, receivedAt?: string): SmsMessage {
  const ts = receivedAt ?? new Date().toISOString();
  const id = `sms-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  const templates: Record<ServiceCode, { sender: string; text: string }> = {
    telegram: {
      sender: 'Telegram',
      text: `Telegram code: ${code}. Do not share this code with anyone.`,
    },
    whatsapp: {
      sender: 'WhatsApp',
      text: `Your WhatsApp code: ${code}. Do not share it with others.`,
    },
    openai: {
      sender: 'OpenAI',
      text: `Your OpenAI verification code is: ${code}. It expires in 10 minutes.`,
    },
    google: {
      sender: 'Google',
      text: `G-${code} is your Google verification code.`,
    },
    instagram: {
      sender: 'Instagram',
      text: `${code} is your Instagram code. Don't share it.`,
    },
    apple: {
      sender: 'Apple',
      text: `Your Apple Account verification code is: ${code}. Do not share it.`,
    },
    amazon: {
      sender: 'Amazon',
      text: `${code} is your Amazon OTP. Do not share it with anyone.`,
    },
    facebook: {
      sender: 'Facebook',
      text: `${code} is your Facebook confirmation code.`,
    },
    discord: {
      sender: 'Discord',
      text: `Your Discord verification code is: ${code}.`,
    },
    tiktok: {
      sender: 'TikTok',
      text: `[TikTok] ${code} is your verification code, valid for 5 minutes.`,
    },
    microsoft: {
      sender: 'Microsoft',
      text: `Use verification code ${code} for Microsoft authentication.`,
    },
    spotify: {
      sender: 'Spotify',
      text: `Your Spotify verification code is ${code}.`,
    },
    twitter: {
      sender: 'X',
      text: `Your X confirmation code is ${code}.`,
    },
    netflix: {
      sender: 'Netflix',
      text: `Netflix: Your verification code is ${code}.`,
    },
    steam: {
      sender: 'Steam',
      text: `Steam Guard: Use code ${code} to sign in to your account.`,
    },
    linkedin: {
      sender: 'LinkedIn',
      text: `${code} is your LinkedIn verification code.`,
    },
  };

  const tpl = templates[serviceCode];
  return {
    id,
    sender: tpl.sender,
    code,
    text: tpl.text,
    received_at: ts,
  };
}

function buildSeedOffers(stockOverrides: Record<string, number> = {}): OperatorOffer[] {
  const offers: OperatorOffer[] = [];
  let catalogId = 1;

  SERVICE_DEFS.forEach((svc, sIdx) => {
    const activeCountries = COUNTRY_DEFS.slice(0, sIdx < 6 ? 12 : 8);
    activeCountries.forEach((cty, cIdx) => {
      const opCount = cIdx < 5 ? 3 : 2;
      for (let oIdx = 0; oIdx < opCount; oIdx += 1) {
        const opName = OPERATOR_NAMES[oIdx];
        const offerId = `${svc.code}-${cty.code}-${opName}`;
        const opFactor = oIdx === 0 ? 1 : oIdx === 1 ? 1.12 : 1.24;
        const rawPrice = Math.round((svc.basePrice * cty.priceMultiplier * opFactor) / 500) * 500;
        const baseStock = 18 + ((sIdx * 17 + cIdx * 23 + oIdx * 37) % 140);
        const deliveryRate = Number(
          Math.min(99.2, 86.5 + ((sIdx * 3 + cIdx * 7 + oIdx * 5) % 12) + oIdx * 1.4).toFixed(1),
        );
        const stock = stockOverrides[offerId] !== undefined ? Math.max(0, stockOverrides[offerId]) : baseStock;
        const badge =
          oIdx === 0 ? ('LOW_PRICE' as const) : oIdx === opCount - 1 ? ('BEST_RATE' as const) : undefined;

        offers.push({
          id: offerId,
          catalog_id: catalogId,
          service_code: svc.code,
          country_code: cty.code,
          operator_name: opName,
          price: Math.max(9500, rawPrice),
          stock,
          delivery_rate: deliveryRate,
          badge,
        });
        catalogId += 1;
      }
    });
  });

  return offers;
}

function buildCatalogSnapshot(offers: OperatorOffer[], onlyPresent = false): CatalogSnapshot {
  const presentServices = new Set(offers.map((o) => o.service_code));
  const presentCountries = new Set(offers.map((o) => o.country_code));

  const services: ServiceItem[] = SERVICE_DEFS.filter(
    (svc) => !onlyPresent || presentServices.has(svc.code),
  ).map((svc) => {
    const svcOffers = offers.filter((o) => o.service_code === svc.code);
    const inStockOffers = svcOffers.filter((o) => o.stock > 0);
    const minPrice =
      inStockOffers.length > 0
        ? Math.min(...inStockOffers.map((o) => o.price))
        : svcOffers.length > 0
          ? Math.min(...svcOffers.map((o) => o.price))
          : svc.basePrice;
    const totalStock = svcOffers.reduce((acc, o) => acc + o.stock, 0);
    return {
      code: svc.code,
      name_fa: svc.name_fa,
      name_en: svc.name_en,
      category: svc.category,
      popularity: svc.popularity,
      min_price: minPrice,
      total_stock: totalStock,
    };
  });

  const countries: CountryItem[] = COUNTRY_DEFS.filter(
    (cty) => !onlyPresent || presentCountries.has(cty.code),
  ).map((cty) => {
    const ctyOffers = offers.filter((o) => o.country_code === cty.code);
    const inStockOffers = ctyOffers.filter((o) => o.stock > 0);
    const minPrice =
      inStockOffers.length > 0
        ? Math.min(...inStockOffers.map((o) => o.price))
        : ctyOffers.length > 0
          ? Math.min(...ctyOffers.map((o) => o.price))
          : Math.round(25000 * cty.priceMultiplier);
    const totalStock = ctyOffers.reduce((acc, o) => acc + o.stock, 0);
    return {
      code: cty.code,
      name_fa: cty.name_fa,
      name_en: cty.name_en,
      dial_code: cty.dial_code,
      popularity: cty.popularity,
      min_price: minPrice,
      total_stock: totalStock,
    };
  });

  return {
    services,
    countries,
    offers,
    updated_at: new Date().toISOString(),
  };
}

function buildSeedDb(): MockDatabase {
  const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
  return {
    users: {
      [DEMO_PHONE]: {
        user: {
          id: 1,
          phone_number: DEMO_PHONE,
          role: 'user',
          full_name: 'حساب آزمایشی سیم‌فست',
          is_demo: true,
        },
        password: DEMO_PASSWORD,
        wallet: {
          available_balance: 500000,
          locked_balance: 0,
          updated_at: oneHourAgo,
        },
      },
    },
    orders: [],
    transactions: [
      {
        id: 1,
        user_phone: DEMO_PHONE,
        type: 'DEPOSIT',
        amount: 500000,
        order_id: null,
        reference_id: 'SHP-INIT01',
        description: 'شارژ اولیه کیف پول (شتاب)',
        balance_after_available: 500000,
        balance_after_locked: 0,
        created_at: oneHourAgo,
      },
    ],
    stockOverrides: {},
    nextUserId: 2,
    nextOrderId: 2001,
    nextTxId: 2,
  };
}

let memoryDbCache: MockDatabase | null = null;

function writeDb(db: MockDatabase): void {
  memoryDbCache = db;
  try {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in sandboxed browsers.
  }
}

function readDb(): MockDatabase {
  if (memoryDbCache) return memoryDbCache;
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MockDatabase>;
      if (parsed && parsed.users && Array.isArray(parsed.orders)) {
        const normalized: MockDatabase = {
          users: parsed.users,
          orders: parsed.orders.filter(Boolean).map((o) => ({
            ...o,
            status: (o.status as string) === 'FINISHED' ? 'RECEIVED' : o.status,
            messages: Array.isArray(o.messages) ? o.messages.slice(0, 1) : [],
          })),
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
          stockOverrides: parsed.stockOverrides ?? {},
          nextUserId: parsed.nextUserId ?? 2,
          nextOrderId: parsed.nextOrderId ?? 2001,
          nextTxId: parsed.nextTxId ?? 2,
        };
        memoryDbCache = normalized;
        return normalized;
      }
    }
  } catch {
    // Corrupted localStorage falls back cleanly to initial seed.
  }
  const seed = buildSeedDb();
  writeDb(seed);
  return seed;
}

function getPhoneFromToken(db: MockDatabase, token?: string): string | null {
  if (token) {
    if (token.startsWith('mock-token:')) {
      const phone = token.slice('mock-token:'.length);
      if (db.users[phone]) return phone;
    }
    const session = getStoredSession();
    if (session?.user?.phone_number && db.users[session.user.phone_number]) {
      return session.user.phone_number;
    }
  }
  const session = getStoredSession();
  if (session?.user?.phone_number && db.users[session.user.phone_number]) {
    return session.user.phone_number;
  }
  return null;
}

function reconcileExpiredOrders(db: MockDatabase, userPhone: string): boolean {
  const userRec = db.users[userPhone];
  if (!userRec) return false;
  const now = Date.now();
  let changed = false;

  for (const order of db.orders) {
    if (order.user_phone !== userPhone) continue;
    if (order.status !== 'WAITING_FOR_SMS') continue;
    if (now < new Date(order.expires_at).getTime()) continue;

    order.status = 'TIMEOUT';
    userRec.wallet.locked_balance = Math.max(0, userRec.wallet.locked_balance - order.price);
    userRec.wallet.available_balance += order.price;
    userRec.wallet.updated_at = new Date(now).toISOString();

    const offerKey = `${order.service_code}-${order.country_code}-${order.operator_name}`;
    const currentStock = buildSeedOffers(db.stockOverrides).find((o) => o.id === offerKey)?.stock;
    if (currentStock !== undefined) {
      db.stockOverrides[offerKey] = currentStock + 1;
    }

    db.transactions.unshift({
      id: db.nextTxId,
      user_phone: userPhone,
      type: 'REFUND',
      amount: order.price,
      order_id: order.id,
      reference_id: `TMO-${order.id}`,
      description: `بازگشت وجه خودکار پس از انقضای ۱۵ دقیقه‌ای سفارش #${order.id}`,
      balance_after_available: userRec.wallet.available_balance,
      balance_after_locked: userRec.wallet.locked_balance,
      created_at: new Date(now).toISOString(),
    });
    db.nextTxId += 1;
    changed = true;
  }

  return changed;
}

function storeSession(session: StoredSession): void {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors.
  }
}

export function getStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed?.token && parsed?.user?.phone_number && parsed?.wallet) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearStoredSession(): void {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function getStoredLang(): Language {
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY) === 'en' ? 'en' : 'fa';
  } catch {
    return 'fa';
  }
}

export function storeLang(lang: Language): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore.
  }
}

export function getStoredTheme(): ThemeMode {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function storeTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore.
  }
}

export function getStoredCurrency(): DisplayCurrency {
  try {
    return window.localStorage.getItem(CURRENCY_STORAGE_KEY) === 'usd' ? 'usd' : 'toman';
  } catch {
    return 'toman';
  }
}

export function storeCurrency(currency: DisplayCurrency): void {
  try {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
  } catch {
    // Ignore.
  }
}

export function getStoredSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function storeSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore.
  }
}

export function getStoredFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return ['svc:telegram', 'cty:us', 'cty:gb'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return ['svc:telegram', 'cty:us', 'cty:gb'];
  }
}

export function storeFavorites(favorites: string[]): void {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch {
    // Ignore.
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errBody: { message?: string; detail?: string; error_code?: string } = {};
    try {
      errBody = await res.json();
    } catch {
      // Non-JSON error body.
    }
    throw new ApiError(
      res.status,
      errBody.message ?? errBody.detail ?? `خطای سرور (${res.status})`,
      errBody.error_code,
    );
  }

  return (await res.json()) as T;
}

const COUNTRY_ALIASES: Record<string, CountryCode> = {
  'ایالات متحده': 'us',
  'آمریکا': 'us',
  'united states': 'us',
  usa: 'us',
  us: 'us',
  'بریتانیا': 'gb',
  'انگلیس': 'gb',
  'united kingdom': 'gb',
  england: 'gb',
  uk: 'gb',
  gb: 'gb',
  'آلمان': 'de',
  germany: 'de',
  de: 'de',
  'هلند': 'nl',
  netherlands: 'nl',
  nl: 'nl',
  'اندونزی': 'id',
  indonesia: 'id',
  id: 'id',
};

function mapApiOrderToUi(raw: {
  id: number;
  service_name: string;
  country_name: string;
  virtual_number: string;
  otp_code: string | null;
  price_toman: number;
  status: OrderStatus;
  expires_at: string;
  created_at: string;
}): OrderItem {
  const svcLower = raw.service_name.toLowerCase();
  const svc =
    SERVICE_DEFS.find(
      (s) =>
        svcLower === s.code ||
        svcLower.includes(s.code) ||
        svcLower.includes(s.name_en.toLowerCase()) ||
        raw.service_name.includes(s.name_fa),
    ) ?? SERVICE_DEFS[0];

  const ctyLower = raw.country_name.trim().toLowerCase();
  const aliasedCode = COUNTRY_ALIASES[ctyLower] ?? COUNTRY_ALIASES[raw.country_name.trim()];
  const cty =
    (aliasedCode ? COUNTRY_DEFS.find((c) => c.code === aliasedCode) : undefined) ??
    COUNTRY_DEFS.find(
      (c) =>
        ctyLower === c.code ||
        ctyLower.includes(c.name_en.toLowerCase()) ||
        raw.country_name.includes(c.name_fa),
    ) ??
    COUNTRY_DEFS[0];

  const messages: SmsMessage[] = raw.otp_code
    ? [buildSmsMessage(svc.code, raw.otp_code, raw.created_at)]
    : [];

  return {
    id: raw.id,
    service_code: svc.code,
    service_name_fa: svc.name_fa,
    service_name_en: svc.name_en,
    country_code: cty.code,
    country_name_fa: cty.name_fa,
    country_name_en: cty.name_en,
    operator_name: 'auto',
    virtual_number: raw.virtual_number,
    otp_code: raw.otp_code,
    messages,
    price: raw.price_toman,
    status: raw.status,
    created_at: raw.created_at,
    expires_at: raw.expires_at,
  };
}

export async function login(payload: {
  phone_number: string;
  password: string;
  mode: 'login' | 'register';
  full_name?: string;
}): Promise<AuthResponse> {
  const phone = payload.phone_number.trim();
  const password = payload.password;

  if (!/^09\d{9}$/.test(phone)) {
    throw new ApiError(400, 'شماره موبایل باید با 09 شروع شده و 11 رقم باشد.', 'INVALID_PHONE');
  }
  if (!password || password.length < 6) {
    throw new ApiError(400, 'رمز عبور باید حداقل 6 کاراکتر باشد.', 'INVALID_PASSWORD');
  }

  if (!USE_MOCK_API) {
    const endpoint = payload.mode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const data = await apiRequest<{
      access_token: string;
      token_type: string;
      user: User & { wallet: WalletState };
    }>(endpoint, {
      method: 'POST',
      body: JSON.stringify({ phone_number: phone, password }),
    });
    const session: StoredSession = {
      token: data.access_token,
      user: {
        id: data.user.id,
        phone_number: data.user.phone_number,
        role: data.user.role ?? 'user',
        full_name: payload.full_name,
      },
      wallet: data.user.wallet,
    };
    storeSession(session);
    return {
      access_token: data.access_token,
      token_type: data.token_type,
      user: session.user,
      wallet: session.wallet,
    };
  }

  const db = readDb();
  const existing = db.users[phone];

  if (payload.mode === 'register') {
    if (existing) {
      throw new ApiError(409, 'این شماره موبایل قبلاً ثبت‌نام کرده است.', 'PHONE_ALREADY_EXISTS');
    }
    const nowIso = new Date().toISOString();
    const user: User = {
      id: db.nextUserId,
      phone_number: phone,
      role: 'user',
      full_name: payload.full_name?.trim() || 'کاربر سیم‌فست',
      is_demo: false,
    };
    const wallet: WalletState = {
      available_balance: 0,
      locked_balance: 0,
      updated_at: nowIso,
    };
    db.users[phone] = { user, password, wallet };
    db.nextUserId += 1;
    writeDb(db);

    const token = `mock-token:${phone}`;
    storeSession({ token, user, wallet });
    return { access_token: token, token_type: 'bearer', user, wallet };
  }

  if (!existing || existing.password !== password) {
    throw new ApiError(401, 'شماره موبایل یا رمز عبور اشتباه است.', 'INVALID_CREDENTIALS');
  }

  reconcileExpiredOrders(db, phone);
  writeDb(db);

  const token = `mock-token:${phone}`;
  const response: AuthResponse = {
    access_token: token,
    token_type: 'bearer',
    user: existing.user,
    wallet: { ...existing.wallet },
  };
  storeSession({ token, user: existing.user, wallet: response.wallet });
  return response;
}

export async function loginDemoUser(): Promise<AuthResponse> {
  if (!USE_MOCK_API) {
    try {
      return await login({
        phone_number: DEMO_PHONE,
        password: DEMO_PASSWORD,
        mode: 'login',
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return login({
          phone_number: DEMO_PHONE,
          password: DEMO_PASSWORD,
          mode: 'register',
        });
      }
      throw err;
    }
  }
  return login({
    phone_number: DEMO_PHONE,
    password: DEMO_PASSWORD,
    mode: 'login',
  });
}

export async function logout(token?: string): Promise<void> {
  if (!USE_MOCK_API && token) {
    try {
      await apiRequest<{ message: string }>('/api/auth/logout', { method: 'POST' }, token);
    } catch {
      // Ignore already-expired or network errors on logout.
    }
  }
  clearStoredSession();
}

export async function fetchMe(token: string): Promise<{ user: User; wallet: WalletState }> {
  if (!USE_MOCK_API) {
    const profile = await apiRequest<User & { wallet: WalletState }>('/api/me', { method: 'GET' }, token);
    const user: User = {
      id: profile.id,
      phone_number: profile.phone_number,
      role: profile.role ?? 'user',
    };
    const wallet = { ...profile.wallet };
    storeSession({ token, user, wallet });
    return { user, wallet };
  }

  const db = readDb();
  const phone = getPhoneFromToken(db, token);
  if (!phone || !db.users[phone]) {
    throw new ApiError(401, 'نشست کاربری معتبر نیست.', 'UNAUTHORIZED');
  }
  if (reconcileExpiredOrders(db, phone)) {
    writeDb(db);
  }
  const rec = db.users[phone];
  storeSession({ token, user: rec.user, wallet: rec.wallet });
  return { user: rec.user, wallet: { ...rec.wallet } };
}

export async function getCatalog(): Promise<CatalogSnapshot> {
  if (!USE_MOCK_API) {
    const items = await apiRequest<CatalogItemApi[]>('/api/catalog', { method: 'GET' });
    const offers: OperatorOffer[] = items.map((item) => {
      const svcCode = item.service_code.toLowerCase() as ServiceCode;
      const ctyCode = item.country_code.toLowerCase() as CountryCode;
      return {
        id: `${svcCode}-${ctyCode}-${item.operator_name}`,
        catalog_id: item.id,
        service_code: svcCode,
        country_code: ctyCode,
        operator_name: item.operator_name,
        price: item.price_toman,
        stock: item.stock_count,
        delivery_rate: item.success_rate,
        badge: item.success_rate >= 95 ? 'BEST_RATE' : item.price_toman <= 40000 ? 'LOW_PRICE' : undefined,
      };
    });
    return buildCatalogSnapshot(offers, true);
  }

  const db = readDb();
  const offers = buildSeedOffers(db.stockOverrides);
  return buildCatalogSnapshot(offers);
}

export async function topUpWallet(
  payload: { amount: number; method: PaymentMethod; description?: string },
  token?: string,
): Promise<TopUpResponse> {
  const amount = Math.round(payload.amount);
  if (!Number.isFinite(amount) || amount < 10000 || amount > 50000000) {
    throw new ApiError(400, 'مبلغ شارژ باید بین ۱۰,۰۰۰ تا ۵۰,۰۰۰,۰۰۰ تومان باشد.', 'INVALID_AMOUNT');
  }

  if (!USE_MOCK_API) {
    if (!token) throw new ApiError(401, 'لطفاً ابتدا وارد شوید.', 'UNAUTHORIZED');
    const res = await apiRequest<{
      payment_id: string;
      payment_url: string;
      gateway: PaymentMethod;
      amount: number;
    }>(
      '/api/wallet/topup',
      {
        method: 'POST',
        body: JSON.stringify({ amount, gateway: payload.method }),
      },
      token,
    );
    const me = await fetchMe(token);
    const tx: TransactionItem = {
      id: Date.now(),
      type: 'DEPOSIT',
      amount: res.amount,
      order_id: null,
      reference_id: res.payment_id,
      description:
        payload.description ??
        (res.gateway === 'crypto' ? 'شارژ تتر (USDT TRC20)' : 'شارژ کیف پول (درگاه شتاب)'),
      balance_after_available: me.wallet.available_balance,
      balance_after_locked: me.wallet.locked_balance,
      created_at: new Date().toISOString(),
    };
    return {
      payment_id: res.payment_id,
      payment_url: res.payment_url,
      gateway: res.gateway,
      amount: res.amount,
      wallet: me.wallet,
      transaction: tx,
    };
  }

  const db = readDb();
  const phone = getPhoneFromToken(db, token);
  if (!phone || !db.users[phone]) {
    throw new ApiError(401, 'برای افزایش موجودی ابتدا وارد حساب کاربری خود شوید.', 'UNAUTHORIZED');
  }

  reconcileExpiredOrders(db, phone);
  const userRec = db.users[phone];
  const nowIso = new Date().toISOString();
  userRec.wallet.available_balance += amount;
  userRec.wallet.updated_at = nowIso;

  const refPrefix = payload.method === 'crypto' ? 'TRC20' : 'SHP';
  const refId = `${refPrefix}-${Math.floor(100000 + Math.random() * 899999)}`;
  const tx: TransactionItem = {
    id: db.nextTxId,
    user_phone: phone,
    type: 'DEPOSIT',
    amount,
    order_id: null,
    reference_id: refId,
    description:
      payload.description ??
      (payload.method === 'crypto' ? 'شارژ کیف پول (ارز دیجیتال USDT)' : 'شارژ کیف پول (درگاه شتاب)'),
    balance_after_available: userRec.wallet.available_balance,
    balance_after_locked: userRec.wallet.locked_balance,
    created_at: nowIso,
  };
  db.nextTxId += 1;
  db.transactions.unshift(tx);
  writeDb(db);

  storeSession({
    token: token ?? `mock-token:${phone}`,
    user: userRec.user,
    wallet: { ...userRec.wallet },
  });

  return {
    payment_id: refId,
    gateway: payload.method,
    amount,
    wallet: { ...userRec.wallet },
    transaction: tx,
  };
}

export async function createOrder(
  payload: BuyRequest,
  token?: string,
): Promise<{ order: OrderItem; wallet: WalletState; transaction: TransactionItem }> {
  if (!USE_MOCK_API) {
    if (!token) throw new ApiError(401, 'ابتدا وارد حساب کاربری شوید.', 'UNAUTHORIZED');
    let catalogId = payload.catalogId;
    if (!catalogId) {
      const cat = await getCatalog();
      const matched =
        cat.offers.find((o) => o.id === payload.offerId) ??
        cat.offers
          .filter(
            (o) =>
              o.service_code === payload.serviceCode &&
              o.stock > 0 &&
              (!payload.maxPrice || o.price <= payload.maxPrice),
          )
          .sort((a, b) => b.delivery_rate - a.delivery_rate || a.price - b.price)[0];
      if (!matched) {
        throw new ApiError(409, 'در حال حاضر موجودی مناسب برای این سرویس یافت نشد.', 'OUT_OF_STOCK');
      }
      catalogId = matched.catalog_id;
    }

    const rawOrder = await apiRequest<{
      id: number;
      service_name: string;
      country_name: string;
      virtual_number: string;
      otp_code: string | null;
      price_toman: number;
      status: OrderStatus;
      expires_at: string;
      created_at: string;
    }>(
      '/api/orders',
      {
        method: 'POST',
        body: JSON.stringify({ catalog_id: catalogId }),
      },
      token,
    );
    const me = await fetchMe(token);
    const order = mapApiOrderToUi(rawOrder);
    const tx: TransactionItem = {
      id: Date.now(),
      type: 'HOLD',
      amount: order.price,
      order_id: order.id,
      reference_id: `HLD-${order.id}`,
      description: `بلوکه موقت برای سفارش #${order.id} (${order.service_name_fa})`,
      balance_after_available: me.wallet.available_balance,
      balance_after_locked: me.wallet.locked_balance,
      created_at: order.created_at,
    };
    return { order, wallet: me.wallet, transaction: tx };
  }

  const db = readDb();
  const phone = getPhoneFromToken(db, token);
  if (!phone || !db.users[phone]) {
    throw new ApiError(401, 'برای خرید شماره ابتدا وارد حساب کاربری خود شوید.', 'UNAUTHORIZED');
  }

  reconcileExpiredOrders(db, phone);
  const userRec = db.users[phone];
  const offers = buildSeedOffers(db.stockOverrides);

  const selectedOffer =
    (payload.catalogId ? offers.find((o) => o.catalog_id === payload.catalogId) : undefined) ??
    offers.find((o) => o.id === payload.offerId) ??
    offers
      .filter(
        (o) =>
          o.service_code === payload.serviceCode &&
          (!payload.countryCode || o.country_code === payload.countryCode) &&
          o.stock > 0 &&
          (!payload.maxPrice || o.price <= payload.maxPrice),
      )
      .sort((a, b) => b.delivery_rate - a.delivery_rate || a.price - b.price)[0];

  if (!selectedOffer || selectedOffer.stock <= 0) {
    throw new ApiError(409, 'موجودی این اپراتور به پایان رسیده است.', 'OUT_OF_STOCK');
  }
  if (payload.maxPrice && selectedOffer.price > payload.maxPrice) {
    throw new ApiError(409, 'قیمت فعلی اپراتور بیشتر از سقف قیمت انتخابی شماست.', 'PRICE_EXCEEDED');
  }
  if (userRec.wallet.available_balance < selectedOffer.price) {
    throw new ApiError(409, 'موجودی قابل برداشت کافی نیست. لطفاً کیف پول را شارژ کنید.', 'INSUFFICIENT_FUNDS');
  }

  const svc = SERVICE_DEFS.find((s) => s.code === selectedOffer.service_code)!;
  const cty = COUNTRY_DEFS.find((c) => c.code === selectedOffer.country_code)!;
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const expiresAtIso = new Date(now + ORDER_TTL_MS).toISOString();

  userRec.wallet.available_balance -= selectedOffer.price;
  userRec.wallet.locked_balance += selectedOffer.price;
  userRec.wallet.updated_at = nowIso;
  db.stockOverrides[selectedOffer.id] = Math.max(0, selectedOffer.stock - 1);

  const order: OrderItem & { user_phone?: string } = {
    id: db.nextOrderId,
    user_phone: phone,
    catalog_id: selectedOffer.catalog_id,
    service_code: selectedOffer.service_code,
    service_name_fa: svc.name_fa,
    service_name_en: svc.name_en,
    country_code: selectedOffer.country_code,
    country_name_fa: cty.name_fa,
    country_name_en: cty.name_en,
    operator_name: selectedOffer.operator_name,
    virtual_number: generateVirtualPhone(selectedOffer.country_code),
    otp_code: null,
    messages: [],
    price: selectedOffer.price,
    status: 'WAITING_FOR_SMS',
    created_at: nowIso,
    expires_at: expiresAtIso,
  };
  db.nextOrderId += 1;
  db.orders.unshift(order);

  const tx: TransactionItem = {
    id: db.nextTxId,
    user_phone: phone,
    type: 'HOLD',
    amount: selectedOffer.price,
    order_id: order.id,
    reference_id: `HLD-${order.id}`,
    description: `بلوکه موقت سفارش #${order.id} (${svc.name_fa} - ${cty.name_fa})`,
    balance_after_available: userRec.wallet.available_balance,
    balance_after_locked: userRec.wallet.locked_balance,
    created_at: nowIso,
  };
  db.nextTxId += 1;
  db.transactions.unshift(tx);
  writeDb(db);

  storeSession({
    token: token ?? `mock-token:${phone}`,
    user: userRec.user,
    wallet: { ...userRec.wallet },
  });

  const { user_phone: _ignored, ...cleanOrder } = order;
  return {
    order: cleanOrder,
    wallet: { ...userRec.wallet },
    transaction: tx,
  };
}

export async function getOrder(
  orderId: number,
  token?: string,
  simulateNow = false,
): Promise<{ order: OrderItem; wallet: WalletState; transaction?: TransactionItem }> {
  if (!USE_MOCK_API) {
    if (!token) throw new ApiError(401, 'نشست کاربری نامعتبر است.', 'UNAUTHORIZED');
    const rawOrder = await apiRequest<{
      id: number;
      service_name: string;
      country_name: string;
      virtual_number: string;
      otp_code: string | null;
      price_toman: number;
      status: OrderStatus;
      expires_at: string;
      created_at: string;
    }>(`/api/orders/${orderId}`, { method: 'GET' }, token);
    const me = await fetchMe(token);
    return {
      order: mapApiOrderToUi(rawOrder),
      wallet: me.wallet,
    };
  }

  const db = readDb();
  const phone = getPhoneFromToken(db, token);
  if (!phone || !db.users[phone]) {
    throw new ApiError(401, 'نشست کاربری نامعتبر است.', 'UNAUTHORIZED');
  }

  reconcileExpiredOrders(db, phone);
  const userRec = db.users[phone];
  const order = db.orders.find((o) => o.id === orderId && o.user_phone === phone);
  if (!order) {
    throw new ApiError(404, 'سفارش موردنظر یافت نشد.', 'ORDER_NOT_FOUND');
  }

  let committedTx: TransactionItem | undefined;
  const elapsedMs = Date.now() - new Date(order.created_at).getTime();

  if (order.status === 'WAITING_FOR_SMS' && (simulateNow || elapsedMs >= 6500)) {
    const code = generateOtpCode();
    const nowIso = new Date().toISOString();
    const msg = buildSmsMessage(order.service_code, code, nowIso);
    order.otp_code = code;
    order.messages = [msg];
    order.status = 'RECEIVED';

    userRec.wallet.locked_balance = Math.max(0, userRec.wallet.locked_balance - order.price);
    userRec.wallet.updated_at = nowIso;

    committedTx = {
      id: db.nextTxId,
      user_phone: phone,
      type: 'COMMIT',
      amount: order.price,
      order_id: order.id,
      reference_id: `CMT-${order.id}`,
      description: `کسر قطعی بابت دریافت پیامک سفارش #${order.id} (${order.service_name_fa})`,
      balance_after_available: userRec.wallet.available_balance,
      balance_after_locked: userRec.wallet.locked_balance,
      created_at: nowIso,
    };
    db.nextTxId += 1;
    db.transactions.unshift(committedTx);
  }

  writeDb(db);
  storeSession({
    token: token ?? `mock-token:${phone}`,
    user: userRec.user,
    wallet: { ...userRec.wallet },
  });

  const { user_phone: _ignored, ...cleanOrder } = order;
  return {
    order: cleanOrder,
    wallet: { ...userRec.wallet },
    transaction: committedTx,
  };
}

export async function cancelOrder(
  orderId: number,
  token?: string,
): Promise<{ order: OrderItem; wallet: WalletState; transaction: TransactionItem }> {
  if (!USE_MOCK_API) {
    if (!token) throw new ApiError(401, 'نشست کاربری نامعتبر است.', 'UNAUTHORIZED');
    const res = await apiRequest<{
      id: number;
      service_name: string;
      country_name: string;
      virtual_number: string;
      otp_code: string | null;
      price_toman: number;
      status: OrderStatus;
      expires_at: string;
      created_at: string;
    }>(`/api/orders/${orderId}/cancel`, { method: 'POST' }, token);
    const hist = await getMyHistory(token);
    const updatedOrder = hist.orders.find((o) => o.id === res.id) ?? mapApiOrderToUi(res);
    const tx: TransactionItem =
      hist.transactions.find((t) => t.order_id === orderId && t.type === 'REFUND') ??
      ({
        id: Date.now(),
        type: 'REFUND',
        amount: updatedOrder?.price ?? 0,
        order_id: orderId,
        reference_id: `RFD-${orderId}`,
        description: `بازگشت وجه سفارش #${orderId}`,
        balance_after_available: hist.wallet.available_balance,
        balance_after_locked: hist.wallet.locked_balance,
        created_at: new Date().toISOString(),
      } as TransactionItem);
    return { order: updatedOrder, wallet: hist.wallet, transaction: tx };
  }

  const db = readDb();
  const phone = getPhoneFromToken(db, token);
  if (!phone || !db.users[phone]) {
    throw new ApiError(401, 'نشست کاربری نامعتبر است.', 'UNAUTHORIZED');
  }

  reconcileExpiredOrders(db, phone);
  const userRec = db.users[phone];
  const order = db.orders.find((o) => o.id === orderId && o.user_phone === phone);
  if (!order) {
    throw new ApiError(404, 'سفارش یافت نشد.', 'ORDER_NOT_FOUND');
  }
  if (order.status !== 'WAITING_FOR_SMS') {
    throw new ApiError(
      409,
      'امکان لغو این سفارش وجود ندارد؛ سفارش قبلاً تکمیل یا منقضی شده است.',
      'INVALID_STATE_TRANSITION',
    );
  }

  const nowIso = new Date().toISOString();
  order.status = 'CANCELED';
  userRec.wallet.locked_balance = Math.max(0, userRec.wallet.locked_balance - order.price);
  userRec.wallet.available_balance += order.price;
  userRec.wallet.updated_at = nowIso;

  const offerKey = `${order.service_code}-${order.country_code}-${order.operator_name}`;
  const currentStock = buildSeedOffers(db.stockOverrides).find((o) => o.id === offerKey)?.stock;
  if (currentStock !== undefined) {
    db.stockOverrides[offerKey] = currentStock + 1;
  }

  const tx: TransactionItem = {
    id: db.nextTxId,
    user_phone: phone,
    type: 'REFUND',
    amount: order.price,
    order_id: order.id,
    reference_id: `RFD-${order.id}`,
    description: `بازگشت وجه لغو سفارش #${order.id} (${order.service_name_fa})`,
    balance_after_available: userRec.wallet.available_balance,
    balance_after_locked: userRec.wallet.locked_balance,
    created_at: nowIso,
  };
  db.nextTxId += 1;
  db.transactions.unshift(tx);
  writeDb(db);

  storeSession({
    token: token ?? `mock-token:${phone}`,
    user: userRec.user,
    wallet: { ...userRec.wallet },
  });

  const { user_phone: _ignored, ...cleanOrder } = order;
  return {
    order: cleanOrder,
    wallet: { ...userRec.wallet },
    transaction: tx,
  };
}

export async function getMyHistory(token?: string): Promise<HistoryResponse> {
  if (!USE_MOCK_API) {
    if (!token) throw new ApiError(401, 'نشست کاربری نامعتبر است.', 'UNAUTHORIZED');
    const [me, raw] = await Promise.all([
      fetchMe(token),
      apiRequest<{
        orders: Array<{
          id: number;
          service_name: string;
          country_name: string;
          virtual_number: string;
          otp_code: string | null;
          price_toman: number;
          status: OrderStatus;
          expires_at: string;
          created_at: string;
        }>;
        transactions: Array<{
          id: number;
          order_id: number | null;
          amount: number;
          tx_type: TransactionItem['type'];
          description: string;
          created_at: string;
        }>;
      }>('/api/my-history', { method: 'GET' }, token),
    ]);

    return {
      wallet: me.wallet,
      orders: raw.orders.map(mapApiOrderToUi),
      transactions: raw.transactions.map((t) => ({
        id: t.id,
        order_id: t.order_id,
        amount: t.amount,
        type: t.tx_type,
        reference_id: t.order_id ? `ORD-${t.order_id}` : `TX-${t.id}`,
        description: t.description,
        balance_after_available: me.wallet.available_balance,
        balance_after_locked: me.wallet.locked_balance,
        created_at: t.created_at,
      })),
    };
  }

  const db = readDb();
  const phone = getPhoneFromToken(db, token);
  if (!phone || !db.users[phone]) {
    return {
      wallet: { available_balance: 0, locked_balance: 0 },
      orders: [],
      transactions: [],
    };
  }

  if (reconcileExpiredOrders(db, phone)) {
    writeDb(db);
  }

  const userRec = db.users[phone];
  const orders = db.orders
    .filter((o) => o.user_phone === phone)
    .map(({ user_phone: _ignored, ...rest }) => rest);
  const transactions = db.transactions.filter((t) => t.user_phone === phone);

  return {
    wallet: { ...userRec.wallet },
    orders,
    transactions,
  };
}
