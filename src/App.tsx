import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Brain,
  History,
  Laptop,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  UserCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { useFreeVoiceEngine } from './hooks/useFreeVoiceEngine';
import { ApiError, apiFetch, getApiHeaders, setMemoryAccessToken } from './lib/apiClient';
import { I18N } from './lib/i18n';
import { detectPrimaryLanguage } from './lib/rafiqLogic';
import type {
  AppLanguage,
  AppRouteView,
  AuthUserDTO,
  ChatMessageDTO,
  ConversationDTO,
  DeviceSessionDTO,
  ExtractedMemoryCandidate,
  MemoryCategory,
  MemoryImportance,
  MemoryItemDTO,
  ServiceHealthSummary,
  ThemeMode,
  UserProfileDTO,
  UserSettingsDTO,
} from './lib/types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthViews, type AuthSuccessPayload } from './components/AuthViews';
import { Sidebar } from './components/Sidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomeView } from './components/HomeView';
import { ChatView } from './components/ChatView';
import { HistoryView } from './components/HistoryView';
import { MemoryView } from './components/MemoryView';
import { SettingsView } from './components/SettingsView';
import {
  AccountView,
  DevicesView,
  UsageHealthView,
} from './components/AccountAndSecurityViews';

function makeClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function RafiqRoot() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [profile, setProfile] = useState<UserProfileDTO | null>(null);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);

  const [uiLang, setUiLang] = useState<AppLanguage>('ar');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeView, setActiveView] = useState<AppRouteView>('welcome');
  const [pendingEmail, setPendingEmail] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const [conversations, setConversations] = useState<ConversationDTO[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string>(makeClientId('conv'));
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessageDTO[]>>({});
  const [memories, setMemories] = useState<MemoryItemDTO[]>([]);
  const [sessions, setSessions] = useState<DeviceSessionDTO[]>([]);
  const [health, setHealth] = useState<ServiceHealthSummary | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [quotaNotice, setQuotaNotice] = useState<string | null>(null);
  const [pendingMemoryCandidates, setPendingMemoryCandidates] = useState<ExtractedMemoryCandidate[]>([]);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  const t = I18N[uiLang];

  // Sync HTML dir/lang/dark class
  useEffect(() => {
    const root = document.documentElement;
    root.lang = uiLang;
    root.dir = uiLang === 'ar' ? 'rtl' : 'ltr';
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme, uiLang]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const refreshHealthAndDevices = useCallback(async () => {
    try {
      const [h, d] = await Promise.all([
        apiFetch<ServiceHealthSummary>('/api/health'),
        apiFetch<{ sessions: DeviceSessionDTO[] }>('/api/devices'),
      ]);
      setHealth(h);
      setSessions(d.sessions);
    } catch {
      // ignore background refresh error
    }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    const [convsRes, memsRes, devRes, healthRes] = await Promise.all([
      apiFetch<{ conversations: ConversationDTO[] }>('/api/conversations'),
      apiFetch<{ memories: MemoryItemDTO[] }>('/api/memories'),
      apiFetch<{ sessions: DeviceSessionDTO[] }>('/api/devices'),
      apiFetch<ServiceHealthSummary>('/api/health'),
    ]);

    setConversations(convsRes.conversations);
    setMemories(memsRes.memories);
    setSessions(devRes.sessions);
    setHealth(healthRes);

    if (convsRes.conversations.length > 0) {
      const firstId = convsRes.conversations[0].id;
      setActiveConversationId(firstId);
      const msgsRes = await apiFetch<{ messages: ChatMessageDTO[] }>(
        `/api/conversations/${firstId}/messages`,
      );
      setMessagesByConv({ [firstId]: msgsRes.messages });
    } else {
      const freshId = makeClientId('conv');
      setActiveConversationId(freshId);
      setMessagesByConv({});
    }
  }, []);

  // Restore session from HttpOnly cookie on initial load
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await apiFetch<{
          user: AuthUserDTO;
          profile: UserProfileDTO;
          settings: UserSettingsDTO;
        }>('/api/auth/me');
        if (!active) return;
        setUser(me.user);
        setProfile(me.profile);
        setSettings(me.settings);
        setUiLang(me.settings.uiLanguage);
        setTheme(me.settings.theme);
        setActiveView('voice-chat');
        await loadWorkspaceData();
      } catch {
        if (!active) return;
        setUser(null);
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspaceData]);

  const handleAuthSuccess = async (payload: AuthSuccessPayload) => {
    setMemoryAccessToken(payload.accessToken);
    setUser(payload.user);
    setProfile(payload.profile);
    setSettings(payload.settings);
    setUiLang(payload.settings.uiLanguage);
    setTheme(payload.settings.theme);
    setActiveView('voice-chat');
    await loadWorkspaceData();
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear client state regardless
    }
    setMemoryAccessToken(null);
    setUser(null);
    setProfile(null);
    setSettings(null);
    setConversations([]);
    setMessagesByConv({});
    setMemories([]);
    setSessions([]);
    setQuotaNotice(null);
    setPendingMemoryCandidates([]);
    setActiveView('welcome');
  };

  const handleUpdateSettings = async (patch: Partial<UserSettingsDTO>) => {
    if (!settings) return;
    const optimistic = { ...settings, ...patch };
    setSettings(optimistic);
    if (patch.uiLanguage) setUiLang(patch.uiLanguage);
    if (patch.theme) setTheme(patch.theme);

    const res = await apiFetch<{ settings: UserSettingsDTO }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setSettings(res.settings);
    setUiLang(res.settings.uiLanguage);
    setTheme(res.settings.theme);
  };

  // Forward ref for voice transcript -> sendMessage
  const sendChatMessageRef = React.useRef<(text: string, modality: 'text' | 'voice') => void>(
    () => {},
  );

  const voiceEngine = useFreeVoiceEngine({
    preferredLanguage: settings?.preferredLanguage || uiLang,
    voiceUri: settings?.voiceUri || '',
    voiceSpeed: settings?.voiceSpeed ?? 1.0,
    voicePitch: settings?.voicePitch ?? 1.0,
    voiceVolume: settings?.voiceVolume ?? 1.0,
    autoReadReplies: settings?.autoReadReplies ?? true,
    onTranscriptFinalized: (spokenText) => {
      sendChatMessageRef.current(spokenText, 'voice');
    },
    onVoiceSecondsRecorded: (seconds) => {
      void apiFetch('/api/usage/voice', {
        method: 'POST',
        body: JSON.stringify({ seconds }),
      })
        .then(() => refreshHealthAndDevices())
        .catch(() => {});
    },
  });

  const handleSendMessage = useCallback(
    async (text: string, modality: 'text' | 'voice', overrideConvId?: string) => {
      if (!user || isStreaming) return;
      const convId = overrideConvId || activeConversationId;
      const now = Date.now();
      const tempUserMsgId = makeClientId('u');
      const tempAssistantMsgId = makeClientId('a');
      const msgLang = detectPrimaryLanguage(text);

      const userMsg: ChatMessageDTO = {
        id: tempUserMsgId,
        userId: user.id,
        conversationId: convId,
        role: 'user',
        content: text,
        modality,
        language: msgLang,
        model: settings?.aiModel || 'gemini-4-hydrogen',
        createdAtMs: now,
      };

      const placeholderAssistant: ChatMessageDTO = {
        id: tempAssistantMsgId,
        userId: user.id,
        conversationId: convId,
        role: 'assistant',
        content: '',
        modality,
        language: msgLang,
        model: settings?.aiModel || 'gemini-4-hydrogen',
        createdAtMs: now + 1,
        isStreaming: true,
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [convId]: [...(prev[convId] || []), userMsg, placeholderAssistant],
      }));
      setIsStreaming(true);
      setQuotaNotice(null);
      voiceEngine.setState('thinking');

      let accumulated = '';
      let targetConvId = convId;

      try {
        const res = await fetch('/api/chat/stream', {
          method: 'POST',
          credentials: 'include',
          headers: getApiHeaders(),
          body: JSON.stringify({
            conversationId: convId,
            message: text,
            modality,
            preferredLanguage: settings?.preferredLanguage || uiLang,
          }),
        });

        if (res.status === 429) {
          const errData = (await res.json()) as { error?: string };
          setQuotaNotice(errData.error || t.quotaExceededDesc);
          setMessagesByConv((prev) => ({
            ...prev,
            [convId]: (prev[convId] || []).filter(
              (m) => m.id !== tempUserMsgId && m.id !== tempAssistantMsgId,
            ),
          }));
          voiceEngine.setState('idle');
          return;
        }

        if (!res.ok || !res.body) {
          const errText = await res.text();
          let errCode: string | undefined;
          let errMessage = errText || `Chat failed (${res.status})`;
          if (errText) {
            try {
              const parsed = JSON.parse(errText) as { error?: string; errorCode?: string };
              errCode = parsed.errorCode;
              if (parsed.error) errMessage = parsed.error;
            } catch {
              // plain text error
            }
          }
          if (errCode === 'GEMINI_KEY_MISSING') {
            errMessage =
              uiLang === 'ar'
                ? 'مفتاح GEMINI_API_KEY غير مضاف على الخادم. أضفه في Settings > Secrets (أو في ملف .env / .env.local)، أو بدّل إلى Ollama المحلي من الإعدادات.'
                : errMessage;
          } else if (errCode === 'GEMINI_KEY_INVALID') {
            errMessage =
              uiLang === 'ar'
                ? 'مفتاح GEMINI_API_KEY غير صالح أو مرفوض. يرجى التحقق منه في Settings > Secrets (أو .env / .env.local).'
                : errMessage;
          }
          throw new Error(errMessage);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEv of events) {
            const line = rawEv.trim();
            if (!line.startsWith('data:')) continue;
            const ev = JSON.parse(line.slice(5).trim()) as {
              type: string;
              conversationId?: string;
              conversationTitle?: string;
              text?: string;
              errorCode?: string;
              error?: string;
              memorySuggestions?: ExtractedMemoryCandidate[];
            };

            if (ev.type === 'meta' && ev.conversationId) {
              targetConvId = ev.conversationId;
              setConversations((prev) => {
                const exists = prev.some((c) => c.id === targetConvId);
                if (exists) {
                  return prev.map((c) =>
                    c.id === targetConvId
                      ? {
                          ...c,
                          lastModality: modality,
                          lastMessagePreview: text.slice(0, 140),
                          messageCount: c.messageCount + 1,
                          updatedAtMs: Date.now(),
                        }
                      : c,
                  );
                }
                const createdConv: ConversationDTO = {
                  id: targetConvId,
                  userId: user.id,
                  title: ev.conversationTitle || text.slice(0, 40),
                  language: settings?.preferredLanguage || 'ar',
                  lastModality: modality,
                  lastMessagePreview: text.slice(0, 140),
                  messageCount: 1,
                  createdAtMs: now,
                  updatedAtMs: now,
                };
                return [createdConv, ...prev];
              });
            } else if (ev.type === 'delta' && ev.text) {
              accumulated += ev.text;
              setMessagesByConv((prev) => ({
                ...prev,
                [targetConvId]: (prev[targetConvId] || []).map((m) =>
                  m.id === tempAssistantMsgId ? { ...m, content: accumulated } : m,
                ),
              }));
            } else if (ev.type === 'error') {
              if (ev.errorCode === 'QUOTA_EXCEEDED') {
                setQuotaNotice(ev.error || t.quotaExceededDesc);
              }
              throw new Error(ev.error || 'Chat streaming error');
            } else if (ev.type === 'done') {
              setMessagesByConv((prev) => ({
                ...prev,
                [targetConvId]: (prev[targetConvId] || []).map((m) =>
                  m.id === tempAssistantMsgId
                    ? { ...m, content: accumulated, isStreaming: false }
                    : m,
                ),
              }));

              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetConvId
                    ? {
                        ...c,
                        lastModality: modality,
                        lastMessagePreview: accumulated.slice(0, 160),
                        messageCount: c.messageCount + 1,
                        updatedAtMs: Date.now(),
                      }
                    : c,
                ),
              );

              if (Array.isArray(ev.memorySuggestions) && ev.memorySuggestions.length > 0) {
                setPendingMemoryCandidates((prev) => [
                  ...prev,
                  ...ev.memorySuggestions!,
                ].slice(0, 3));
              }

              if (
                modality === 'voice' &&
                (settings?.autoReadReplies ?? true) &&
                accumulated.trim()
              ) {
                voiceEngine.speakText(accumulated, tempAssistantMsgId);
              } else {
                voiceEngine.setState(voiceEngine.micActive && !voiceEngine.muted ? 'listening' : 'idle');
              }

              void refreshHealthAndDevices();
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Rafiq AI.';
        setMessagesByConv((prev) => ({
          ...prev,
          [targetConvId]: (prev[targetConvId] || []).map((m) =>
            m.id === tempAssistantMsgId
              ? {
                  ...m,
                  content:
                    accumulated ||
                    (uiLang === 'ar'
                      ? `تعذر إتمام الرد: ${msg}`
                      : `Could not complete response: ${msg}`),
                  isStreaming: false,
                }
              : m,
          ),
        }));
        voiceEngine.setState('idle');
      } finally {
        setIsStreaming(false);
      }
    },
    [
      activeConversationId,
      isStreaming,
      refreshHealthAndDevices,
      settings,
      t.quotaExceededDesc,
      uiLang,
      user,
      voiceEngine,
    ],
  );

  useEffect(() => {
    sendChatMessageRef.current = (txt, mod) => {
      void handleSendMessage(txt, mod);
    };
  }, [handleSendMessage]);

  const handleOpenConversation = async (convId: string, viewMode: 'text-chat' | 'voice-chat' = 'text-chat') => {
    setActiveConversationId(convId);
    setActiveView(viewMode);
    if (!messagesByConv[convId]) {
      const res = await apiFetch<{ messages: ChatMessageDTO[] }>(
        `/api/conversations/${convId}/messages`,
      );
      setMessagesByConv((prev) => ({ ...prev, [convId]: res.messages }));
    }
  };

  const handleNewConversation = (targetView: AppRouteView = 'text-chat') => {
    voiceEngine.endVoiceSession();
    const freshId = makeClientId('conv');
    setActiveConversationId(freshId);
    setMessagesByConv((prev) => ({ ...prev, [freshId]: [] }));
    setQuotaNotice(null);
    setPendingMemoryCandidates([]);
    setActiveView(targetView);
    return freshId;
  };

  const handleStartTopic = (prompt: string, targetView: 'text-chat' | 'voice-chat' = 'voice-chat') => {
    const freshId = handleNewConversation(targetView);
    void handleSendMessage(prompt, targetView === 'voice-chat' ? 'voice' : 'text', freshId);
  };

  const handleDeleteConversation = async (convId: string) => {
    await apiFetch(`/api/conversations/${convId}`, { method: 'DELETE' });
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    setMessagesByConv((prev) => {
      const copy = { ...prev };
      delete copy[convId];
      return copy;
    });
    if (activeConversationId === convId) {
      handleNewConversation('history');
    }
  };

  const handleCreateMemory = async (input: {
    category: MemoryCategory;
    content: string;
    keywords: string[];
    importance: MemoryImportance;
    sourceConversationId?: string;
  }) => {
    const res = await apiFetch<{ memory: MemoryItemDTO }>('/api/memories', {
      method: 'POST',
      body: JSON.stringify({ ...input, consentConfirmed: true }),
    });
    setMemories((prev) => [res.memory, ...prev]);
  };

  const handleExportBackup = async () => {
    const data = await apiFetch<Record<string, unknown>>('/api/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rafiq-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090D16] text-sm text-slate-500">
        {uiLang === 'ar' ? 'جاري تحميل رفيق...' : 'Loading Rafiq AI...'}
      </div>
    );
  }

  // Unauthenticated screens (Welcome, Register, Login, Email OTP, Forgot Password)
  if (
    !user ||
    activeView === 'welcome' ||
    activeView === 'register' ||
    activeView === 'login' ||
    activeView === 'verify-email' ||
    activeView === 'forgot-password'
  ) {
    const authView =
      activeView === 'register' ||
      activeView === 'login' ||
      activeView === 'verify-email' ||
      activeView === 'forgot-password'
        ? activeView
        : 'welcome';

    return (
      <AuthViews
        view={authView}
        t={t}
        lang={uiLang}
        theme={theme}
        pendingEmail={pendingEmail}
        onSetPendingEmail={setPendingEmail}
        onNavigate={setActiveView}
        onToggleLang={() => setUiLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onAuthSuccess={(payload) => void handleAuthSuccess(payload)}
      />
    );
  }

  const activeMessages = messagesByConv[activeConversationId] || [];
  const activeConvTitle =
    conversations.find((c) => c.id === activeConversationId)?.title || t.newConversationBtn;

  const headerTitle =
    activeView === 'home'
      ? t.navHome
      : activeView === 'text-chat' || activeView === 'voice-chat'
      ? activeConvTitle
      : activeView === 'history'
      ? t.navHistory
      : activeView === 'memory'
      ? t.navMemory
      : activeView === 'settings'
      ? t.navSettings
      : activeView === 'account'
      ? t.navAccount
      : activeView === 'devices'
      ? t.navDevices
      : t.navHealth;

  return (
    <div className="h-screen flex bg-slate-50 dark:bg-[#080B12] text-slate-900 dark:text-slate-100 overflow-hidden">
      <Sidebar
        t={t}
        lang={uiLang}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeView={activeView}
        onSelectView={(v) => {
          if (v !== 'voice-chat') voiceEngine.endVoiceSession();
          setMobileMoreOpen(false);
          setActiveView(v);
        }}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(id) => void handleOpenConversation(id, 'text-chat')}
        onNewConversation={(view) => handleNewConversation(view || 'voice-chat')}
        user={user}
        preferredName={profile?.preferredName}
        onLogout={() => void handleLogout()}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Header + Non-Stage Mobile Header */}
        <header
          className={`h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-white/[0.08] bg-white/85 dark:bg-[#0B0F18]/85 backdrop-blur-md items-center justify-between gap-4 shrink-0 ${
            activeView === 'voice-chat' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span dir="auto" className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {headerTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                void handleUpdateSettings({ uiLanguage: uiLang === 'ar' ? 'en' : 'ar' })
              }
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-white/[0.14] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] whitespace-nowrap"
            >
              {uiLang === 'ar' ? 'English' : 'العربية'}
            </button>
            <button
              type="button"
              onClick={() =>
                void handleUpdateSettings({ theme: theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/[0.14] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {isOffline && (
          <div className="px-4 py-2 bg-amber-50 dark:bg-amber-500/15 border-b border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2 shrink-0">
            <WifiOff className="w-4 h-4" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {activeView === 'home' && (
          <HomeView
            t={t}
            lang={uiLang}
            displayName={profile?.preferredName || profile?.displayName || user.email.split('@')[0]}
            conversations={conversations}
            memories={memories}
            quota={health?.userQuota || null}
            onStartNewText={() => handleNewConversation('text-chat')}
            onStartNewVoice={() => handleNewConversation('voice-chat')}
            onStartTopic={(prompt, mode) => handleStartTopic(prompt, mode)}
            onResumeConversation={(id, mode) => void handleOpenConversation(id, mode)}
            onNavigate={setActiveView}
          />
        )}

        {(activeView === 'text-chat' || activeView === 'voice-chat') && (
          <ChatView
            mode={activeView}
            t={t}
            lang={uiLang}
            messages={activeMessages}
            companionState={voiceEngine.state}
            audioLevel={voiceEngine.audioLevel}
            micActive={voiceEngine.micActive}
            muted={voiceEngine.muted}
            sttSupported={voiceEngine.sttSupported}
            ttsSupported={voiceEngine.ttsSupported}
            interimTranscript={voiceEngine.interimTranscript}
            voiceError={voiceEngine.voiceError}
            speakingMessageId={voiceEngine.speakingMessageId}
            autoReadReplies={settings?.autoReadReplies ?? true}
            isStreaming={isStreaming}
            quotaExceededNotice={quotaNotice}
            pendingMemoryCandidates={pendingMemoryCandidates}
            onSwitchMode={(nextMode) => {
              if (nextMode === 'text-chat') voiceEngine.endVoiceSession();
              setActiveView(nextMode);
            }}
            onSendMessage={(txt, mod) => void handleSendMessage(txt, mod)}
            onStartVoice={voiceEngine.startVoiceSession}
            onToggleMute={voiceEngine.toggleMuteMic}
            onEndVoice={voiceEngine.endVoiceSession}
            onInterruptSpeaking={voiceEngine.stopSpeaking}
            onSpeakMessage={voiceEngine.speakText}
            onToggleAutoRead={(enabled) => void handleUpdateSettings({ autoReadReplies: enabled })}
            onApproveMemory={(cand) => {
              void handleCreateMemory({
                category: cand.category,
                content: cand.content,
                keywords: cand.keywords,
                importance: cand.importance,
                sourceConversationId: activeConversationId,
              })
                .then(() => {
                  setPendingMemoryCandidates((prev) =>
                    prev.filter((c) => c.content !== cand.content),
                  );
                })
                .catch((err) => {
                  if (err instanceof ApiError) {
                    setPendingMemoryCandidates((prev) =>
                      prev.filter((c) => c.content !== cand.content),
                    );
                  }
                });
            }}
            onDismissMemory={(cand) => {
              setPendingMemoryCandidates((prev) =>
                prev.filter((c) => c.content !== cand.content),
              );
            }}
            onOpenSettings={() => {
              voiceEngine.endVoiceSession();
              setActiveView('settings');
            }}
            onOpenHistory={() => {
              voiceEngine.endVoiceSession();
              setActiveView('history');
            }}
          />
        )}

        {activeView === 'history' && (
          <HistoryView
            t={t}
            lang={uiLang}
            conversations={conversations}
            onOpenConversation={(id, mode) => void handleOpenConversation(id, mode)}
            onDeleteConversation={(id) => void handleDeleteConversation(id)}
          />
        )}

        {activeView === 'memory' && (
          <MemoryView
            t={t}
            lang={uiLang}
            memories={memories}
            memoryEnabled={settings?.memoryEnabled ?? true}
            onToggleMemoryEnabled={(enabled) =>
              void handleUpdateSettings({ memoryEnabled: enabled })
            }
            onCreateMemory={(input) => handleCreateMemory(input)}
            onUpdateMemory={async (id, patch) => {
              const res = await apiFetch<{ memory: MemoryItemDTO }>(`/api/memories/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
              });
              setMemories((prev) => prev.map((m) => (m.id === id ? res.memory : m)));
            }}
            onDeleteMemory={async (id) => {
              await apiFetch(`/api/memories/${id}`, { method: 'DELETE' });
              setMemories((prev) => prev.filter((m) => m.id !== id));
            }}
          />
        )}

        {activeView === 'settings' && settings && (
          <SettingsView
            t={t}
            lang={uiLang}
            settings={settings}
            availableVoices={voiceEngine.availableVoices}
            ttsSupported={voiceEngine.ttsSupported}
            onUpdateSettings={handleUpdateSettings}
            onPreviewVoice={() => {
              const sample =
                settings.preferredLanguage === 'en'
                  ? 'Hello, I am Rafiq, your personal AI companion running on the free tier.'
                  : 'أهلاً بك، أنا رفيق، رفيقك الذكي الشخصي. يسعدني التحدث معك بالصوت والكتابة.';
              voiceEngine.speakText(sample, '__preview__');
            }}
            onExportBackup={handleExportBackup}
          />
        )}

        {activeView === 'account' && profile && (
          <AccountView
            t={t}
            lang={uiLang}
            user={user}
            profile={profile}
            onUpdateProfile={async (patch) => {
              const res = await apiFetch<{ profile: UserProfileDTO }>('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify(patch),
              });
              setProfile(res.profile);
            }}
            onAccountDeleted={() => void handleLogout()}
          />
        )}

        {activeView === 'devices' && (
          <DevicesView
            t={t}
            lang={uiLang}
            sessions={sessions}
            onRefresh={() => void refreshHealthAndDevices()}
            onRevokeSession={async (sessionId) => {
              await apiFetch(`/api/devices/${sessionId}`, { method: 'DELETE' });
              await refreshHealthAndDevices();
            }}
            onRevokeAll={async () => {
              await apiFetch('/api/devices/revoke-all', { method: 'POST' });
              await handleLogout();
            }}
          />
        )}

        {activeView === 'usage-health' && (
          <UsageHealthView
            t={t}
            lang={uiLang}
            health={health}
            onRefresh={() => void refreshHealthAndDevices()}
          />
        )}

        {/* Mobile "More" Frosted Sheet */}
        {mobileMoreOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-xs">
            <div className="rounded-t-3xl border-t border-white/[0.15] bg-[#0B0F18]/95 text-slate-100 p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-white">{t.tabMore}</span>
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[44px] min-w-[44px] rounded-full bg-white/[0.08] flex items-center justify-center text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: 'history', label: t.navHistory, icon: <History className="w-4 h-4 text-sky-400" /> },
                    { id: 'memory', label: t.navMemory, icon: <Brain className="w-4 h-4 text-sky-400" /> },
                    { id: 'settings', label: t.navSettings, icon: <Settings className="w-4 h-4 text-sky-400" /> },
                    { id: 'account', label: t.navAccount, icon: <UserCheck className="w-4 h-4 text-sky-400" /> },
                    { id: 'devices', label: t.navDevices, icon: <Laptop className="w-4 h-4 text-sky-400" /> },
                    { id: 'usage-health', label: t.navHealth, icon: <Activity className="w-4 h-4 text-sky-400" /> },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      voiceEngine.endVoiceSession();
                      setMobileMoreOpen(false);
                      setActiveView(item.id);
                    }}
                    className="min-h-[50px] px-3.5 rounded-2xl border border-white/[0.12] bg-white/[0.06] flex items-center gap-2.5 text-xs font-medium text-slate-100 hover:bg-white/[0.12] text-start"
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-white/[0.1]">
                <button
                  type="button"
                  onClick={() =>
                    void handleUpdateSettings({ uiLanguage: uiLang === 'ar' ? 'en' : 'ar' })
                  }
                  className="flex-1 min-h-[44px] rounded-xl border border-white/[0.14] bg-white/[0.06] text-xs font-medium text-slate-100"
                >
                  {uiLang === 'ar' ? 'English' : 'العربية'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleUpdateSettings({ theme: theme === 'dark' ? 'light' : 'dark' })
                  }
                  className="flex-1 min-h-[44px] rounded-xl border border-white/[0.14] bg-white/[0.06] text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>{theme === 'dark' ? (uiLang === 'ar' ? 'وضع فاتح' : 'Light') : (uiLang === 'ar' ? 'وضع داكن' : 'Dark')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    void handleLogout();
                  }}
                  aria-label={t.signOutBtn}
                  className="min-h-[44px] px-3.5 rounded-xl bg-rose-600/90 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.signOutBtn}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <MobileBottomNav
          t={t}
          activeView={activeView}
          moreOpen={mobileMoreOpen}
          onSelectChat={() => {
            setMobileMoreOpen(false);
            setActiveView('voice-chat');
          }}
          onSelectDiscover={() => {
            voiceEngine.endVoiceSession();
            setMobileMoreOpen(false);
            setActiveView('home');
          }}
          onToggleMore={() => setMobileMoreOpen((v) => !v)}
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RafiqRoot />
    </ErrorBoundary>
  );
}
