import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { tr } from '../i18n/translations';
import {
  cancelOrder,
  clearStoredSession,
  createOrder,
  fetchMe,
  getCatalog,
  getMyHistory,
  getOrder,
  getStoredCurrency,
  getStoredFavorites,
  getStoredLang,
  getStoredSession,
  getStoredSoundEnabled,
  getStoredTheme,
  login,
  loginDemoUser,
  logout,
  storeCurrency,
  storeFavorites,
  storeLang,
  storeSoundEnabled,
  storeTheme,
  topUpWallet,
} from '../services/api';
import {
  ApiError,
  type BuyErrorState,
  type BuyRequest,
  type CatalogSnapshot,
  type CountryCode,
  type DisplayCurrency,
  type InfoModalTopic,
  type Language,
  type MainTab,
  type OrderItem,
  type PaymentMethod,
  type ServiceCode,
  type SidebarMode,
  type ThemeMode,
  type ToastItem,
  type ToastKind,
  type TransactionItem,
  type User,
  type WalletState,
} from '../types/simfast';

interface AppContextValue {
  user: User | null;
  token: string | null;
  wallet: WalletState;
  lang: Language;
  theme: ThemeMode;
  currency: DisplayCurrency;
  soundEnabled: boolean;
  mainTab: MainTab;
  sidebarMode: SidebarMode;
  catalog: CatalogSnapshot;
  isCatalogLoading: boolean;
  catalogError: string | null;
  selectedService: ServiceCode | null;
  selectedCountry: CountryCode | null;
  favorites: Set<string>;
  orders: OrderItem[];
  transactions: TransactionItem[];
  activeOrders: OrderItem[];
  activeOrder: OrderItem | null;
  isHistoryLoading: boolean;
  buyError: BuyErrorState | null;
  isBuyingId: string | null;
  isCancelingOrder: boolean;
  isSimulatingReceive: boolean;
  isAuthModalOpen: boolean;
  authModalMode: 'login' | 'register';
  isTopUpModalOpen: boolean;
  topUpInitialAmount: number | null;
  infoModalTopic: InfoModalTopic;
  isMobileBuyOpen: boolean;
  isMobileMenuOpen: boolean;
  toasts: ToastItem[];
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setCurrency: (currency: DisplayCurrency) => void;
  toggleCurrency: () => void;
  toggleSound: () => void;
  setMainTab: (tab: MainTab) => void;
  setSidebarMode: (mode: SidebarMode) => void;
  reloadCatalog: () => Promise<void>;
  setSelectedService: (code: ServiceCode | null) => void;
  setSelectedCountry: (code: CountryCode | null) => void;
  toggleFavorite: (key: string) => void;
  refreshHistory: () => Promise<void>;
  clearBuyError: () => void;
  buyOffer: (req: BuyRequest) => Promise<void>;
  simulateReceiveNow: (orderId?: number) => Promise<void>;
  cancelActiveOrder: (orderId?: number) => Promise<void>;
  clearActiveOrderBanner: () => void;
  selectActiveOrder: (id: number | null) => void;
  setActiveOrderId: (id: number | null) => void;
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  signIn: (
    phone_number: string,
    password: string,
    mode?: 'login' | 'register',
  ) => Promise<void>;
  signInDemo: () => Promise<void>;
  signOut: () => void;
  openTopUpModal: (suggestedAmount?: number) => void;
  closeTopUpModal: () => void;
  topUpBalance: (amount: number, method: PaymentMethod, description?: string) => Promise<boolean>;
  openInfoModal: (topic?: unknown) => void;
  closeInfoModal: () => void;
  setIsMobileBuyOpen: (open: boolean) => void;
  setIsMobileMenuOpen: (open: boolean) => void;
  pushToast: (text: string, kind?: ToastKind) => void;
  dismissToast: (id: string) => void;
}

const EMPTY_CATALOG: CatalogSnapshot = {
  services: [],
  countries: [],
  offers: [],
  updated_at: '',
};

const EMPTY_WALLET: WalletState = {
  available_balance: 0,
  locked_balance: 0,
};

const AppContext = createContext<AppContextValue | null>(null);

function playOtpChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.08, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.19);
    });
  } catch {
    // Ignore audio block in headless or muted environments.
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const initialSession = useMemo(() => getStoredSession(), []);

  const [user, setUser] = useState<User | null>(initialSession?.user ?? null);
  const [token, setToken] = useState<string | null>(initialSession?.token ?? null);
  const [wallet, setWallet] = useState<WalletState>(initialSession?.wallet ?? EMPTY_WALLET);

  const [lang, setLangState] = useState<Language>(() => getStoredLang());
  const [theme, setThemeState] = useState<ThemeMode>(() => getStoredTheme());
  const [currency, setCurrencyState] = useState<DisplayCurrency>(() => getStoredCurrency());
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => getStoredSoundEnabled());

  const [mainTab, setMainTab] = useState<MainTab>('workspace');
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>('manual');

  const [catalog, setCatalog] = useState<CatalogSnapshot>(EMPTY_CATALOG);
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [selectedService, setSelectedService] = useState<ServiceCode | null>('telegram');
  const [selectedCountry, setSelectedCountry] = useState<CountryCode | null>('us');
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set(getStoredFavorites()));

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<number | null>(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(false);

  const [buyError, setBuyError] = useState<BuyErrorState | null>(null);
  const [isBuyingId, setIsBuyingId] = useState<string | null>(null);
  const [isCancelingOrder, setIsCancelingOrder] = useState<boolean>(false);
  const [isSimulatingReceive, setIsSimulatingReceive] = useState<boolean>(false);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState<boolean>(false);
  const [topUpInitialAmount, setTopUpInitialAmount] = useState<number | null>(null);
  const [infoModalTopic, setInfoModalTopic] = useState<InfoModalTopic>(null);
  const [isMobileBuyOpen, setIsMobileBuyOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const lastSoundOrderRef = useRef<number | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'fa';
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    storeLang(lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    storeTheme(theme);
  }, [theme]);

  useEffect(() => {
    storeCurrency(currency);
  }, [currency]);

  useEffect(() => {
    storeSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  const setLang = useCallback((next: Language) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'fa' ? 'en' : 'fa')), []);
  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
    [],
  );
  const setCurrency = useCallback((next: DisplayCurrency) => setCurrencyState(next), []);
  const toggleCurrency = useCallback(
    () => setCurrencyState((prev) => (prev === 'toman' ? 'usd' : 'toman')),
    [],
  );
  const toggleSound = useCallback(() => setSoundEnabledState((prev) => !prev), []);

  const toggleFavorite = useCallback((key: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      storeFavorites([...next]);
      return next;
    });
  }, []);

  const reloadCatalog = useCallback(async () => {
    setIsCatalogLoading(true);
    setCatalogError(null);
    try {
      const snap = await getCatalog();
      setCatalog(snap);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : tr(lang, 'خطا در دریافت کاتالوگ', 'Catalog load failed'),
      );
    } finally {
      setIsCatalogLoading(false);
    }
  }, [lang]);

  const refreshHistory = useCallback(async () => {
    if (!token) {
      setOrders([]);
      setTransactions([]);
      setWallet(EMPTY_WALLET);
      return;
    }
    setIsHistoryLoading(true);
    try {
      const hist = await getMyHistory(token);
      setWallet(hist.wallet);
      setOrders(hist.orders);
      setTransactions(hist.transactions);
      setActiveOrderId((prev) => {
        if (prev && hist.orders.some((o) => o.id === prev)) return prev;
        const waiting = hist.orders.find((o) => o.status === 'WAITING_FOR_SMS');
        return waiting?.id ?? null;
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearStoredSession();
        setUser(null);
        setToken(null);
        setWallet(EMPTY_WALLET);
      }
    } finally {
      setIsHistoryLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void reloadCatalog();
  }, [reloadCatalog]);

  useEffect(() => {
    if (!token) return;
    let mounted = true;
    fetchMe(token)
      .then((me) => {
        if (!mounted) return;
        setUser(me.user);
        setWallet(me.wallet);
        return refreshHistory();
      })
      .catch((err) => {
        if (!mounted) return;
        if (err instanceof ApiError && err.status === 401) {
          clearStoredSession();
          setUser(null);
          setToken(null);
          setWallet(EMPTY_WALLET);
        }
      });
    return () => {
      mounted = false;
    };
  }, [token, refreshHistory]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status === 'WAITING_FOR_SMS' || o.status === 'RECEIVED'),
    [orders],
  );

  const activeOrder = useMemo(() => {
    if (!activeOrderId) return null;
    return orders.find((o) => o.id === activeOrderId) ?? null;
  }, [activeOrderId, orders]);

  const selectActiveOrder = useCallback((id: number | null) => {
    setActiveOrderId(id);
  }, []);

  // Poll WAITING_FOR_SMS order every 2.5s until OTP received, canceled, or 15-min timeout
  useEffect(() => {
    if (!token || !activeOrder || activeOrder.status !== 'WAITING_FOR_SMS') return;
    const timer = window.setInterval(() => {
      getOrder(activeOrder.id, token)
        .then((res) => {
          setWallet(res.wallet);
          setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
          if (res.order.status === 'RECEIVED') {
            if (soundEnabled && lastSoundOrderRef.current !== res.order.id) {
              lastSoundOrderRef.current = res.order.id;
              playOtpChime();
            }
            pushToast(
              tr(
                lang,
                `کد تایید دریافت شد: ${res.order.otp_code ?? ''}`,
                `Verification Code Received: ${res.order.otp_code ?? ''}`,
              ),
              'success',
            );
            void refreshHistory();
          } else if (res.order.status === 'TIMEOUT') {
            pushToast(
              tr(
                lang,
                'سفارش منقضی شد و مبلغ بلوکه شده به موجودی آزاد بازگشت.',
                'Order timed out and held funds refunded.',
              ),
              'warning',
            );
            void refreshHistory();
            void reloadCatalog();
          }
        })
        .catch(() => {
          // Transient polling error ignored; next tick retries.
        });
    }, 2500);
    return () => window.clearInterval(timer);
  }, [activeOrder, token, soundEnabled, lang, pushToast, refreshHistory, reloadCatalog]);

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);
  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);

  const signIn = useCallback(
    async (
      phone_number: string,
      password: string,
      mode: 'login' | 'register' = 'login',
    ) => {
      const res = await login({ phone_number, password, mode });
      setUser(res.user);
      setToken(res.access_token ?? `mock-token:${res.user.phone_number}`);
      setWallet(res.wallet);
      setIsAuthModalOpen(false);
      pushToast(
        mode === 'register'
          ? tr(lang, 'حساب کاربری با موفقیت ساخته شد', 'Account created successfully')
          : tr(lang, 'ورود موفقیت‌آمیز بود', 'Signed in successfully'),
        'success',
      );
    },
    [lang, pushToast],
  );

  const signInDemo = useCallback(async () => {
    const res = await loginDemoUser();
    setUser(res.user);
    setToken(res.access_token ?? `mock-token:${res.user.phone_number}`);
    setWallet(res.wallet);
    setIsAuthModalOpen(false);
    pushToast(tr(lang, 'ورود به حساب آزمایشی انجام شد', 'Signed into demo account'), 'success');
  }, [lang, pushToast]);

  const signOut = useCallback(() => {
    void logout(token ?? undefined);
    setUser(null);
    setToken(null);
    setWallet(EMPTY_WALLET);
    setOrders([]);
    setTransactions([]);
    setActiveOrderId(null);
    pushToast(tr(lang, 'از حساب کاربری خارج شدید', 'Signed out'), 'info');
  }, [token, lang, pushToast]);

  const openTopUpModal = useCallback((suggestedAmount?: number) => {
    setTopUpInitialAmount(suggestedAmount ?? null);
    setIsTopUpModalOpen(true);
  }, []);

  const closeTopUpModal = useCallback(() => {
    setIsTopUpModalOpen(false);
    setTopUpInitialAmount(null);
  }, []);

  const topUpBalance = useCallback(
    async (amount: number, method: PaymentMethod, description?: string): Promise<boolean> => {
      if (!user || !token) {
        openAuthModal('login');
        return false;
      }
      try {
        const res = await topUpWallet({ amount, method, description }, token);
        setWallet(res.wallet);
        setTransactions((prev) => [res.transaction, ...prev]);
        void refreshHistory();
        pushToast(tr(lang, 'کیف پول با موفقیت شارژ شد', 'Wallet topped up'), 'success');
        return true;
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : tr(lang, 'خطا در شارژ کیف پول', 'Top-up failed'),
          'error',
        );
        return false;
      }
    },
    [user, token, openAuthModal, pushToast, lang, refreshHistory],
  );

  const buyOffer = useCallback(
    async (req: BuyRequest) => {
      setBuyError(null);
      if (!user || !token) {
        setAuthModalMode('login');
        setIsAuthModalOpen(true);
        return;
      }
      if (wallet.available_balance < req.expectedPrice) {
        const deficit = Math.max(0, req.expectedPrice - wallet.available_balance);
        setBuyError({
          message: tr(
            lang,
            'موجودی قابل برداشت شما برای این سفارش کافی نیست.',
            'Insufficient available balance for this activation.',
          ),
          insufficientBalance: true,
          shortageAmount: deficit,
        });
        openTopUpModal(Math.max(10000, Math.ceil(deficit / 10000) * 10000));
        return;
      }

      setIsBuyingId(req.offerId);
      try {
        const res = await createOrder(req, token);
        setWallet(res.wallet);
        setOrders((prev) => [res.order, ...prev]);
        setTransactions((prev) => [res.transaction, ...prev]);
        setActiveOrderId(res.order.id);
        setMainTab('workspace');
        setIsMobileBuyOpen(false);
        pushToast(
          tr(
            lang,
            `شماره مجازی #${res.order.id} تخصیص یافت (${res.order.virtual_number})`,
            `Number allocated (#${res.order.id}: ${res.order.virtual_number})`,
          ),
          'info',
        );
        void reloadCatalog();
        void refreshHistory();
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : tr(lang, 'خطا در خرید شماره', 'Purchase failed');
        const isFunds = err instanceof ApiError && err.error_code === 'INSUFFICIENT_FUNDS';
        setBuyError({
          message: msg,
          insufficientBalance: isFunds,
          shortageAmount: isFunds ? Math.max(0, req.expectedPrice - wallet.available_balance) : 0,
        });
        pushToast(msg, 'error');
      } finally {
        setIsBuyingId(null);
      }
    },
    [user, token, wallet.available_balance, lang, openTopUpModal, pushToast, reloadCatalog, refreshHistory],
  );

  const simulateReceiveNow = useCallback(
    async (orderId?: number) => {
      const targetOrder = orderId ? orders.find((o) => o.id === orderId) : activeOrder;
      if (!token || !targetOrder || targetOrder.status !== 'WAITING_FOR_SMS') return;
      setIsSimulatingReceive(true);
      try {
        const res = await getOrder(targetOrder.id, token, true);
        setWallet(res.wallet);
        setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
        if (res.transaction) {
          setTransactions((prev) => [res.transaction!, ...prev]);
        }
        if (res.order.status === 'RECEIVED') {
          if (soundEnabled && lastSoundOrderRef.current !== res.order.id) {
            lastSoundOrderRef.current = res.order.id;
            playOtpChime();
          }
          pushToast(
            tr(
              lang,
              `کد تایید دریافت و ثبت شد: ${res.order.otp_code ?? ''}`,
              `OTP Received & Committed: ${res.order.otp_code ?? ''}`,
            ),
            'success',
          );
        }
      } catch (err) {
        pushToast(
          err instanceof Error
            ? err.message
            : tr(lang, 'خطا در دریافت وضعیت پیامک', 'Failed to fetch SMS status'),
          'error',
        );
      } finally {
        setIsSimulatingReceive(false);
      }
    },
    [token, orders, activeOrder, soundEnabled, pushToast, lang],
  );

  const cancelActiveOrder = useCallback(
    async (orderId?: number) => {
      const targetId = orderId ?? activeOrder?.id;
      if (!token || !targetId) return;
      setIsCancelingOrder(true);
      try {
        const res = await cancelOrder(targetId, token);
        setWallet(res.wallet);
        setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
        setTransactions((prev) => [res.transaction, ...prev]);
        pushToast(
          tr(
            lang,
            `سفارش #${res.order.id} لغو و وجه آزاد شد`,
            `Order #${res.order.id} canceled & refunded`,
          ),
          'info',
        );
        void reloadCatalog();
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : tr(lang, 'لغو سفارش انجام نشد', 'Cancel failed'),
          'error',
        );
      } finally {
        setIsCancelingOrder(false);
      }
    },
    [token, activeOrder, pushToast, lang, reloadCatalog],
  );

  const clearBuyError = useCallback(() => setBuyError(null), []);
  const clearActiveOrderBanner = useCallback(() => setActiveOrderId(null), []);
  const openInfoModal = useCallback((topic?: unknown) => {
    if (topic === 'architecture' || topic === 'refund' || topic === 'terms') {
      setInfoModalTopic(topic);
    } else {
      setInfoModalTopic('architecture');
    }
  }, []);
  const closeInfoModal = useCallback(() => setInfoModalTopic(null), []);

  const value: AppContextValue = {
    user,
    token,
    wallet,
    lang,
    theme,
    currency,
    soundEnabled,
    mainTab,
    sidebarMode,
    catalog,
    isCatalogLoading,
    catalogError,
    selectedService,
    selectedCountry,
    favorites,
    orders,
    transactions,
    activeOrders,
    activeOrder,
    isHistoryLoading,
    buyError,
    isBuyingId,
    isCancelingOrder,
    isSimulatingReceive,
    isAuthModalOpen,
    authModalMode,
    isTopUpModalOpen,
    topUpInitialAmount,
    infoModalTopic,
    isMobileBuyOpen,
    isMobileMenuOpen,
    toasts,
    setLang,
    toggleLang,
    setTheme,
    toggleTheme,
    setCurrency,
    toggleCurrency,
    toggleSound,
    setMainTab,
    setSidebarMode,
    reloadCatalog,
    setSelectedService,
    setSelectedCountry,
    toggleFavorite,
    refreshHistory,
    clearBuyError,
    buyOffer,
    simulateReceiveNow,
    cancelActiveOrder,
    clearActiveOrderBanner,
    selectActiveOrder,
    setActiveOrderId,
    openAuthModal,
    closeAuthModal,
    signIn,
    signInDemo,
    signOut,
    openTopUpModal,
    closeTopUpModal,
    topUpBalance,
    openInfoModal,
    closeInfoModal,
    setIsMobileBuyOpen,
    setIsMobileMenuOpen,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
