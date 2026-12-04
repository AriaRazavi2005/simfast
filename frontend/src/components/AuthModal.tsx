import { AlertCircle, Eye, EyeOff, KeyRound, LogIn, Smartphone, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { tr } from '../i18n/translations';
import { ApiError } from '../types/simfast';

export function AuthModal() {
  const { lang, isAuthModalOpen, authModalMode, closeAuthModal, signIn, signInDemo } = useApp();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);
  const [phone, setPhone] = useState('09123456789');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [phoneTouched, setPhoneTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  useEffect(() => {
    setMode(authModalMode);
    setServerError(null);
    setPhoneTouched(false);
    setPasswordTouched(false);
    setSubmitAttempted(false);
  }, [authModalMode, isAuthModalOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isAuthModalOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isAuthModalOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      if (isAuthModalOpen) closeAuthModal();
    };
    dialog.addEventListener('close', handleClose);

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        pressedOutside = isOutside(e);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        if (pressedOutside && isOutside(e)) dialog.close();
        pressedOutside = false;
      }
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [closeAuthModal, isAuthModalOpen]);

  const trimmedPhone = phone.trim();
  const isPhoneValid = /^09\d{9}$/.test(trimmedPhone);
  const isPasswordValid = password.length >= 6;
  const showPhoneError = (phoneTouched || submitAttempted) && !isPhoneValid;
  const showPasswordError = (passwordTouched || submitAttempted) && !isPasswordValid;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setServerError(null);

    if (!isPhoneValid) {
      phoneRef.current?.focus();
      setLiveAnnouncement(
        tr(
          lang,
          'شماره موبایل معتبر با 11 رقم و شروع با 09 وارد کنید.',
          'Please enter a valid 11-digit mobile number starting with 09.',
        ),
      );
      return;
    }
    if (!isPasswordValid) {
      passwordRef.current?.focus();
      setLiveAnnouncement(
        tr(lang, 'رمز عبور باید حداقل 6 کاراکتر باشد.', 'Password must be at least 6 characters.'),
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await signIn(trimmedPhone, password, mode);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.detail
          : tr(lang, 'خطا در برقراری ارتباط.', 'Authentication request failed.');
      setServerError(msg);
      setLiveAnnouncement(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setServerError(null);
    setIsDemoLoading(true);
    try {
      await signInDemo();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.detail
          : tr(lang, 'خطا در ورود به حساب دمو.', 'Failed to sign in to demo account.');
      setServerError(msg);
    } finally {
      setIsDemoLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="five-auth-modal-title"
      className="bg-white dark:bg-[#1E2B3B] border border-[#E2E8F0] dark:border-[#2E3E52] rounded-2xl max-w-md w-[calc(100%-2rem)] p-0 text-[#1E293B] dark:text-white shadow-lg m-auto"
    >
      <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#2E3E52] flex items-center justify-between bg-[#F8FAFC] dark:bg-[#233142]">
        <h2 id="five-auth-modal-title" className="text-sm font-bold text-[#1E293B] dark:text-white">
          {mode === 'login'
            ? tr(lang, 'ورود به حساب کاربری سیم‌فست', 'Sign in to SimFast')
            : tr(lang, 'ثبت نام حساب جدید', 'Create SimFast Account')}
        </h2>
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label={tr(lang, 'بستن پنجره ورود', 'Close authentication dialog')}
          className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-5 pt-4">
        <div
          role="tablist"
          aria-label={tr(lang, 'نوع عملیات حساب', 'Account mode')}
          className="grid grid-cols-2 gap-1 bg-[#F1F5F9] dark:bg-[#253447] p-1 rounded-xl border border-[#E2E8F0] dark:border-[#314358]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setServerError(null);
            }}
            className={`py-2 min-h-[40px] text-xs font-semibold rounded-lg ${
              mode === 'login'
                ? 'bg-white dark:bg-[#1E2B3B] text-[#1E293B] dark:text-white shadow-sm'
                : 'text-[#475569] dark:text-[#CBD5E1]'
            }`}
          >
            {tr(lang, 'ورود به حساب', 'Sign In')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setServerError(null);
            }}
            className={`py-2 min-h-[40px] text-xs font-semibold rounded-lg ${
              mode === 'register'
                ? 'bg-white dark:bg-[#1E2B3B] text-[#1E293B] dark:text-white shadow-sm'
                : 'text-[#475569] dark:text-[#CBD5E1]'
            }`}
          >
            {tr(lang, 'ثبت نام جدید', 'Register')}
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
        {serverError && (
          <div
            role="alert"
            className="bg-[#FFF1F2] dark:bg-[#3F1D26] border border-[#FECDD3] dark:border-[#9F1239] text-[#BE123C] dark:text-[#FDA4AF] rounded-xl px-3 py-2.5 text-xs font-semibold flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="five-auth-phone" className="block text-xs font-semibold">
            {tr(lang, 'شماره موبایل', 'Mobile Number')}
          </label>
          <span
            id="five-auth-phone-hint"
            className="block text-[11px] text-[#475569] dark:text-[#94A3B8]"
          >
            {tr(lang, 'شماره 11 رقمی (حساب دمو: ', '11-digit number (Demo: ')}
            <span className="mono-ltr">09123456789</span>)
          </span>
          <div className="relative">
            <Smartphone
              className="w-4 h-4 text-[#475569] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={phoneRef}
              id="five-auth-phone"
              name="phone_number"
              type="tel"
              inputMode="numeric"
              autoComplete="username"
              spellCheck={false}
              pattern="^09\d{9}$"
              required
              dir="ltr"
              aria-invalid={showPhoneError ? 'true' : 'false'}
              aria-describedby={
                showPhoneError
                  ? 'five-auth-phone-hint five-auth-phone-error'
                  : 'five-auth-phone-hint'
              }
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (serverError) setServerError(null);
              }}
              onBlur={() => setPhoneTouched(true)}
              className={`w-full rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border pl-10 pr-3 py-2.5 text-sm mono-ltr text-[#1E293B] dark:text-white ${
                showPhoneError
                  ? 'user-invalid-fallback border-[#DC2626]'
                  : 'border-[#CBD5E1] dark:border-[#314358]'
              }`}
            />
          </div>
          {showPhoneError && (
            <p id="five-auth-phone-error" className="text-xs text-[#BE123C] dark:text-[#FDA4AF]">
              {tr(
                lang,
                'شماره موبایل معتبر با 11 رقم و شروع با 09 وارد کنید.',
                'Enter a valid 11-digit number starting with 09.',
              )}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="five-auth-password" className="block text-xs font-semibold">
            {tr(lang, 'رمز عبور', 'Password')}
          </label>
          <span
            id="five-auth-pw-hint"
            className="block text-[11px] text-[#475569] dark:text-[#94A3B8]"
          >
            {tr(lang, 'حداقل 6 کاراکتر (رمز دمو: ', 'At least 6 characters (Demo: ')}
            <span className="mono-ltr">demo1234</span>)
          </span>
          <div className="relative">
            <KeyRound
              className="w-4 h-4 text-[#475569] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={passwordRef}
              id="five-auth-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={6}
              required
              dir="ltr"
              aria-invalid={showPasswordError ? 'true' : 'false'}
              aria-describedby={
                showPasswordError ? 'five-auth-pw-hint five-auth-pw-error' : 'five-auth-pw-hint'
              }
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (serverError) setServerError(null);
              }}
              onBlur={() => setPasswordTouched(true)}
              placeholder="••••••"
              className={`w-full rounded-xl bg-[#F8FAFC] dark:bg-[#253447] border pl-10 pr-11 py-2.5 text-sm mono-ltr text-[#1E293B] dark:text-white ${
                showPasswordError
                  ? 'user-invalid-fallback border-[#DC2626]'
                  : 'border-[#CBD5E1] dark:border-[#314358]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-pressed={showPassword}
              aria-label={
                showPassword
                  ? tr(lang, 'مخفی کردن رمز عبور', 'Hide password')
                  : tr(lang, 'نمایش رمز عبور', 'Show password')
              }
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] hover:bg-black/5 dark:hover:bg-white/10"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {showPasswordError && (
            <p id="five-auth-pw-error" className="text-xs text-[#BE123C] dark:text-[#FDA4AF]">
              {tr(
                lang,
                'رمز عبور باید حداقل 6 کاراکتر باشد.',
                'Password must be at least 6 characters.',
              )}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isDemoLoading}
          className="w-full bg-[#1567C7] hover:bg-[#1257AA] text-white text-xs sm:text-sm font-semibold py-2.5 px-4 rounded-xl tactile-btn min-h-[44px]"
        >
          {isSubmitting
            ? tr(lang, 'در حال بررسی...', 'Signing in...')
            : mode === 'login'
              ? tr(lang, 'ورود به حساب', 'Sign In')
              : tr(lang, 'ثبت نام', 'Create Account')}
        </button>

        <button
          type="button"
          disabled={isDemoLoading || isSubmitting}
          onClick={handleDemo}
          className="w-full inline-flex items-center justify-center gap-2 bg-[#EBF4FF] dark:bg-[#253447] hover:bg-[#DBEAFE] dark:hover:bg-[#2E3E52] border border-[#BFDBFE] dark:border-[#3B516E] text-[#1366C9] dark:text-[#4DA3FF] text-xs font-semibold py-2.5 px-3 rounded-xl tactile-btn min-h-[44px]"
        >
          <LogIn className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>
            {tr(
              lang,
              'حساب دمو سریع (09123456789 / demo1234 با 500,000 تومان)',
              'Quick Demo Account (09123456789 / demo1234 with 500,000 IRT)',
            )}
          </span>
        </button>
      </form>

      <div className="visually-hidden" aria-live="polite">
        {liveAnnouncement}
      </div>
    </dialog>
  );
}
