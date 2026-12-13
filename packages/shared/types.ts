export type AppLanguage = 'ar' | 'en';
export type PreferredLanguage = 'ar' | 'en' | 'auto';
export type ThemeMode = 'dark' | 'light';
export type MessageModality = 'text' | 'voice';
export type CompanionState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export type MemoryCategory = 'preference' | 'goal' | 'project' | 'fact' | 'style';
export type MemoryImportance = 'low' | 'medium' | 'high';

export type AiModelChoice =
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'ollama';

export type AppRouteView =
  | 'welcome'
  | 'register'
  | 'login'
  | 'verify-email'
  | 'forgot-password'
  | 'home'
  | 'text-chat'
  | 'voice-chat'
  | 'history'
  | 'memory'
  | 'settings'
  | 'account'
  | 'devices'
  | 'usage-health';

export interface AuthUserDTO {
  id: string;
  email: string;
  emailVerified: boolean;
  createdAtMs: number;
}

export interface UserProfileDTO {
  userId: string;
  displayName: string;
  preferredName: string;
  bio: string;
  updatedAtMs: number;
}

export interface UserSettingsDTO {
  userId: string;
  uiLanguage: AppLanguage;
  preferredLanguage: PreferredLanguage;
  theme: ThemeMode;
  aiModel: AiModelChoice;
  ollamaModel: string;
  voiceUri: string;
  voiceName: string;
  voiceSpeed: number;
  voicePitch: number;
  voiceVolume: number;
  memoryEnabled: boolean;
  autoReadReplies: boolean;
  updatedAtMs: number;
}

export interface ConversationDTO {
  id: string;
  userId: string;
  title: string;
  language: PreferredLanguage;
  lastModality: MessageModality;
  lastMessagePreview: string;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessageDTO {
  id: string;
  userId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  modality: MessageModality;
  language: AppLanguage;
  model: string;
  createdAtMs: number;
  isStreaming?: boolean;
}

export interface MemoryItemDTO {
  id: string;
  userId: string;
  category: MemoryCategory;
  content: string;
  keywords: string[];
  importance: MemoryImportance;
  consentConfirmed: boolean;
  sourceConversationId?: string | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ExtractedMemoryCandidate {
  category: MemoryCategory;
  content: string;
  keywords: string[];
  importance: MemoryImportance;
}

export interface DeviceSessionDTO {
  sessionId: string;
  deviceId: string;
  deviceName: string;
  platform: string;
  lastIp: string;
  revoked: boolean;
  isCurrent: boolean;
  lastActiveAtMs: number;
  createdAtMs: number;
}

export interface UsageRecordDTO {
  id: string;
  userId: string;
  feature: 'text_chat' | 'voice_chat' | 'memory_extract';
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  voiceSeconds: number;
  status: 'ok' | 'quota_exceeded' | 'error';
  errorCode?: string | null;
  createdAtMs: number;
}

export interface DailyQuotaSnapshot {
  messagesUsedToday: number;
  messagesLimitDaily: number;
  aiRequestsUsedToday: number;
  aiRequestsLimitDaily: number;
  voiceSecondsUsedToday: number;
  voiceSecondsLimitDaily: number;
  quotaExceeded: boolean;
  resetAtIso: string;
}

export interface ServiceHealthSummary {
  status: 'ok';
  service: string;
  databaseMode: 'postgres-prisma' | 'sqlite-preview';
  geminiConfigured: boolean;
  smtpConfigured: boolean;
  ollamaBaseUrl: string;
  ollamaReachable: boolean;
  freeTierLimits: {
    gemini: string;
    supabase: string;
    gmailSmtp: string;
    voice: string;
    hosting: string;
  };
  totals: {
    totalUsers: number;
    totalConversations: number;
    totalMessages: number;
    totalAiRequests: number;
    totalVoiceSeconds: number;
    quotaErrorCount: number;
  };
  userQuota: DailyQuotaSnapshot | null;
  recentUsage: UsageRecordDTO[];
  timestamp: string;
}

export interface BrowserVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
  isMaleHeuristic: boolean;
}
