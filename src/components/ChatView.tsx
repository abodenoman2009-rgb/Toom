import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  Keyboard,
  MessageSquare,
  Mic,
  PhoneOff,
  Send,
  Settings,
  ShieldAlert,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Translations } from '../lib/i18n';
import type {
  AppLanguage,
  ChatMessageDTO,
  CompanionState,
  ExtractedMemoryCandidate,
} from '../lib/types';
import { AcousticWaveform, CompanionOrb } from './CompanionOrb';
import { RafiqPortrait } from './RafiqPortrait';

function renderCleanProse(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

interface ChatViewProps {
  mode: 'text-chat' | 'voice-chat';
  t: Translations;
  lang: AppLanguage;
  messages: ChatMessageDTO[];
  companionState: CompanionState;
  audioLevel: number;
  micActive: boolean;
  muted: boolean;
  sttSupported: boolean;
  ttsSupported: boolean;
  interimTranscript: string;
  voiceError: string | null;
  speakingMessageId: string | null;
  autoReadReplies: boolean;
  isStreaming: boolean;
  quotaExceededNotice: string | null;
  pendingMemoryCandidates: ExtractedMemoryCandidate[];
  onSwitchMode: (mode: 'text-chat' | 'voice-chat') => void;
  onSendMessage: (text: string, modality: 'text' | 'voice') => void;
  onStartVoice: () => void;
  onToggleMute: () => void;
  onEndVoice: () => void;
  onInterruptSpeaking: () => void;
  onSpeakMessage: (text: string, messageId: string) => void;
  onToggleAutoRead: (enabled: boolean) => void;
  onApproveMemory: (candidate: ExtractedMemoryCandidate) => void;
  onDismissMemory: (candidate: ExtractedMemoryCandidate) => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  mode,
  t,
  lang,
  messages,
  companionState,
  audioLevel,
  micActive,
  muted,
  sttSupported,
  ttsSupported,
  interimTranscript,
  voiceError,
  speakingMessageId,
  autoReadReplies,
  isStreaming,
  quotaExceededNotice,
  pendingMemoryCandidates,
  onSwitchMode,
  onSendMessage,
  onStartVoice,
  onToggleMute,
  onEndVoice,
  onInterruptSpeaking,
  onSpeakMessage,
  onToggleAutoRead,
  onApproveMemory,
  onDismissMemory,
  onOpenSettings,
  onOpenHistory,
}) => {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedFullReply, setExpandedFullReply] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, interimTranscript, pendingMemoryCandidates.length, expandedFullReply]);

  useEffect(() => {
    if (mode === 'text-chat') {
      setExpandedFullReply(false);
    }
  }, [mode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isStreaming) return;
    setDraft('');
    onSendMessage(trimmed, mode === 'voice-chat' ? 'voice' : 'text');
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const latestAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant');

  const voiceHeading =
    companionState === 'speaking'
      ? t.speakingTitle
      : companionState === 'listening'
      ? t.listeningTitle
      : companionState === 'thinking'
      ? t.thinkingTitle
      : t.idleTitle;

  const ChevronIcon = lang === 'ar' ? ChevronLeft : ChevronRight;

  const handleHeroMicPress = () => {
    if (companionState === 'speaking') {
      onInterruptSpeaking();
      return;
    }
    if (!micActive && !muted) {
      onStartVoice();
      return;
    }
    onToggleMute();
  };

  const handleSpeakerControl = () => {
    if (companionState === 'speaking') {
      onInterruptSpeaking();
      return;
    }
    if (latestAssistantMsg?.content) {
      onSpeakMessage(latestAssistantMsg.content, latestAssistantMsg.id);
      return;
    }
    onSpeakMessage(t.defaultCompanionGreeting, '__greeting__');
  };

  const latestUserMsg = [...messages]
    .reverse()
    .find((m) => m.role === 'user');

  // ==================== VOICE COMPANION STAGE (Reference Layout) ====================
  if (mode === 'voice-chat' && !expandedFullReply) {
    const hasAssistantText = Boolean(latestAssistantMsg?.content?.trim());
    const displayReply = hasAssistantText
      ? latestAssistantMsg!.content.trim()
      : isStreaming
      ? t.liveThinkingReply
      : t.defaultCompanionGreeting;

    return (
      <div className="flex-1 flex flex-col min-h-0 relative bg-[#080B12] text-slate-100 overflow-y-auto">
        {/* Ambient lighting backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_80%_18%,rgba(217,155,67,0.12),transparent_48%),radial-gradient(circle_at_22%_68%,rgba(37,99,235,0.12),transparent_52%)]"
        />

        {/* Mobile Floating Settings / History Circles (matching reference top corners) */}
        <div className="lg:hidden absolute top-3 inset-x-4 z-30 flex items-center justify-between pointer-events-none">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.navSettings}
            className="pointer-events-auto w-11 h-11 rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/[0.16] flex items-center justify-center text-slate-100 hover:bg-white/[0.15] transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={t.navHistory}
            className="pointer-events-auto w-11 h-11 rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/[0.16] flex items-center justify-center text-slate-100 hover:bg-white/[0.15] transition-colors"
          >
            <History className="w-5 h-5" />
          </button>
        </div>

        {/* Desktop Compact Utility Strip */}
        <div className="hidden lg:flex relative z-20 px-6 py-2.5 border-b border-white/[0.08] bg-black/25 backdrop-blur-md items-center justify-between gap-4 shrink-0">
          <span className="text-xs font-medium text-slate-300">
            {t.navVoiceChat}
          </span>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoReadReplies}
                onChange={(e) => onToggleAutoRead(e.target.checked)}
                className="rounded border-white/25 bg-white/10 text-sky-500"
              />
              <span>{t.autoReadToggle}</span>
            </label>
            <button
              type="button"
              onClick={() => onSwitchMode('text-chat')}
              className="min-h-[38px] px-3.5 rounded-xl border border-white/[0.14] bg-white/[0.06] text-xs font-medium text-slate-100 hover:bg-white/[0.12] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t.switchToText}</span>
            </button>
          </div>
        </div>

        {/* Centered Companion Stage (scales cleanly across 390px mobile and 1440px desktop) */}
        <div className="relative z-10 flex-1 w-full max-w-2xl mx-auto px-4 pb-3 flex flex-col justify-between">
          {/* Upper Portrait + Live Voice Status */}
          <div className="flex flex-col items-center">
            <RafiqPortrait
              state={companionState}
              audioLevel={audioLevel}
              lang={lang}
              variant="stage"
            />

            {/* Status & Waveform Header overlapping the lower portrait fade */}
            <div className="-mt-16 sm:-mt-18 relative z-30 flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-[radial-gradient(circle_at_35%_30%,#6EC2FF,#2274F5)] border border-white/30 flex items-center justify-center shadow-[0_0_16px_rgba(47,136,255,0.5)]">
                  <Mic className="w-3.5 h-3.5 text-white" />
                </span>
              </div>

              <div className="flex items-center justify-center gap-3">
                <AcousticWaveform
                  active={companionState === 'speaking' || companionState === 'listening'}
                  audioLevel={audioLevel}
                  barCount={6}
                />
                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight text-center">
                  {voiceHeading}
                </h2>
                <AcousticWaveform
                  active={companionState === 'speaking' || companionState === 'listening'}
                  audioLevel={audioLevel}
                  barCount={6}
                />
              </div>
            </div>
          </div>

          {/* Middle Frosted Glass Latest Reply Card */}
          <div className="relative z-30 mt-2 space-y-3">
            {quotaExceededNotice && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 backdrop-blur-xl flex items-center justify-between gap-3 text-xs text-amber-100"
              >
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>{quotaExceededNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold whitespace-nowrap shrink-0"
                >
                  {t.navSettings}
                </button>
              </div>
            )}

            {pendingMemoryCandidates.length > 0 && (
              <div className="p-3.5 rounded-2xl border border-sky-400/35 bg-sky-500/10 backdrop-blur-xl space-y-2">
                <p className="text-xs font-semibold text-sky-200">
                  {t.memoryConsentTitle}
                </p>
                {pendingMemoryCandidates.slice(0, 2).map((cand, idx) => (
                  <div
                    key={`${cand.content}-${idx}`}
                    className="flex items-center justify-between gap-2 text-xs text-slate-100"
                  >
                    <span dir="auto" className="truncate">
                      {cand.content}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onApproveMemory(cand)}
                        className="px-2.5 py-1.5 rounded-lg bg-sky-500 text-white font-medium whitespace-nowrap"
                      >
                        {t.memoryConsentApprove}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissMemory(cand)}
                        className="px-2.5 py-1.5 rounded-lg border border-white/20 text-slate-200 whitespace-nowrap"
                      >
                        {t.memoryConsentDismiss}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-[24px] border border-white/[0.14] bg-white/[0.06] backdrop-blur-xl px-5 py-4 shadow-xl shadow-black/40 text-center space-y-2.5">
              {latestUserMsg && !interimTranscript && (
                <p dir="auto" className="text-[11px] text-slate-400 truncate px-2">
                  {lang === 'ar' ? 'أنت: ' : 'You: '}
                  {latestUserMsg.content}
                </p>
              )}
              {interimTranscript ? (
                <p dir="auto" className="text-sm text-sky-300 leading-relaxed">
                  {interimTranscript}
                </p>
              ) : (
                <p
                  dir="auto"
                  className={`text-sm sm:text-base leading-relaxed line-clamp-3 ${
                    isStreaming && !hasAssistantText
                      ? 'text-sky-200 animate-pulse'
                      : 'text-slate-100'
                  }`}
                >
                  {displayReply}
                </p>
              )}

              {voiceError && (
                <p role="alert" className="text-xs text-amber-300">
                  {voiceError}
                </p>
              )}

              {!sttSupported && !voiceError && (
                <p className="text-[11px] text-slate-300/90">
                  {lang === 'ar'
                    ? 'التعرف الصوتي غير متاح في هذا المتصفح — يمكنك الكتابة أدناه والاستماع للردود.'
                    : 'Browser voice input is unavailable here — type below and Rafiq will still speak replies.'}
                </p>
              )}

              <div className="flex items-center justify-center pt-0.5">
                <button
                  type="button"
                  onClick={() => setExpandedFullReply(true)}
                  className="min-h-[36px] px-3 inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
                >
                  <span>{t.viewFullReply}</span>
                  <ChevronIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Tri-Control Voice Dock + Pill Composer */}
          <div className="relative z-30 mt-4 space-y-3.5">
            <div className="flex items-center justify-center gap-4 sm:gap-7">
              <button
                type="button"
                onClick={() => inputRef.current?.focus()}
                aria-label={t.switchToText}
                className="w-12 h-12 rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/[0.16] flex items-center justify-center text-slate-100 hover:bg-white/[0.14] transition-colors shrink-0"
              >
                <Keyboard className="w-5 h-5" />
              </button>

              <CompanionOrb
                state={companionState}
                audioLevel={audioLevel}
                stateLabel={t.stateLabels[companionState]}
                muted={muted}
                onPress={handleHeroMicPress}
                ariaLabel={
                  companionState === 'speaking'
                    ? t.interruptSpeaking
                    : micActive
                    ? t.muteMic
                    : t.startMic
                }
              />

              <button
                type="button"
                onClick={handleSpeakerControl}
                disabled={!ttsSupported}
                aria-label={
                  companionState === 'speaking'
                    ? t.interruptSpeaking
                    : t.listenBtn
                }
                className="w-12 h-12 rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/[0.16] flex items-center justify-center text-slate-100 hover:bg-white/[0.14] disabled:opacity-45 transition-colors shrink-0"
              >
                {companionState === 'speaking' ? (
                  <VolumeX className="w-5 h-5 text-sky-300" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
            </div>

            {(micActive || muted) && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onEndVoice}
                  className="min-h-[38px] px-4 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>{t.endVoiceSession}</span>
                </button>
              </div>
            )}

            {/* Glass Pill Input Composer ("أكتب رسالة أو تحدث...") */}
            <form onSubmit={handleSubmit}>
              <div className="flex items-center gap-2 h-12 px-2 rounded-full border border-white/[0.15] bg-white/[0.06] backdrop-blur-xl focus-within:border-sky-400/60 transition-colors">
                <input
                  ref={inputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t.composerVoiceOrText}
                  aria-label={t.composerVoiceOrText}
                  className="flex-1 bg-transparent px-3 text-sm text-white placeholder:text-slate-400 focus:outline-none min-w-0"
                />
                {draft.trim() ? (
                  <button
                    type="submit"
                    disabled={isStreaming}
                    aria-label={t.sendBtn}
                    className="w-9 h-9 rounded-full bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleHeroMicPress}
                    aria-label={t.startMic}
                    className="w-9 h-9 rounded-full bg-white/[0.1] hover:bg-white/[0.18] text-sky-300 flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ==================== FULL TEXT TIMELINE / EXPANDED THREAD ====================
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-[#080B12]">
      {/* Mode & Return-to-Voice Strip */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#0D1320]/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <CompanionOrb
            compact
            state={companionState}
            audioLevel={audioLevel}
            stateLabel={t.stateLabels[companionState]}
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {mode === 'voice-chat' ? (
            <button
              type="button"
              onClick={() => setExpandedFullReply(false)}
              className="min-h-[40px] px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              <span>{t.hideFullReply}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSwitchMode('voice-chat')}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] text-xs font-medium text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.08] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Mic className="w-4 h-4 text-sky-500" />
              <span>{t.switchToVoice}</span>
            </button>
          )}

          {companionState === 'speaking' && (
            <button
              type="button"
              onClick={onInterruptSpeaking}
              className="min-h-[40px] px-3 rounded-xl border border-amber-400/50 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" />
              <span>{t.interruptSpeaking}</span>
            </button>
          )}
        </div>
      </div>

      {/* Quota Exhaustion Alert Banner */}
      {quotaExceededNotice && (
        <div
          role="alert"
          className="mx-4 sm:mx-6 mt-4 p-4 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
        >
          <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-100">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{t.quotaExceededTitle}</p>
              <p className="text-xs opacity-90 mt-0.5">
                {quotaExceededNotice || t.quotaExceededDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[40px] px-3.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            {t.navSettings}
          </button>
        </div>
      )}

      {/* Consent-First Personal Memory Prompt */}
      {pendingMemoryCandidates.length > 0 && (
        <div className="mx-4 sm:mx-6 mt-4 p-4 rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10 space-y-3 shrink-0">
          <p className="text-xs font-semibold text-sky-900 dark:text-sky-200">
            {t.memoryConsentTitle}
          </p>
          {pendingMemoryCandidates.map((cand, idx) => (
            <div
              key={`${cand.content}-${idx}`}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-sky-200/70 dark:border-sky-500/20"
            >
              <p dir="auto" className="text-sm text-slate-900 dark:text-slate-100">
                {cand.content}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onApproveMemory(cand)}
                  className="min-h-[38px] px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
                >
                  {t.memoryConsentApprove}
                </button>
                <button
                  type="button"
                  onClick={() => onDismissMemory(cand)}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {t.memoryConsentDismiss}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Messages Timeline */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-8 space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {lang === 'ar' ? 'ابدأ الحديث مع رفيق' : 'Start talking with Rafiq'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {lang === 'ar'
                ? 'يمكنك الكتابة أو التحدث بالصوت المباشر في أي وقت، مع حفظ المحادثة وتبديل الوضع بحرية.'
                : 'Type or speak whenever you like — switch seamlessly between voice and text in one shared conversation.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {[
                lang === 'ar'
                  ? 'مرحباً رفيق، أريد أن نرتب أهدافي اليومية بهدوء.'
                  : 'Hi Rafiq, help me plan my goals calmly for today.',
                lang === 'ar'
                  ? 'اشرح لي كيف أستفيد من وقتي بأسلوب عملي وبسيط.'
                  : 'Explain a practical routine to improve daily focus.',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  dir="auto"
                  onClick={() => onSendMessage(sample, 'text')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:border-sky-400 text-xs text-slate-700 dark:text-slate-200 text-start"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <article
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md shadow-sky-900/20'
                        : 'bg-white dark:bg-white/[0.06] dark:backdrop-blur-md border border-slate-200 dark:border-white/[0.12] text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <p dir="auto" className="whitespace-pre-wrap break-words">
                      {isUser ? msg.content : renderCleanProse(msg.content || '...')}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 mt-1 px-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {msg.modality === 'voice'
                        ? lang === 'ar'
                          ? 'صوت'
                          : 'Voice'
                        : lang === 'ar'
                        ? 'نص'
                        : 'Text'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(msg.createdAtMs).toLocaleTimeString(
                        lang === 'ar' ? 'ar-SA' : 'en-US',
                        { hour: '2-digit', minute: '2-digit' },
                      )}
                    </span>

                    {!isUser && msg.content && (
                      <>
                        {ttsSupported && (
                          <button
                            type="button"
                            onClick={() => onSpeakMessage(msg.content, msg.id)}
                            className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline min-h-[28px]"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>
                              {speakingMessageId === msg.id
                                ? t.interruptSpeaking
                                : t.listenBtn}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.content, msg.id)}
                          className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200 min-h-[28px]"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              <span>{t.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{t.copyBtn}</span>
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 border-t border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0B0F18] shrink-0"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t.composerPlaceholder}
            aria-label={t.composerPlaceholder}
            className="flex-1 min-h-[46px] px-4 rounded-full border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-white/[0.05] text-sm text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isStreaming}
            className="min-h-[46px] px-5 rounded-full bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{t.sendBtn}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
