import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CalendarCheck,
  Compass,
  Globe,
  Lightbulb,
  MessageSquare,
  Mic,
  Sparkles,
} from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type {
  AppLanguage,
  AppRouteView,
  ConversationDTO,
  DailyQuotaSnapshot,
  MemoryItemDTO,
} from '../lib/types';

interface HomeViewProps {
  t: Translations;
  lang: AppLanguage;
  displayName: string;
  conversations: ConversationDTO[];
  memories: MemoryItemDTO[];
  quota: DailyQuotaSnapshot | null;
  onStartNewText: () => void;
  onStartNewVoice: () => void;
  onStartTopic: (prompt: string, mode: 'text-chat' | 'voice-chat') => void;
  onResumeConversation: (convId: string, mode: 'text-chat' | 'voice-chat') => void;
  onNavigate: (view: AppRouteView) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  t,
  lang,
  displayName,
  conversations,
  memories,
  quota,
  onStartNewText,
  onStartNewVoice,
  onStartTopic,
  onResumeConversation,
  onNavigate,
}) => {
  const latestConv = conversations[0];
  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const starterTopics = [
    {
      id: 'daily-plan',
      icon: <CalendarCheck className="w-4 h-4 text-sky-400" />,
      title: lang === 'ar' ? 'تخطيط يومك بهدوء' : 'Calm Daily Planning',
      desc:
        lang === 'ar'
          ? 'رتّب أهم 3 أولويات ليومك بخطوات واضحة بدون ضغط.'
          : 'Organize your top 3 priorities into calm, actionable steps.',
      prompt:
        lang === 'ar'
          ? 'مرحباً رفيق، ساعدني أرتب أهم 3 أولويات ليومي اليوم بهدوء وواقعية.'
          : 'Hi Rafiq, help me calmly organize my top 3 priorities for today.',
    },
    {
      id: 'brainstorm',
      icon: <Lightbulb className="w-4 h-4 text-amber-400" />,
      title: lang === 'ar' ? 'عصف ذهني وترتيب أفكار' : 'Thoughtful Brainstorm',
      desc:
        lang === 'ar'
          ? 'ناقش فكرة جديدة أو قراراً مهماً واحصل على زوايا عملية.'
          : 'Talk through a fresh idea or decision with balanced perspective.',
      prompt:
        lang === 'ar'
          ? 'أريد أن أناقش معك فكرة جديدة وأرتب إيجابياتها وتحدياتها خطوة بخطوة.'
          : 'I want to brainstorm a new idea with you and weigh its pros and challenges.',
    },
    {
      id: 'english-practice',
      icon: <Globe className="w-4 h-4 text-emerald-400" />,
      title: lang === 'ar' ? 'ممارسة المحادثة الإنجليزية' : 'Arabic / English Practice',
      desc:
        lang === 'ar'
          ? 'تدرب على الحديث بلغة طبيعية ومريحة مع تصحيح لطيف.'
          : 'Practice relaxed natural conversation with gentle feedback.',
      prompt:
        lang === 'ar'
          ? 'تحدث معي الآن باللغة الإنجليزية البسيطة لمدة دقيقتين وصحح لي بأسلوب لطيف.'
          : 'Let us practice natural Arabic or English conversation at a relaxed pace.',
    },
    {
      id: 'mindful-reset',
      icon: <Compass className="w-4 h-4 text-sky-300" />,
      title: lang === 'ar' ? 'استراحة ذهنية وتلخيص' : 'Evening Reflection',
      desc:
        lang === 'ar'
          ? 'لخّص ما أنجزته اليوم واستعد لغد بذهن صافٍ.'
          : 'Reflect on what went well today and wind down with clarity.',
      prompt:
        lang === 'ar'
          ? 'دعنا نلخص ما أنجزته اليوم ونختم بأمر إيجابي وخطة خفيفة لغد.'
          : 'Let us reflect on today and end with one clear takeaway for tomorrow.',
    },
  ];

  return (
    <main className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-50 dark:bg-[#080B12]">
      <div className="max-w-5xl mx-auto space-y-8">
        <section className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white text-balance">
            {t.homeGreeting} {displayName}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
            {t.homeSubtitle}
          </p>
        </section>

        {/* Primary Communication Cards */}
        <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={onStartNewVoice}
            className="min-h-[124px] p-5 rounded-2xl border border-sky-200 dark:border-sky-400/35 bg-white dark:bg-sky-500/[0.14] dark:backdrop-blur-xl hover:border-sky-400 text-start flex flex-col justify-between gap-4 transition-all"
          >
            <div className="flex items-center justify-between w-full">
              <Mic className="w-5 h-5 text-sky-500 dark:text-sky-400" />
              <Arrow className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <p className="text-base font-semibold text-slate-900 dark:text-white">
                {t.quickVoiceChat}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                {lang === 'ar'
                  ? 'صوت المتصفح المجاني بالكامل (عربي وإنجليزي)'
                  : '100% free browser speech recognition & voice'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onStartNewText}
            className="min-h-[124px] p-5 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl hover:border-sky-400/60 text-start flex flex-col justify-between gap-4 transition-colors"
          >
            <div className="flex items-center justify-between w-full">
              <MessageSquare className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <Arrow className="w-4 h-4 text-slate-400" />
            </div>
            <div>
              <p className="text-base font-semibold text-slate-900 dark:text-white">
                {t.quickTextChat}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'ar'
                  ? 'حوار كتابي فوري مع إمكانية الاستماع لأي رد'
                  : 'Fast streaming chat with optional audio playback'}
              </p>
            </div>
          </button>

          {latestConv ? (
            <button
              type="button"
              onClick={() =>
                onResumeConversation(
                  latestConv.id,
                  latestConv.lastModality === 'voice' ? 'voice-chat' : 'text-chat',
                )
              }
              className="min-h-[124px] p-5 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl hover:border-sky-400/60 text-start flex flex-col justify-between gap-4 transition-colors sm:col-span-2 lg:col-span-1"
            >
              <div className="flex items-center justify-between w-full">
                <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <Arrow className="w-4 h-4 text-slate-400" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-base font-semibold text-slate-900 dark:text-white truncate">
                  {t.quickContinueLast}: {latestConv.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {latestConv.lastMessagePreview || '—'}
                </p>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('memory')}
              className="min-h-[124px] p-5 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl hover:border-sky-400/60 text-start flex flex-col justify-between gap-4 transition-colors sm:col-span-2 lg:col-span-1"
            >
              <div className="flex items-center justify-between w-full">
                <Brain className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <Arrow className="w-4 h-4 text-slate-400" />
              </div>
              <div>
                <p className="text-base font-semibold text-slate-900 dark:text-white">
                  {t.navMemory}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'ar'
                    ? 'أضف تفضيلاتك ليخصص رفيق أسلوبه معك'
                    : 'Customize preferences Rafiq remembers'}
                </p>
              </div>
            </button>
          )}
        </section>

        {/* Discover / Quick-Start Companion Topics */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'ar' ? 'ابدأ موضوعاً مع رفيق بنقرة واحدة' : 'Launch a Topic with One Tap'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3.5">
            {starterTopics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onStartTopic(topic.prompt, 'voice-chat')}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl hover:border-sky-400/60 text-start flex items-start justify-between gap-3 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                    {topic.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {topic.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {topic.desc}
                    </p>
                  </div>
                </div>
                <Arrow className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
              </button>
            ))}
          </div>
        </section>

        {/* Free-Tier Status Counters */}
        <section className="grid sm:grid-cols-3 gap-4 border-t border-slate-200 dark:border-white/[0.08] pt-6">
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'الرسائل اليوم (الحصة المجانية)' : 'Messages Today (Free Limit)'}
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono-num mt-1">
              {quota ? `${quota.messagesUsedToday} / ${quota.messagesLimitDaily}` : '0 / 60'}
            </p>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'المحادثات المحفوظة' : 'Saved Conversations'}
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono-num mt-1">
              {conversations.length}
            </p>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] dark:backdrop-blur-xl">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'عناصر الذاكرة الشخصية' : 'Approved Memories'}
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono-num mt-1">
              {memories.length}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
};
