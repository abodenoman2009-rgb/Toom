import type {
  AiModelChoice,
  AppLanguage,
  ChatMessageDTO,
  ConversationDTO,
  DeviceSessionDTO,
  MemoryCategory,
  MemoryImportance,
  MemoryItemDTO,
  MessageModality,
  PreferredLanguage,
  ThemeMode,
  UsageRecordDTO,
  UserProfileDTO,
  UserSettingsDTO,
} from '../../packages/shared/types.ts';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  failedLoginAttempts: number;
  lockedUntilMs: number | null;
  revokedBeforeMs: number | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OtpChallengeRecord {
  id: string;
  userId: string;
  email: string;
  otpHash: string;
  attempts: number;
  used: boolean;
  expiresAtMs: number;
  createdAtMs: number;
}

export interface SessionRecord {
  id: string;
  userId: string;
  deviceId: string;
  tokenHash: string;
  revoked: boolean;
  expiresAtMs: number;
  lastActiveAtMs: number;
  createdAtMs: number;
}

export interface RafiqRepository {
  readonly mode: 'postgres-prisma' | 'sqlite-preview';
  init(): Promise<void>;
  close(): Promise<void>;

  // Users & profiles & settings
  createUser(params: {
    id: string;
    email: string;
    passwordHash: string;
    preferredName: string;
    displayName: string;
    uiLanguage?: AppLanguage;
  }): Promise<UserRecord>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(userId: string): Promise<UserRecord | null>;
  markEmailVerified(userId: string): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  updateLoginFailures(userId: string, failedAttempts: number, lockedUntilMs: number | null): Promise<void>;
  setRevokedBefore(userId: string, revokedBeforeMs: number): Promise<void>;
  deleteUser(userId: string): Promise<void>;

  getProfile(userId: string): Promise<UserProfileDTO | null>;
  updateProfile(userId: string, patch: Partial<Pick<UserProfileDTO, 'displayName' | 'preferredName' | 'bio'>>): Promise<UserProfileDTO>;

  getSettings(userId: string): Promise<UserSettingsDTO | null>;
  updateSettings(
    userId: string,
    patch: Partial<
      Pick<
        UserSettingsDTO,
        | 'uiLanguage'
        | 'preferredLanguage'
        | 'theme'
        | 'aiModel'
        | 'ollamaModel'
        | 'voiceUri'
        | 'voiceName'
        | 'voiceSpeed'
        | 'voicePitch'
        | 'voiceVolume'
        | 'memoryEnabled'
        | 'autoReadReplies'
      >
    >,
  ): Promise<UserSettingsDTO>;

  // OTP challenges
  createEmailVerification(record: Omit<OtpChallengeRecord, 'attempts' | 'used' | 'createdAtMs'>): Promise<void>;
  getLatestEmailVerification(email: string): Promise<OtpChallengeRecord | null>;
  incrementEmailVerificationAttempts(id: string): Promise<void>;
  markEmailVerificationUsed(id: string): Promise<void>;

  createPasswordReset(record: Omit<OtpChallengeRecord, 'attempts' | 'used' | 'createdAtMs'>): Promise<void>;
  getLatestPasswordReset(email: string): Promise<OtpChallengeRecord | null>;
  incrementPasswordResetAttempts(id: string): Promise<void>;
  markPasswordResetUsed(id: string): Promise<void>;

  // Devices & Sessions
  upsertDeviceAndCreateSession(params: {
    sessionId: string;
    deviceId: string;
    userId: string;
    deviceName: string;
    platform: string;
    userAgent: string;
    lastIp: string;
    tokenHash: string;
    expiresAtMs: number;
  }): Promise<void>;
  getSessionById(sessionId: string): Promise<SessionRecord | null>;
  touchSession(sessionId: string): Promise<void>;
  revokeSession(userId: string, sessionId: string): Promise<void>;
  revokeAllUserSessions(userId: string): Promise<void>;
  listDeviceSessions(userId: string, currentSessionId?: string | null): Promise<DeviceSessionDTO[]>;

  // Conversations & Messages
  listConversations(userId: string): Promise<ConversationDTO[]>;
  getConversation(userId: string, conversationId: string): Promise<ConversationDTO | null>;
  createConversation(params: {
    id: string;
    userId: string;
    title: string;
    language: PreferredLanguage;
    lastModality: MessageModality;
  }): Promise<ConversationDTO>;
  updateConversationMeta(
    userId: string,
    conversationId: string,
    patch: { title?: string; lastModality?: MessageModality; lastMessagePreview?: string; messageCountDelta?: number },
  ): Promise<void>;
  deleteConversation(userId: string, conversationId: string): Promise<boolean>;

  listMessages(userId: string, conversationId: string): Promise<ChatMessageDTO[]>;
  createMessage(params: {
    id: string;
    conversationId: string;
    userId: string;
    role: 'user' | 'assistant';
    content: string;
    modality: MessageModality;
    language: AppLanguage;
    model: string;
  }): Promise<ChatMessageDTO>;

  // Memories
  listMemories(userId: string): Promise<MemoryItemDTO[]>;
  createMemory(params: {
    id: string;
    userId: string;
    category: MemoryCategory;
    content: string;
    keywords: string[];
    importance: MemoryImportance;
    consentConfirmed: boolean;
    sourceConversationId?: string | null;
  }): Promise<MemoryItemDTO>;
  updateMemory(
    userId: string,
    memoryId: string,
    patch: Partial<Pick<MemoryItemDTO, 'category' | 'content' | 'keywords' | 'importance'>>,
  ): Promise<MemoryItemDTO | null>;
  deleteMemory(userId: string, memoryId: string): Promise<boolean>;

  // Usage, Quotas & Security Events
  recordUsage(params: {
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
  }): Promise<void>;
  getUserDailyUsageCounts(userId: string, sinceMs: number): Promise<{
    messagesUsedToday: number;
    aiRequestsUsedToday: number;
    voiceSecondsUsedToday: number;
  }>;
  listUserUsage(userId: string, limit?: number): Promise<UsageRecordDTO[]>;
  getGlobalStats(): Promise<{
    totalUsers: number;
    totalConversations: number;
    totalMessages: number;
    totalAiRequests: number;
    totalVoiceSeconds: number;
    quotaErrorCount: number;
  }>;

  logSecurityEvent(params: {
    id: string;
    userId?: string | null;
    eventType: string;
    ipAddress: string;
    detail: string;
  }): Promise<void>;

  exportUserData(userId: string): Promise<{
    profile: UserProfileDTO | null;
    settings: UserSettingsDTO | null;
    conversations: Array<ConversationDTO & { messages: ChatMessageDTO[] }>;
    memories: MemoryItemDTO[];
  }>;
}
