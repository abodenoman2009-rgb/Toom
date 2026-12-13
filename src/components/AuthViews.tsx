import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, MailCheck, Mic, MessageSquare, Moon, ShieldCheck, Sun } from 'lucide-react';
import { ApiError, apiFetch } from '../lib/apiClient';
import type { Translations } from '../lib/i18n';
import type {
  AppLanguage,
  AppRouteView,
  AuthUserDTO,
  ThemeMode,
  UserProfileDTO,
  UserSettingsDTO,
} from '../lib/types';
import { RafiqPortrait } from './RafiqPortrait';

export interface AuthSuccessPayload {
  user: AuthUserDTO;
  profile: UserProfileDTO;
  settings: UserSettingsDTO;
  accessToken: string;
  sessionId: string;
}

interface AuthViewsProps {
  view: 'welcome' | 'register' | 'login' | 'verify-email' | 'forgot-password';
  t: Translations;
  lang: AppLanguage;
  theme: ThemeMode;
  pendingEmail: string;
  onSetPendingEmail: (email: string) => void;
  onNavigate: (view: AppRouteView) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onAuthSuccess: (payload: AuthSuccessPayload) => void;
}

export const AuthViews: React.FC<AuthViewsProps> = ({
  view,
  t,
  lang,
  theme,
  pendingEmail,
  onSetPendingEmail,
  onNavigate,
  onToggleLang,
  onToggleTheme,
  onAuthSuccess,
}) => {
  const [email, setEmail] = useState(pendingEmail || '');
  const [password, setPassword] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [deliveryHint, setDeliveryHint] = useState<'smtp' | 'dev-console' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await apiFetch<{ userId: string; email: string; deliveryMode: 'smtp' | 'dev-console' }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            email: cleanEmail,
            password,
            preferredName: preferredName.trim(),
            displayName: displayName.trim(),
            uiLanguage: lang,
          }),
        },
      );
      onSetPendingEmail(res.email);
      setDeliveryHint(res.deliveryMode);
      setOtp('');
      onNavigate('verify-email');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch<AuthSuccessPayload>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      onAuthSuccess(res);
    } catch (err) {
      if (err instanceof ApiError && err.errorCode === 'EMAIL_NOT_VERIFIED') {
        onSetPendingEmail(email.trim().toLowerCase());
        onNavigate('verify-email');
        setInfoMsg(
          lang === 'ar'
            ? 'يرجى إتمام تأكيد بريدك الإلكتروني برمز التحقق المكون من 6 أرقام.'
            : 'Please complete email OTP verification before signing in.',
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const targetEmail = (email || pendingEmail).trim().toLowerCase();
      const res = await apiFetch<AuthSuccessPayload>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: targetEmail,
          otp: otp.trim(),
        }),
      });
      onAuthSuccess(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const targetEmail = (email || pendingEmail).trim().toLowerCase();
      const res = await apiFetch<{ deliveryMode: 'smtp' | 'dev-console' }>('/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail, language: lang }),
      });
      setDeliveryHint(res.deliveryMode);
      setInfoMsg(
        lang === 'ar'
          ? 'تم إرسال رمز تحقق جديد صالح لمدة 10 دقائق.'
          : 'A new 6-digit verification code has been sent (valid for 10 minutes).',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resend code.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (resetStep === 'request') {
        const res = await apiFetch<{ deliveryMode: 'smtp' | 'dev-console' }>(
          '/api/auth/forgot-password',
          {
            method: 'POST',
            body: JSON.stringify({ email: email.trim().toLowerCase(), language: lang }),
          },
        );
        setDeliveryHint(res.deliveryMode);
        setResetStep('confirm');
        setInfoMsg(
          lang === 'ar'
            ? 'إذا كان البريد مسجلاً لدينا، فقد تم إرسال رمز الاستعادة المكون من 6 أرقام.'
            : 'If this email is registered, a 6-digit recovery code has been sent.',
        );
      } else {
        await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            otp: otp.trim(),
            newPassword,
          }),
        });
        setInfoMsg(
          lang === 'ar'
            ? 'تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.'
            : 'Password updated successfully. You can sign in now.',
        );
        setPassword('');
        setResetStep('request');
        onNavigate('login');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Password recovery failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleInstantDemo = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch<AuthSuccessPayload>('/api/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ uiLanguage: lang }),
      });
      onAuthSuccess(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start instant session.');
    } finally {
      setLoading(false);
    }
  };

  const TopBar = (
    <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
      <button
        type="button"
        onClick={() => onNavigate('welcome')}
        className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
      >
        {t.brandName}
      </button>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleLang}
          className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/[0.14] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08] whitespace-nowrap"
        >
          {lang === 'ar' ? 'English' : 'العربية'}
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/[0.14] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );

  if (view === 'welcome') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#080B12] text-slate-900 dark:text-slate-100 flex flex-col">
        {TopBar}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-center gap-12">
          <section className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                {t.brandTagline} · {t.freeTierBadgeNote}
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight text-slate-900 dark:text-white text-balance">
                {t.welcomeTitle}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                {t.welcomeSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleInstantDemo()}
                  className="min-h-[48px] px-6 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-all whitespace-nowrap shadow-lg shadow-sky-900/35 inline-flex items-center gap-2"
                >
                  <Mic className="w-4 h-4" />
                  <span>{loading ? '...' : t.welcomeCtaInstant}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="min-h-[48px] px-5 rounded-xl border border-slate-300 dark:border-white/[0.16] bg-white dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] text-slate-900 dark:text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  {t.welcomeCtaStart}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="min-h-[48px] px-5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap"
                >
                  {t.welcomeCtaLogin}
                </button>
              </div>
              {errorMsg && (
                <div role="alert" className="p-3 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-xs text-rose-700 dark:text-rose-200">
                  {errorMsg}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleInstantDemo()}
                className="w-full text-center rounded-3xl border border-slate-200 dark:border-white/[0.14] bg-[#080B12] overflow-hidden shadow-2xl shadow-black/40 hover:border-sky-400/50 transition-colors cursor-pointer block"
              >
                <RafiqPortrait state="speaking" audioLevel={0.45} lang={lang} />
                <div className="px-5 pb-5 -mt-12 relative z-30 text-center space-y-2">
                  <p className="text-base font-bold text-white">{t.speakingTitle}</p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {t.defaultCompanionGreeting}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 pt-1">
                    <Mic className="w-3.5 h-3.5" />
                    <span>{t.welcomeCtaInstant}</span>
                  </span>
                </div>
              </button>

              <div className="grid sm:grid-cols-3 lg:grid-cols-1 gap-3">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] flex items-start gap-3">
                  <Mic className="w-4 h-4 text-sky-500 shrink-0 mt-1" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'ar' ? 'صوت مجاني 100% عبر المتصفح' : '100% Free Browser Voice'}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {lang === 'ar'
                        ? 'Web Speech API وSpeechSynthesis للصوت الذكوري بدون اشتراك.'
                        : 'Browser Web Speech & male voice playback at zero API cost.'}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] flex items-start gap-3">
                  <MessageSquare className="w-4 h-4 text-blue-500 shrink-0 mt-1" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'ar' ? 'سياق واحد بين الصوت والكتابة' : 'One Context: Voice & Text'}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {lang === 'ar'
                        ? 'تبديل فوري بين الصوت والكتابة مع حماية الحصة وخيار Ollama.'
                        : 'Seamless voice & text switching with quota guard & Ollama fallback.'}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-1" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'ar' ? 'ذاكرة شخصية بموافقتك فقط' : 'Consent-First Memory'}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {lang === 'ar'
                        ? 'يستأذنك قبل الحفظ ويحجب كلمات المرور والمفاتيح تلقائياً.'
                        : 'Requires approval before saving and blocks secrets automatically.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#080B12] text-slate-900 dark:text-slate-100 flex flex-col">
      {TopBar}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl p-6 sm:p-8 space-y-6 shadow-2xl shadow-black/25">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onNavigate(view === 'verify-email' ? 'register' : 'welcome')}
              className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <BackIcon className="w-4 h-4" />
              <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {view === 'register'
                ? t.registerTitle
                : view === 'login'
                ? t.loginTitle
                : view === 'verify-email'
                ? t.verifyOtpTitle
                : t.forgotPasswordTitle}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t.freeTierBadgeNote}
            </p>
          </div>

          {errorMsg && (
            <div role="alert" className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-sm text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 text-sm text-indigo-800 dark:text-indigo-200">
              {infoMsg}
            </div>
          )}

          {deliveryHint === 'dev-console' && (view === 'verify-email' || view === 'forgot-password') && (
            <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              {lang === 'ar'
                ? 'وضع التطوير المحلي: لم يتم إعداد بيانات Gmail SMTP بعد، لذلك تمت طباعة رمز التحقق المكوّن من 6 أرقام في سجل الخادم فقط لحماية الأمان.'
                : 'Local dev mode: Gmail SMTP is not configured yet, so the 6-digit code was printed in the server terminal log only.'}
            </div>
          )}

          {view === 'register' && (
            <form onSubmit={(e) => void handleRegister(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.emailLabel}
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.passwordLabel}
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={lang === 'ar' ? '8 أحرف على الأقل مع رقم' : 'At least 8 chars + number'}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="reg-pref-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.preferredNameLabel}
                  </label>
                  <input
                    id="reg-pref-name"
                    type="text"
                    value={preferredName}
                    onChange={(e) => setPreferredName(e.target.value)}
                    placeholder={lang === 'ar' ? 'مثال: عمر' : 'e.g. Omar'}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="reg-display-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.displayNameLabel}
                  </label>
                  <input
                    id="reg-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-all shadow-md shadow-sky-950/30"
              >
                {loading ? '...' : t.registerBtn}
              </button>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    onNavigate('login');
                  }}
                  className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                >
                  {lang === 'ar' ? 'لديك حساب بالفعل؟ تسجيل الدخول' : 'Already have an account? Sign in'}
                </button>
              </p>
            </form>
          )}

          {view === 'login' && (
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.emailLabel}
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-white/[0.06] text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.passwordLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setResetStep('request');
                      onNavigate('forgot-password');
                    }}
                    className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    {t.forgotPasswordLink}
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-white/[0.06] text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-all shadow-md shadow-sky-950/30"
              >
                {loading ? '...' : t.loginBtn}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleInstantDemo()}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-xs font-medium text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2"
              >
                <Mic className="w-3.5 h-3.5 text-sky-500" />
                <span>{t.welcomeCtaInstant}</span>
              </button>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    onNavigate('register');
                  }}
                  className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                >
                  {lang === 'ar' ? 'حساب جديد؟ أنشئ حسابك مجاناً' : 'Need an account? Register for free'}
                </button>
              </p>
            </form>
          )}

          {view === 'verify-email' && (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <MailCheck className="w-4 h-4 text-sky-500 shrink-0" />
                <span>{email || pendingEmail}</span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="otp-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.otpLabel}
                </label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-white/[0.06] text-center text-lg font-mono-num tracking-widest text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-all"
              >
                {loading ? '...' : t.verifyOtpBtn}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleResendOtp()}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-white/[0.14] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
              >
                {t.resendOtpBtn}
              </button>
            </form>
          )}

          {view === 'forgot-password' && (
            <form onSubmit={(e) => void handleForgotSubmit(e)} className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <KeyRound className="w-4 h-4 text-sky-500 shrink-0" />
                <span>
                  {resetStep === 'request'
                    ? lang === 'ar'
                      ? 'أدخل بريدك لإرسال رمز الاستعادة'
                      : 'Enter your email to receive a 6-digit recovery code'
                    : lang === 'ar'
                    ? 'أدخل الرمز وكلمة المرور الجديدة'
                    : 'Enter your 6-digit code and new password'}
                </span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.emailLabel}
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              {resetStep === 'confirm' && (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="reset-otp" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.otpLabel}
                    </label>
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-center font-mono-num tracking-widest text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="reset-new-pw" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.newPasswordLabel}
                    </label>
                    <input
                      id="reset-new-pw"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                {loading ? '...' : resetStep === 'request' ? t.sendResetOtpBtn : t.resetPasswordBtn}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
