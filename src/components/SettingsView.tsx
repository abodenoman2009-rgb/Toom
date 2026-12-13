import React, { useState } from 'react';
import { Download, Volume2 } from 'lucide-react';
import type { Translations } from '../lib/i18n';
import { FREE_MODELS } from '../lib/types';
import type {
  AiModelChoice,
  AppLanguage,
  BrowserVoiceOption,
  PreferredLanguage,
  ThemeMode,
  UserSettingsDTO,
} from '../lib/types';

interface SettingsViewProps {
  t: Translations;
  lang: AppLanguage;
  settings: UserSettingsDTO;
  availableVoices: BrowserVoiceOption[];
  ttsSupported: boolean;
  onUpdateSettings: (patch: Partial<UserSettingsDTO>) => Promise<void>;
  onPreviewVoice: () => void;
  onExportBackup: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  lang,
  settings,
  availableVoices,
  ttsSupported,
  onUpdateSettings,
  onPreviewVoice,
  onExportBackup,
}) => {
  const [ollamaModelInput, setOllamaModelInput] = useState(settings.ollamaModel || 'llama3.2');
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExportBackup();
    } finally {
      setExporting(false);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.navSettings}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'ar'
              ? 'خصص المظهر، اللغة، نموذج الذكاء الاصطناعي المجاني، وصوت المتصفح.'
              : 'Customize theme, language, free-tier AI provider, browser voice, and backups.'}
          </p>
        </div>

        {/* Appearance & Language */}
        <section className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'ar' ? 'المظهر واللغة' : 'Appearance & Language'}
          </h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="set-ui-lang" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {lang === 'ar' ? 'لغة الواجهة' : 'Interface Language'}
              </label>
              <select
                id="set-ui-lang"
                value={settings.uiLanguage}
                onChange={(e) => void onUpdateSettings({ uiLanguage: e.target.value as AppLanguage })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-pref-lang" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {lang === 'ar' ? 'لغة حديث رفيق' : 'Companion Language'}
              </label>
              <select
                id="set-pref-lang"
                value={settings.preferredLanguage}
                onChange={(e) =>
                  void onUpdateSettings({ preferredLanguage: e.target.value as PreferredLanguage })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              >
                <option value="ar">{lang === 'ar' ? 'العربية (افتراضي)' : 'Arabic (Default)'}</option>
                <option value="en">English</option>
                <option value="auto">{lang === 'ar' ? 'تلقائي حسب حديثك' : 'Auto-detect'}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-theme" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {lang === 'ar' ? 'السمة' : 'Theme'}
              </label>
              <select
                id="set-theme"
                value={settings.theme}
                onChange={(e) => void onUpdateSettings({ theme: e.target.value as ThemeMode })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              >
                <option value="dark">{lang === 'ar' ? 'داكن هادئ' : 'Calm Dark'}</option>
                <option value="light">{lang === 'ar' ? 'فاتح مريح' : 'Clean Light'}</option>
              </select>
            </div>
          </div>
        </section>

        {/* Free-Tier AI Provider Selection */}
        <section className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'ar' ? 'نموذج الذكاء الاصطناعي (مجاني فقط)' : 'Free-Tier AI Model Selection'}
          </h2>
          <div className="grid gap-3">
            {FREE_MODELS.map((m) => {
              const selected = settings.aiModel === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ aiModel: m.id as AiModelChoice })}
                  className={`p-4 rounded-xl border text-start transition-colors ${
                    selected
                      ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-500/15'
                      : 'border-slate-200 dark:border-white/[0.12] hover:border-slate-300 dark:hover:border-white/[0.22]'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'ar' ? m.labelAr : m.labelEn}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {lang === 'ar' ? m.tierNoteAr : m.tierNoteEn}
                  </p>
                </button>
              );
            })}
          </div>

          {settings.aiModel === 'ollama' && (
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <input
                type="text"
                value={ollamaModelInput}
                onChange={(e) => setOllamaModelInput(e.target.value)}
                placeholder="llama3.2"
                aria-label="Ollama model name"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
              />
              <button
                type="button"
                onClick={() => void onUpdateSettings({ ollamaModel: ollamaModelInput.trim() || 'llama3.2' })}
                className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-medium whitespace-nowrap"
              >
                {t.saveBtn}
              </button>
            </div>
          )}
        </section>

        {/* Browser Free Voice (SpeechSynthesis) */}
        <section className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {lang === 'ar' ? 'صوت المتصفح المجاني (SpeechSynthesis)' : 'Free Browser Voice (SpeechSynthesis)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'ar'
                  ? 'يعتمد على أصوات الجهاز والمتصفح بدون أي تكلفة أو مفاتيح صوتية مدفوعة.'
                  : 'Uses your device and browser voices with $0 API cost.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!ttsSupported}
              onClick={onPreviewVoice}
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" />
              <span>{lang === 'ar' ? 'اختبار الصوت الآن' : 'Preview Voice'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-voice" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {lang === 'ar' ? 'اختر صوت المتصفح (يفضّل الصوت الذكوري الواضح)' : 'Select Device Voice (Male Preferred)'}
            </label>
            <select
              id="set-voice"
              value={settings.voiceUri}
              onChange={(e) => {
                const picked = availableVoices.find((v) => v.voiceURI === e.target.value);
                void onUpdateSettings({
                  voiceUri: e.target.value,
                  voiceName: picked?.name || '',
                });
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0D1320] text-sm"
            >
              <option value="">
                {lang === 'ar' ? 'اختيار ذكوري تلقائي حسب اللغة' : 'Auto-select male voice by language'}
              </option>
              {availableVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang}){v.isMaleHeuristic ? ' ★' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label htmlFor="set-speed" className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>{lang === 'ar' ? 'السرعة' : 'Speed'}</span>
                <span className="font-mono-num">{settings.voiceSpeed.toFixed(2)}x</span>
              </label>
              <input
                id="set-speed"
                type="range"
                min={0.6}
                max={1.8}
                step={0.05}
                value={settings.voiceSpeed}
                onChange={(e) => void onUpdateSettings({ voiceSpeed: Number(e.target.value) })}
                className="w-full accent-sky-500"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="set-pitch" className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>{lang === 'ar' ? 'الطبقة الصوتية' : 'Pitch'}</span>
                <span className="font-mono-num">{settings.voicePitch.toFixed(2)}</span>
              </label>
              <input
                id="set-pitch"
                type="range"
                min={0.7}
                max={1.4}
                step={0.05}
                value={settings.voicePitch}
                onChange={(e) => void onUpdateSettings({ voicePitch: Number(e.target.value) })}
                className="w-full accent-sky-500"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="set-vol" className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>{lang === 'ar' ? 'مستوى الصوت' : 'Volume'}</span>
                <span className="font-mono-num">{Math.round(settings.voiceVolume * 100)}%</span>
              </label>
              <input
                id="set-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.voiceVolume}
                onChange={(e) => void onUpdateSettings({ voiceVolume: Number(e.target.value) })}
                className="w-full accent-sky-500"
              />
            </div>
          </div>
        </section>

        {/* Backup & Export */}
        <section className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {lang === 'ar' ? 'النسخ الاحتياطي وتصدير البيانات' : 'Data Backup & Export'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'ar'
                ? 'نزّل نسخة JSON كاملة من ملفك الشخصي ومحادثاتك وذكرياتك في أي وقت.'
                : 'Download a full JSON archive of your profile, conversations, and memories anytime.'}
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-white/[0.14] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? '...' : t.exportBackupBtn}</span>
          </button>
        </section>
      </div>
    </main>
  );
};
