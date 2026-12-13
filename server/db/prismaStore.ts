import { PrismaClient } from '@prisma/client';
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
import type {
  OtpChallengeRecord,
  RafiqRepository,
  SessionRecord,
  UserRecord,
} from './types.ts';

export class PrismaPostgresStore implements RafiqRepository {
  readonly mode = 'postgres-prisma' as const;
  private prisma!: PrismaClient;

  async init(): Promise<void> {
    this.prisma = new PrismaClient();
    await this.prisma.$connect();
  }

  async close(): Promise<void> {
    await this.prisma?.$disconnect();
  }

  private mapUser(u: {
    id: string;
    email: string;
    passwordHash: string;
    emailVerified: boolean;
    failedLoginAttempts: number;
    lockedUntil: Date | null;
    revokedBefore: Date | null;
    createdAt: Date;
    updatedAt: Date;
  } | null): UserRecord | null {
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      passwordHash: u.passwordHash,
      emailVerified: u.emailVerified,
      failedLoginAttempts: u.failedLoginAttempts,
      lockedUntilMs: u.lockedUntil ? u.lockedUntil.getTime() : null,
      revokedBeforeMs: u.revokedBefore ? u.revokedBefore.getTime() : null,
      createdAtMs: u.createdAt.getTime(),
      updatedAtMs: u.updatedAt.getTime(),
    };
  }

  async createUser(params: {
    id: string;
    email: string;
    passwordHash: string;
    preferredName: string;
    displayName: string;
    uiLanguage?: AppLanguage;
  }): Promise<UserRecord> {
    const uiLang = params.uiLanguage === 'en' ? 'en' : 'ar';
    const created = await this.prisma.user.create({
      data: {
        id: params.id,
        email: params.email.trim().toLowerCase(),
        passwordHash: params.passwordHash,
        profile: {
          create: {
            displayName: params.displayName,
            preferredName: params.preferredName,
          },
        },
        settings: {
          create: {
            uiLanguage: uiLang,
            preferredLanguage: uiLang,
          },
        },
      },
    });
    return this.mapUser(created)!;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const u = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    return this.mapUser(u);
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    return this.mapUser(u);
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { emailVerified: true } });
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    });
  }

  async updateLoginFailures(userId: string, failedAttempts: number, lockedUntilMs: number | null): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: failedAttempts,
        lockedUntil: lockedUntilMs ? new Date(lockedUntilMs) : null,
      },
    });
  }

  async setRevokedBefore(userId: string, revokedBeforeMs: number): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { revokedBefore: new Date(revokedBeforeMs) },
    });
  }

  async deleteUser(userId: string): Promise<void> {
    await this.prisma.user.delete({ where: { id: userId } });
  }

  async getProfile(userId: string): Promise<UserProfileDTO | null> {
    const p = await this.prisma.userProfile.findUnique({ where: { userId } });
    if (!p) return null;
    return {
      userId: p.userId,
      displayName: p.displayName,
      preferredName: p.preferredName,
      bio: p.bio,
      updatedAtMs: p.updatedAt.getTime(),
    };
  }

  async updateProfile(
    userId: string,
    patch: Partial<Pick<UserProfileDTO, 'displayName' | 'preferredName' | 'bio'>>,
  ): Promise<UserProfileDTO> {
    const p = await this.prisma.userProfile.upsert({
      where: { userId },
      update: patch,
      create: {
        userId,
        displayName: patch.displayName ?? '',
        preferredName: patch.preferredName ?? '',
        bio: patch.bio ?? '',
      },
    });
    return {
      userId: p.userId,
      displayName: p.displayName,
      preferredName: p.preferredName,
      bio: p.bio,
      updatedAtMs: p.updatedAt.getTime(),
    };
  }

  async getSettings(userId: string): Promise<UserSettingsDTO | null> {
    const s = await this.prisma.userSetting.findUnique({ where: { userId } });
    if (!s) return null;
    return {
      userId: s.userId,
      uiLanguage: s.uiLanguage === 'en' ? 'en' : 'ar',
      preferredLanguage: s.preferredLanguage as PreferredLanguage,
      theme: s.theme === 'light' ? 'light' : 'dark',
      aiModel: s.aiModel as AiModelChoice,
      ollamaModel: s.ollamaModel,
      voiceUri: s.voiceUri,
      voiceName: s.voiceName,
      voiceSpeed: s.voiceSpeed,
      voicePitch: s.voicePitch,
      voiceVolume: s.voiceVolume,
      memoryEnabled: s.memoryEnabled,
      autoReadReplies: s.autoReadReplies,
      updatedAtMs: s.updatedAt.getTime(),
    };
  }

  async updateSettings(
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
  ): Promise<UserSettingsDTO> {
    const s = await this.prisma.userSetting.upsert({
      where: { userId },
      update: patch,
      create: { userId, ...patch },
    });
    return {
      userId: s.userId,
      uiLanguage: s.uiLanguage === 'en' ? 'en' : 'ar',
      preferredLanguage: s.preferredLanguage as PreferredLanguage,
      theme: s.theme === 'light' ? 'light' : 'dark',
      aiModel: s.aiModel as AiModelChoice,
      ollamaModel: s.ollamaModel,
      voiceUri: s.voiceUri,
      voiceName: s.voiceName,
      voiceSpeed: s.voiceSpeed,
      voicePitch: s.voicePitch,
      voiceVolume: s.voiceVolume,
      memoryEnabled: s.memoryEnabled,
      autoReadReplies: s.autoReadReplies,
      updatedAtMs: s.updatedAt.getTime(),
    };
  }

  async createEmailVerification(record: Omit<OtpChallengeRecord, 'attempts' | 'used' | 'createdAtMs'>): Promise<void> {
    const email = record.email.trim().toLowerCase();
    await this.prisma.emailVerification.updateMany({ where: { email, used: false }, data: { used: true } });
    await this.prisma.emailVerification.create({
      data: {
        id: record.id,
        userId: record.userId,
        email,
        otpHash: record.otpHash,
        expiresAt: new Date(record.expiresAtMs),
      },
    });
  }

  async getLatestEmailVerification(email: string): Promise<OtpChallengeRecord | null> {
    const row = await this.prisma.emailVerification.findFirst({
      where: { email: email.trim().toLowerCase(), used: false },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      email: row.email,
      otpHash: row.otpHash,
      attempts: row.attempts,
      used: row.used,
      expiresAtMs: row.expiresAt.getTime(),
      createdAtMs: row.createdAt.getTime(),
    };
  }

  async incrementEmailVerificationAttempts(id: string): Promise<void> {
    await this.prisma.emailVerification.update({ where: { id }, data: { attempts: { increment: 1 } } });
  }

  async markEmailVerificationUsed(id: string): Promise<void> {
    await this.prisma.emailVerification.update({ where: { id }, data: { used: true } });
  }

  async createPasswordReset(record: Omit<OtpChallengeRecord, 'attempts' | 'used' | 'createdAtMs'>): Promise<void> {
    const email = record.email.trim().toLowerCase();
    await this.prisma.passwordReset.updateMany({ where: { email, used: false }, data: { used: true } });
    await this.prisma.passwordReset.create({
      data: {
        id: record.id,
        userId: record.userId,
        email,
        otpHash: record.otpHash,
        expiresAt: new Date(record.expiresAtMs),
      },
    });
  }

  async getLatestPasswordReset(email: string): Promise<OtpChallengeRecord | null> {
    const row = await this.prisma.passwordReset.findFirst({
      where: { email: email.trim().toLowerCase(), used: false },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      email: row.email,
      otpHash: row.otpHash,
      attempts: row.attempts,
      used: row.used,
      expiresAtMs: row.expiresAt.getTime(),
      createdAtMs: row.createdAt.getTime(),
    };
  }

  async incrementPasswordResetAttempts(id: string): Promise<void> {
    await this.prisma.passwordReset.update({ where: { id }, data: { attempts: { increment: 1 } } });
  }

  async markPasswordResetUsed(id: string): Promise<void> {
    await this.prisma.passwordReset.update({ where: { id }, data: { used: true } });
  }

  async upsertDeviceAndCreateSession(params: {
    sessionId: string;
    deviceId: string;
    userId: string;
    deviceName: string;
    platform: string;
    userAgent: string;
    lastIp: string;
    tokenHash: string;
    expiresAtMs: number;
  }): Promise<void> {
    await this.prisma.device.upsert({
      where: { id: params.deviceId },
      update: {
        deviceName: params.deviceName,
        platform: params.platform,
        lastIp: params.lastIp,
        lastSeenAt: new Date(),
      },
      create: {
        id: params.deviceId,
        userId: params.userId,
        deviceName: params.deviceName,
        platform: params.platform,
        userAgent: params.userAgent,
        lastIp: params.lastIp,
      },
    });

    await this.prisma.session.create({
      data: {
        id: params.sessionId,
        userId: params.userId,
        deviceId: params.deviceId,
        tokenHash: params.tokenHash,
        expiresAt: new Date(params.expiresAtMs),
      },
    });
  }

  async getSessionById(sessionId: string): Promise<SessionRecord | null> {
    const row = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      deviceId: row.deviceId,
      tokenHash: row.tokenHash,
      revoked: row.revoked,
      expiresAtMs: row.expiresAt.getTime(),
      lastActiveAtMs: row.lastActiveAt.getTime(),
      createdAtMs: row.createdAt.getTime(),
    };
  }

  async touchSession(sessionId: string): Promise<void> {
    await this.prisma.session.update({ where: { id: sessionId }, data: { lastActiveAt: new Date() } });
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({ where: { id: sessionId, userId }, data: { revoked: true } });
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.prisma.session.updateMany({ where: { userId }, data: { revoked: true } });
    await this.prisma.user.update({ where: { id: userId }, data: { revokedBefore: new Date() } });
  }

  async listDeviceSessions(userId: string, currentSessionId?: string | null): Promise<DeviceSessionDTO[]> {
    const rows = await this.prisma.session.findMany({
      where: { userId },
      include: { device: true },
      orderBy: { lastActiveAt: 'desc' },
      take: 25,
    });
    return rows.map((r) => ({
      sessionId: r.id,
      deviceId: r.deviceId,
      deviceName: r.device.deviceName,
      platform: r.device.platform,
      lastIp: r.device.lastIp,
      revoked: r.revoked,
      isCurrent: Boolean(currentSessionId && r.id === currentSessionId),
      lastActiveAtMs: r.lastActiveAt.getTime(),
      createdAtMs: r.createdAt.getTime(),
    }));
  }

  async listConversations(userId: string): Promise<ConversationDTO[]> {
    const rows = await this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    return rows.map((c) => ({
      id: c.id,
      userId: c.userId,
      title: c.title,
      language: c.language as PreferredLanguage,
      lastModality: c.lastModality === 'voice' ? 'voice' : 'text',
      lastMessagePreview: c.lastMessagePreview,
      messageCount: c.messageCount,
      createdAtMs: c.createdAt.getTime(),
      updatedAtMs: c.updatedAt.getTime(),
    }));
  }

  async getConversation(userId: string, conversationId: string): Promise<ConversationDTO | null> {
    const c = await this.prisma.conversation.findFirst({ where: { id: conversationId, userId } });
    if (!c) return null;
    return {
      id: c.id,
      userId: c.userId,
      title: c.title,
      language: c.language as PreferredLanguage,
      lastModality: c.lastModality === 'voice' ? 'voice' : 'text',
      lastMessagePreview: c.lastMessagePreview,
      messageCount: c.messageCount,
      createdAtMs: c.createdAt.getTime(),
      updatedAtMs: c.updatedAt.getTime(),
    };
  }

  async createConversation(params: {
    id: string;
    userId: string;
    title: string;
    language: PreferredLanguage;
    lastModality: MessageModality;
  }): Promise<ConversationDTO> {
    const c = await this.prisma.conversation.create({
      data: {
        id: params.id,
        userId: params.userId,
        title: params.title,
        language: params.language,
        lastModality: params.lastModality,
      },
    });
    return {
      id: c.id,
      userId: c.userId,
      title: c.title,
      language: c.language as PreferredLanguage,
      lastModality: c.lastModality === 'voice' ? 'voice' : 'text',
      lastMessagePreview: c.lastMessagePreview,
      messageCount: c.messageCount,
      createdAtMs: c.createdAt.getTime(),
      updatedAtMs: c.updatedAt.getTime(),
    };
  }

  async updateConversationMeta(
    userId: string,
    conversationId: string,
    patch: { title?: string; lastModality?: MessageModality; lastMessagePreview?: string; messageCountDelta?: number },
  ): Promise<void> {
    await this.prisma.conversation.updateMany({
      where: { id: conversationId, userId },
      data: {
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.lastModality !== undefined ? { lastModality: patch.lastModality } : {}),
        ...(patch.lastMessagePreview !== undefined ? { lastMessagePreview: patch.lastMessagePreview } : {}),
        ...(patch.messageCountDelta ? { messageCount: { increment: patch.messageCountDelta } } : {}),
      },
    });
  }

  async deleteConversation(userId: string, conversationId: string): Promise<boolean> {
    const res = await this.prisma.conversation.deleteMany({ where: { id: conversationId, userId } });
    return res.count > 0;
  }

  async listMessages(userId: string, conversationId: string): Promise<ChatMessageDTO[]> {
    const rows = await this.prisma.message.findMany({
      where: { conversationId, userId },
      orderBy: { createdAt: 'asc' },
      take: 300,
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      conversationId: r.conversationId,
      role: r.role === 'assistant' ? 'assistant' : 'user',
      content: r.content,
      modality: r.modality === 'voice' ? 'voice' : 'text',
      language: r.language === 'en' ? 'en' : 'ar',
      model: r.model,
      createdAtMs: r.createdAt.getTime(),
    }));
  }

  async createMessage(params: {
    id: string;
    conversationId: string;
    userId: string;
    role: 'user' | 'assistant';
    content: string;
    modality: MessageModality;
    language: AppLanguage;
    model: string;
  }): Promise<ChatMessageDTO> {
    const m = await this.prisma.message.create({ data: params });
    return {
      ...params,
      createdAtMs: m.createdAt.getTime(),
    };
  }

  async listMemories(userId: string): Promise<MemoryItemDTO[]> {
    const rows = await this.prisma.memoryItem.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    return rows.map((r) => {
      let keywords: string[] = [];
      try {
        keywords = JSON.parse(r.keywordsJson);
      } catch {
        keywords = [];
      }
      return {
        id: r.id,
        userId: r.userId,
        category: r.category as MemoryCategory,
        content: r.content,
        keywords,
        importance: r.importance as MemoryImportance,
        consentConfirmed: r.consentConfirmed,
        sourceConversationId: r.sourceConversationId,
        createdAtMs: r.createdAt.getTime(),
        updatedAtMs: r.updatedAt.getTime(),
      };
    });
  }

  async createMemory(params: {
    id: string;
    userId: string;
    category: MemoryCategory;
    content: string;
    keywords: string[];
    importance: MemoryImportance;
    consentConfirmed: boolean;
    sourceConversationId?: string | null;
  }): Promise<MemoryItemDTO> {
    const r = await this.prisma.memoryItem.create({
      data: {
        id: params.id,
        userId: params.userId,
        category: params.category,
        content: params.content,
        keywordsJson: JSON.stringify(params.keywords || []),
        importance: params.importance,
        consentConfirmed: params.consentConfirmed,
        sourceConversationId: params.sourceConversationId || null,
      },
    });
    return {
      id: r.id,
      userId: r.userId,
      category: r.category as MemoryCategory,
      content: r.content,
      keywords: params.keywords,
      importance: r.importance as MemoryImportance,
      consentConfirmed: r.consentConfirmed,
      sourceConversationId: r.sourceConversationId,
      createdAtMs: r.createdAt.getTime(),
      updatedAtMs: r.updatedAt.getTime(),
    };
  }

  async updateMemory(
    userId: string,
    memoryId: string,
    patch: Partial<Pick<MemoryItemDTO, 'category' | 'content' | 'keywords' | 'importance'>>,
  ): Promise<MemoryItemDTO | null> {
    const existing = await this.prisma.memoryItem.findFirst({ where: { id: memoryId, userId } });
    if (!existing) return null;
    const updated = await this.prisma.memoryItem.update({
      where: { id: memoryId },
      data: {
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.content !== undefined ? { content: patch.content } : {}),
        ...(patch.keywords !== undefined ? { keywordsJson: JSON.stringify(patch.keywords) } : {}),
        ...(patch.importance !== undefined ? { importance: patch.importance } : {}),
      },
    });
    return {
      id: updated.id,
      userId: updated.userId,
      category: updated.category as MemoryCategory,
      content: updated.content,
      keywords: patch.keywords ?? JSON.parse(updated.keywordsJson),
      importance: updated.importance as MemoryImportance,
      consentConfirmed: updated.consentConfirmed,
      sourceConversationId: updated.sourceConversationId,
      createdAtMs: updated.createdAt.getTime(),
      updatedAtMs: updated.updatedAt.getTime(),
    };
  }

  async deleteMemory(userId: string, memoryId: string): Promise<boolean> {
    const res = await this.prisma.memoryItem.deleteMany({ where: { id: memoryId, userId } });
    return res.count > 0;
  }

  async recordUsage(params: {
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
  }): Promise<void> {
    await this.prisma.usageRecord.create({
      data: {
        id: params.id,
        userId: params.userId,
        feature: params.feature,
        provider: params.provider,
        model: params.model,
        inputTokens: params.inputTokens,
        outputTokens: params.outputTokens,
        voiceSeconds: params.voiceSeconds,
        status: params.status,
        errorCode: params.errorCode || null,
      },
    });
  }

  async getUserDailyUsageCounts(userId: string, sinceMs: number): Promise<{
    messagesUsedToday: number;
    aiRequestsUsedToday: number;
    voiceSecondsUsedToday: number;
  }> {
    const since = new Date(sinceMs);
    const [messagesUsedToday, aiStats] = await Promise.all([
      this.prisma.message.count({ where: { userId, role: 'user', createdAt: { gte: since } } }),
      this.prisma.usageRecord.aggregate({
        where: { userId, status: 'ok', createdAt: { gte: since } },
        _count: { id: true },
        _sum: { voiceSeconds: true },
      }),
    ]);

    return {
      messagesUsedToday,
      aiRequestsUsedToday: aiStats._count.id || 0,
      voiceSecondsUsedToday: aiStats._sum.voiceSeconds || 0,
    };
  }

  async listUserUsage(userId: string, limit = 30): Promise<UsageRecordDTO[]> {
    const rows = await this.prisma.usageRecord.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      feature: r.feature as UsageRecordDTO['feature'],
      provider: r.provider,
      model: r.model,
      inputTokens: r.inputTokens,
      outputTokens: r.outputTokens,
      voiceSeconds: r.voiceSeconds,
      status: r.status as UsageRecordDTO['status'],
      errorCode: r.errorCode,
      createdAtMs: r.createdAt.getTime(),
    }));
  }

  async getGlobalStats() {
    const [totalUsers, totalConversations, totalMessages, usageAgg, quotaErrorCount] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.conversation.count(),
      this.prisma.message.count(),
      this.prisma.usageRecord.aggregate({ _count: { id: true }, _sum: { voiceSeconds: true } }),
      this.prisma.usageRecord.count({ where: { status: 'quota_exceeded' } }),
    ]);
    return {
      totalUsers,
      totalConversations,
      totalMessages,
      totalAiRequests: usageAgg._count.id || 0,
      totalVoiceSeconds: usageAgg._sum.voiceSeconds || 0,
      quotaErrorCount,
    };
  }

  async logSecurityEvent(params: {
    id: string;
    userId?: string | null;
    eventType: string;
    ipAddress: string;
    detail: string;
  }): Promise<void> {
    await this.prisma.securityEvent.create({
      data: {
        id: params.id,
        userId: params.userId || null,
        eventType: params.eventType,
        ipAddress: params.ipAddress,
        detail: params.detail,
      },
    });
  }

  async exportUserData(userId: string) {
    const profile = await this.getProfile(userId);
    const settings = await this.getSettings(userId);
    const convs = await this.listConversations(userId);
    const conversations = await Promise.all(
      convs.map(async (c) => ({
        ...c,
        messages: await this.listMessages(userId, c.id),
      })),
    );
    const memories = await this.listMemories(userId);
    return { profile, settings, conversations, memories };
  }
}
