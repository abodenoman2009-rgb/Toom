import React, { useState } from 'react';
import { Laptop, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import type { Translations } from '../lib/i18n';
import type {
  AppLanguage,
  AuthUserDTO,
  DeviceSessionDTO,
  ServiceHealthSummary,
  UserProfileDTO,
} from '../lib/types';

/* ------------------- Account Settings View (View 11) ------------------- */
interface AccountViewProps {
  t: Translations;
  lang: AppLanguage;
  user: AuthUserDTO;
  profile: UserProfileDTO;
  onUpdateProfile: (patch: { displayName: string; preferredName: string; bio: string }) => Promise<void>;
  onAccountDeleted: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  t,
  lang,
  user,
  profile,
  onUpdateProfile,
  onAccountDeleted,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [preferredName, setPreferredName] = useState(profile.preferredName);
  const [bio, setBio] = useState(profile.bio);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await onUpdateProfile({ displayName, preferredName, bio });
      setStatusMsg(lang === 'ar' ? 'تم حفظ بيانات الحساب.' : 'Account profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg(lang === 'ar' ? 'تم تغيير كلمة المرور بنجاح.' : 'Password changed successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to change password.');
    }
  };

  const handleDeleteAccount = async () => {
    const requiredWord = lang === 'ar' ? 'حذف' : 'DELETE';
    if (deleteConfirm.trim() !== requiredWord) {
      setErrorMsg(
        lang === 'ar'
          ? `اكتب كلمة "${requiredWord}" لتأكيد الحذف النهائي.`
          : `Type "${requiredWord}" to confirm deletion.`,
      );
      return;
    }
    await apiFetch('/api/auth/account', { method: 'DELETE' });
    onAccountDeleted();
  };

  return (
    <main className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.navAccount}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {user.email} · {user.emailVerified ? (lang === 'ar' ? 'بريد موثق' : 'Verified') : 'Unverified'}
          </p>
        </div>

        {statusMsg && (
          <div className="p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-sm text-emerald-800 dark:text-emerald-200">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-sm text-rose-700 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'ar' ? 'الملف الشخصي' : 'Personal Profile'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="acc-pref" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.preferredNameLabel}
              </label>
              <input
                id="acc-pref"
                type="text"
                value={preferredName}
                onChange={(e) => setPreferredName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="acc-disp" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.displayNameLabel}
              </label>
              <input
                id="acc-disp"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="acc-bio" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.bioLabel}
            </label>
            <textarea
              id="acc-bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-semibold"
          >
            {t.saveBtn}
          </button>
        </form>

        <form
          onSubmit={(e) => void handleChangePassword(e)}
          className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'ar' ? 'تغيير كلمة المرور' : 'Change Password'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="acc-cur-pw" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.currentPasswordLabel}
              </label>
              <input
                id="acc-cur-pw"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="acc-new-pw" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.newPasswordLabel}
              </label>
              <input
                id="acc-new-pw"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
          >
            {lang === 'ar' ? 'تحديث كلمة المرور' : 'Update Password'}
          </button>
        </form>

        <section className="p-5 sm:p-6 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-white dark:bg-[#101726] space-y-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-rose-700 dark:text-rose-300">
                {lang === 'ar' ? 'حذف الحساب نهائياً' : 'Delete Account Permanently'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'ar'
                  ? 'سيتم مسح جميع محادثاتك وذكرياتك وجلساتك من قاعدة البيانات نهائياً.'
                  : 'All conversations, memories, and sessions will be permanently removed.'}
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder={lang === 'ar' ? 'اكتب كلمة حذف للتأكيد' : 'Type DELETE to confirm'}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-slate-50 dark:bg-slate-900/70 text-sm"
            />
            <button
              type="button"
              onClick={() => void handleDeleteAccount()}
              className="min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap"
            >
              {lang === 'ar' ? 'حذف حسابي' : 'Delete Account'}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
};

/* ------------------- Devices & Sessions View (View 12) ------------------- */
interface DevicesViewProps {
  t: Translations;
  lang: AppLanguage;
  sessions: DeviceSessionDTO[];
  onRefresh: () => void;
  onRevokeSession: (sessionId: string) => Promise<void>;
  onRevokeAll: () => Promise<void>;
}

export const DevicesView: React.FC<DevicesViewProps> = ({
  t,
  lang,
  sessions,
  onRefresh,
  onRevokeSession,
  onRevokeAll,
}) => {
  return (
    <main className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.navDevices}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {lang === 'ar'
                ? 'إدارة الأجهزة المتصلة بحسابك وإنهاء أي جلسة أو جميع الجلسات فوراً.'
                : 'Inspect connected devices and revoke individual or all active sessions.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={() => void onRevokeAll()}
              className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap"
            >
              {t.signOutAllDevicesBtn}
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-white/[0.08] rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
          {sessions.map((s) => (
            <div key={s.sessionId} className="p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <Laptop className="w-5 h-5 text-sky-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {s.deviceName}{' '}
                    {s.isCurrent ? (lang === 'ar' ? '· الجلسة الحالية' : '· Current session') : ''}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {s.platform} · {s.revoked ? (lang === 'ar' ? 'ملغاة' : 'Revoked') : (lang === 'ar' ? 'نشطة' : 'Active')} ·{' '}
                    {new Date(s.lastActiveAtMs).toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-US')}
                  </p>
                </div>
              </div>
              {!s.revoked && !s.isCurrent && (
                <button
                  type="button"
                  onClick={() => void onRevokeSession(s.sessionId)}
                  aria-label={`Revoke ${s.deviceName}`}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 inline-flex items-center gap-1.5 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إنهاء' : 'Revoke'}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
};

/* ------------------- Internal Usage & Service Health Dashboard ------------------- */
interface UsageHealthViewProps {
  t: Translations;
  lang: AppLanguage;
  health: ServiceHealthSummary | null;
  onRefresh: () => void;
}

export const UsageHealthView: React.FC<UsageHealthViewProps> = ({
  t,
  lang,
  health,
  onRefresh,
}) => {
  return (
    <main className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.navHealth}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {lang === 'ar'
                ? 'مراقبة الحصة المجانية، حالة قواعد البيانات والخدمات، وحدود كل خطة مجانية.'
                : 'Live free-tier quota meters, service health, and transparent provider limits.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>

        {health && (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'ar' ? 'قاعدة البيانات' : 'Database Engine'}
                </p>
                <p className="text-base font-semibold text-slate-900 dark:text-white mt-1">
                  {health.databaseMode === 'postgres-prisma' ? 'PostgreSQL (Prisma)' : 'SQLite Preview (.data)'}
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">Gemini API</p>
                <p className="text-base font-semibold text-slate-900 dark:text-white mt-1">
                  {health.geminiConfigured ? (lang === 'ar' ? 'متصل (مجاني)' : 'Configured (Free Tier)') : (lang === 'ar' ? 'غير مضاف' : 'Not Configured')}
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">Gmail SMTP OTP</p>
                <p className="text-base font-semibold text-slate-900 dark:text-white mt-1">
                  {health.smtpConfigured ? (lang === 'ar' ? 'مفعّل' : 'Configured') : (lang === 'ar' ? 'سجل الخادم (Dev)' : 'Dev Console Fallback')}
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">Ollama Local</p>
                <p className="text-base font-semibold text-slate-900 dark:text-white mt-1">
                  {health.ollamaReachable ? (lang === 'ar' ? 'متاح محلياً' : 'Reachable') : (lang === 'ar' ? 'غير مشغّل' : 'Offline')}
                </p>
              </div>
            </div>

            {health.userQuota && (
              <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl grid sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? 'رسائل اليوم' : 'Daily Messages'}
                  </p>
                  <p className="text-xl font-bold font-mono-num mt-1">
                    {health.userQuota.messagesUsedToday} / {health.userQuota.messagesLimitDaily}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? 'طلبات الذكاء الاصطناعي اليوم' : 'Daily AI Requests'}
                  </p>
                  <p className="text-xl font-bold font-mono-num mt-1">
                    {health.userQuota.aiRequestsUsedToday} / {health.userQuota.aiRequestsLimitDaily}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? 'مدة الصوت اليوم (ثانية)' : 'Voice Seconds Today'}
                  </p>
                  <p className="text-xl font-bold font-mono-num mt-1">
                    {health.userQuota.voiceSecondsUsedToday} / {health.userQuota.voiceSecondsLimitDaily}s
                  </p>
                </div>
              </section>
            )}

            <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div>
                <p className="text-xs text-slate-500">{lang === 'ar' ? 'المستخدمون' : 'Users'}</p>
                <p className="text-lg font-bold font-mono-num">{health.totals.totalUsers}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{lang === 'ar' ? 'المحادثات' : 'Conversations'}</p>
                <p className="text-lg font-bold font-mono-num">{health.totals.totalConversations}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{lang === 'ar' ? 'الرسائل' : 'Messages'}</p>
                <p className="text-lg font-bold font-mono-num">{health.totals.totalMessages}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{lang === 'ar' ? 'طلبات AI' : 'AI Requests'}</p>
                <p className="text-lg font-bold font-mono-num">{health.totals.totalAiRequests}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{lang === 'ar' ? 'تجاوز الحصة (429)' : 'Quota Hits'}</p>
                <p className="text-lg font-bold font-mono-num">{health.totals.quotaErrorCount}</p>
              </div>
            </section>

            <section className="p-5 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {lang === 'ar' ? 'حدود الخدمات المجانية الموثّقة' : 'Documented Free-Tier Limits'}
              </h2>
              <dl className="divide-y divide-slate-200 dark:divide-white/[0.08] text-xs">
                {Object.entries(health.freeTierLimits).map(([key, desc]) => {
                  const labels: Record<string, string> = {
                    gemini: 'Gemini API',
                    supabase: 'Supabase PostgreSQL',
                    gmailSmtp: 'Gmail SMTP',
                    voice: lang === 'ar' ? 'محرك الصوت' : 'Voice Engine',
                    hosting: lang === 'ar' ? 'الاستضافة المجانية' : 'Free Hosting',
                  };
                  return (
                    <div key={key} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                      <dt className="font-semibold text-slate-700 dark:text-slate-300">
                        {labels[key] || key}
                      </dt>
                      <dd className="text-slate-600 dark:text-slate-400">{desc}</dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          </>
        )}
      </div>
    </main>
  );
};
