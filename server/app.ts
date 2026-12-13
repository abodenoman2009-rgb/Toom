import crypto from 'node:crypto';
import type http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getServerConfig } from './config/env.ts';
import { getRepository, initRepository } from './db/index.ts';
import {
  clearSessionCookie,
  optionalAuth,
  requireAuth,
  setSessionCookie,
  type AuthenticatedRequest,
} from './middleware/auth.ts';
import { createRateLimiter } from './middleware/rateLimit.ts';
import {
  AuthError,
  changeUserPassword,
  completePasswordReset,
  createDemoSession,
  loginWithPassword,
  registerUser,
  requestPasswordReset,
  resendVerificationOtp,
  verifyEmailOtp,
} from './services/authService.ts';
import {
  GEMINI_MISSING_KEY_MESSAGE,
  GeminiConfigError,
  checkOllamaReachable,
  extractMemoryCandidates,
  streamCompanionChat,
} from './services/aiProvider.ts';
import {
  evaluateQuotaSnapshot,
  isQuotaExceededErrorMessage,
} from '../packages/shared/quotas.ts';
import {
  clampSpeechParameters,
  detectPrimaryLanguage,
  generateConversationTitle,
  sanitizeSensitiveMemory,
  semanticMemorySearch,
} from '../packages/shared/rafiqLogic.ts';
import type {
  AiModelChoice,
  AppLanguage,
  MemoryCategory,
  MemoryImportance,
  MessageModality,
  PreferredLanguage,
  ServiceHealthSummary,
  ThemeMode,
} from '../packages/shared/types.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
}

function getStartOfUtcDayMs(now = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0);
}

function handleAuthError(res: Response, err: unknown): void {
  if (err instanceof AuthError) {
    res.status(err.statusCode).json({ errorCode: err.code, error: err.message });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Request failed.';
  res.status(500).json({ error: msg });
}

export interface CreateAppOptions {
  serveFrontend?: boolean;
  sqlitePath?: string;
  httpServer?: http.Server;
}

export async function createRafiqApp(options: CreateAppOptions = {}) {
  const repo = await initRepository(options.sqlitePath);
  const cfg = getServerConfig();

  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  const authLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 25 });
  const apiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });

  // Health + Free Usage Dashboard summary
  app.get('/api/health', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentCfg = getServerConfig();
      const [stats, ollamaReachable] = await Promise.all([
        repo.getGlobalStats(),
        checkOllamaReachable(),
      ]);

      let userQuota = null;
      let recentUsage = [] as Awaited<ReturnType<typeof repo.listUserUsage>>;

      if (req.auth?.userId) {
        const counts = await repo.getUserDailyUsageCounts(req.auth.userId, getStartOfUtcDayMs());
        userQuota = evaluateQuotaSnapshot(counts, currentCfg.freeLimits);
        recentUsage = await repo.listUserUsage(req.auth.userId, 20);
      }

      const payload: ServiceHealthSummary = {
        status: 'ok',
        service: 'rafiq-ai-free-tier',
        databaseMode: repo.mode,
        geminiConfigured: Boolean(currentCfg.geminiApiKey),
        smtpConfigured: currentCfg.smtpConfigured,
        ollamaBaseUrl: currentCfg.ollamaBaseUrl,
        ollamaReachable,
        freeTierLimits: {
          gemini: 'Gemini Free Tier (~5-15 RPM, daily RPD reset midnight PT; no billing auto-upgrade)',
          supabase: 'Supabase Free PostgreSQL (500 MB DB, 2 projects, pauses after 7d inactivity)',
          gmailSmtp: 'Gmail SMTP App Password (~500 emails/day standard limit)',
          voice: '100% Free Browser Web Speech API + SpeechSynthesis / Expo Speech ($0 API cost)',
          hosting: 'Render Free (sleeps after 15m; PG expires in 30d) or Railway $5/mo credit',
        },
        totals: stats,
        userQuota,
        recentUsage,
        timestamp: new Date().toISOString(),
      };
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Health check failed.' });
    }
  });

  // --- Authentication & Email OTP ---
  app.post('/api/auth/register', authLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        email?: string;
        password?: string;
        preferredName?: string;
        displayName?: string;
        uiLanguage?: AppLanguage;
      };
      const result = await registerUser({
        email: String(body?.email || ''),
        password: String(body?.password || ''),
        preferredName: body?.preferredName,
        displayName: body?.displayName,
        uiLanguage: body?.uiLanguage,
        ipAddress: req.ip || 'unknown',
      });
      res.status(201).json(result);
    } catch (err) {
      handleAuthError(res, err);
    }
  });

  app.post('/api/auth/resend-otp', authLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; language?: AppLanguage };
      const result = await resendVerificationOtp({
        email: String(body?.email || ''),
        language: body?.language,
        ipAddress: req.ip || 'unknown',
      });
      res.json(result);
    } catch (err) {
      handleAuthError(res, err);
    }
  });

  app.post('/api/auth/verify-otp', authLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; otp?: string; deviceName?: string };
      const session = await verifyEmailOtp({
        email: String(body?.email || ''),
        otp: String(body?.otp || ''),
        userAgent: String(req.headers['user-agent'] || ''),
        ipAddress: req.ip || 'unknown',
        deviceName: body?.deviceName,
      });
      setSessionCookie(res, session.accessToken, req);
      res.json(session);
    } catch (err) {
      handleAuthError(res, err);
    }
  });

  app.post('/api/auth/login', authLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; password?: string; deviceName?: string };
      const session = await loginWithPassword({
        email: String(body?.email || ''),
        password: String(body?.password || ''),
        userAgent: String(req.headers['user-agent'] || ''),
        ipAddress: req.ip || 'unknown',
        deviceName: body?.deviceName,
      });
      setSessionCookie(res, session.accessToken, req);
      res.json(session);
    } catch (err) {
      handleAuthError(res, err);
    }
  });

  app.post('/api/auth/demo', authLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as { uiLanguage?: AppLanguage; deviceName?: string };
      const session = await createDemoSession({
        uiLanguage: body?.uiLanguage,
        userAgent: String(req.headers['user-agent'] || ''),
        ipAddress: req.ip || 'unknown',
        deviceName: body?.deviceName,
      });
      setSessionCookie(res, session.accessToken, req);
      res.json(session);
    } catch (err) {
      handleAuthError(res, err);
    }
  });

  app.post('/api/auth/forgot-password', authLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; language?: AppLanguage };
      const result = await requestPasswordReset({
        email: String(body?.email || ''),
        language: body?.language,
        ipAddress: req.ip || 'unknown',
      });
      res.json(result);
    } catch (err) {
      handleAuthError(res, err);
    }
  });

  app.post('/api/auth/reset-password', authLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; otp?: string; newPassword?: string };
      await completePasswordReset({
        email: String(body?.email || ''),
        otp: String(body?.otp || ''),
        newPassword: String(body?.newPassword || ''),
        ipAddress: req.ip || 'unknown',
      });
      res.json({ ok: true });
    } catch (err) {
      handleAuthError(res, err);
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await repo.revokeSession(req.auth!.userId, req.auth!.sessionId);
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = await repo.findUserById(req.auth!.userId);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }
    const [profile, settings] = await Promise.all([
      repo.getProfile(user.id),
      repo.getSettings(user.id),
    ]);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
        createdAtMs: user.createdAtMs,
      },
      profile,
      settings,
      sessionId: req.auth!.sessionId,
    });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as { currentPassword?: string; newPassword?: string };
      await changeUserPassword({
        userId: req.auth!.userId,
        currentPassword: String(body?.currentPassword || ''),
        newPassword: String(body?.newPassword || ''),
        ipAddress: req.ip || 'unknown',
      });
      res.json({ ok: true });
    } catch (err) {
      handleAuthError(res, err);
    }
  });

  app.delete('/api/auth/account', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await repo.deleteUser(req.auth!.userId);
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  // --- Devices & Sessions ---
  app.get('/api/devices', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const sessions = await repo.listDeviceSessions(req.auth!.userId, req.auth!.sessionId);
    res.json({ sessions });
  });

  app.delete('/api/devices/:sessionId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await repo.revokeSession(req.auth!.userId, String(req.params.sessionId));
    res.json({ ok: true });
  });

  app.post('/api/devices/revoke-all', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    await repo.revokeAllUserSessions(req.auth!.userId);
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  // --- Profile, Settings & Data Backup Export ---
  app.patch('/api/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { displayName?: string; preferredName?: string; bio?: string };
    const updated = await repo.updateProfile(req.auth!.userId, {
      ...(typeof body.displayName === 'string' ? { displayName: body.displayName.trim().slice(0, 80) } : {}),
      ...(typeof body.preferredName === 'string' ? { preferredName: body.preferredName.trim().slice(0, 60) } : {}),
      ...(typeof body.bio === 'string' ? { bio: body.bio.trim().slice(0, 300) } : {}),
    });
    res.json({ profile: updated });
  });

  app.get('/api/settings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const settings = await repo.getSettings(req.auth!.userId);
    res.json({ settings });
  });

  app.patch('/api/settings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as Partial<{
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
    }>;

    const current = await repo.getSettings(req.auth!.userId);
    const clamped = clampSpeechParameters(
      body.voiceSpeed ?? current?.voiceSpeed ?? 1.0,
      body.voicePitch ?? current?.voicePitch ?? 1.0,
      body.voiceVolume ?? current?.voiceVolume ?? 1.0,
    );

    const safeAiModel: AiModelChoice | undefined =
      body.aiModel === 'gemini-4-hydrogen' ||
      body.aiModel === 'gemini-3.5-flash-lite' ||
      body.aiModel === 'ollama'
        ? body.aiModel
        : undefined;

    const updated = await repo.updateSettings(req.auth!.userId, {
      ...(body.uiLanguage === 'ar' || body.uiLanguage === 'en' ? { uiLanguage: body.uiLanguage } : {}),
      ...(body.preferredLanguage === 'ar' || body.preferredLanguage === 'en' || body.preferredLanguage === 'auto'
        ? { preferredLanguage: body.preferredLanguage }
        : {}),
      ...(body.theme === 'dark' || body.theme === 'light' ? { theme: body.theme } : {}),
      ...(safeAiModel ? { aiModel: safeAiModel } : {}),
      ...(typeof body.ollamaModel === 'string' ? { ollamaModel: body.ollamaModel.trim().slice(0, 60) || 'llama3.2' } : {}),
      ...(typeof body.voiceUri === 'string' ? { voiceUri: body.voiceUri.slice(0, 200) } : {}),
      ...(typeof body.voiceName === 'string' ? { voiceName: body.voiceName.slice(0, 120) } : {}),
      voiceSpeed: clamped.voiceSpeed,
      voicePitch: clamped.voicePitch,
      voiceVolume: clamped.voiceVolume,
      ...(typeof body.memoryEnabled === 'boolean' ? { memoryEnabled: body.memoryEnabled } : {}),
      ...(typeof body.autoReadReplies === 'boolean' ? { autoReadReplies: body.autoReadReplies } : {}),
    });

    res.json({ settings: updated });
  });

  app.get('/api/export', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const exported = await repo.exportUserData(req.auth!.userId);
    res.json({
      exportedAt: new Date().toISOString(),
      service: 'Rafiq AI – رفيقي الذكي',
      ...exported,
    });
  });

  // --- Conversations & Messages ---
  app.get('/api/conversations', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const conversations = await repo.listConversations(req.auth!.userId);
    res.json({ conversations });
  });

  app.post('/api/conversations', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { title?: string; language?: PreferredLanguage; modality?: MessageModality };
    const created = await repo.createConversation({
      id: makeId('conv'),
      userId: req.auth!.userId,
      title: body?.title?.trim().slice(0, 100) || (body?.language === 'en' ? 'New Conversation' : 'محادثة جديدة'),
      language: body?.language === 'en' || body?.language === 'auto' ? body.language : 'ar',
      lastModality: body?.modality === 'voice' ? 'voice' : 'text',
    });
    res.status(201).json({ conversation: created });
  });

  app.get('/api/conversations/:id/messages', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const conv = await repo.getConversation(req.auth!.userId, String(req.params.id));
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const messages = await repo.listMessages(req.auth!.userId, conv.id);
    res.json({ conversation: conv, messages });
  });

  app.delete('/api/conversations/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const deleted = await repo.deleteConversation(req.auth!.userId, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Consent-Gated Personal Memory ---
  app.get('/api/memories', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const memories = await repo.listMemories(req.auth!.userId);
    res.json({ memories });
  });

  app.post('/api/memories', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as {
      category?: MemoryCategory;
      content?: string;
      keywords?: string[];
      importance?: MemoryImportance;
      consentConfirmed?: boolean;
      sourceConversationId?: string;
    };

    if (body?.consentConfirmed !== true) {
      res.status(400).json({
        errorCode: 'CONSENT_REQUIRED',
        error: 'Explicit user consent is required before saving personal memory.',
      });
      return;
    }

    const content = String(body?.content || '').trim();
    const safety = sanitizeSensitiveMemory(content);
    if (!safety.safe) {
      res.status(400).json({ errorCode: 'UNSAFE_MEMORY', error: safety.reason });
      return;
    }

    const validCategories: MemoryCategory[] = ['preference', 'goal', 'project', 'fact', 'style'];
    const validImportance: MemoryImportance[] = ['low', 'medium', 'high'];

    const memory = await repo.createMemory({
      id: makeId('mem'),
      userId: req.auth!.userId,
      category: validCategories.includes(body.category as MemoryCategory)
        ? (body.category as MemoryCategory)
        : 'preference',
      content,
      keywords: Array.isArray(body.keywords) ? body.keywords.map(String).slice(0, 8) : [],
      importance: validImportance.includes(body.importance as MemoryImportance)
        ? (body.importance as MemoryImportance)
        : 'medium',
      consentConfirmed: true,
      sourceConversationId: body.sourceConversationId || null,
    });

    res.status(201).json({ memory });
  });

  app.patch('/api/memories/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as {
      category?: MemoryCategory;
      content?: string;
      keywords?: string[];
      importance?: MemoryImportance;
    };

    if (typeof body.content === 'string') {
      const safety = sanitizeSensitiveMemory(body.content);
      if (!safety.safe) {
        res.status(400).json({ errorCode: 'UNSAFE_MEMORY', error: safety.reason });
        return;
      }
    }

    const updated = await repo.updateMemory(req.auth!.userId, String(req.params.id), {
      ...(body.category ? { category: body.category } : {}),
      ...(typeof body.content === 'string' ? { content: body.content.trim() } : {}),
      ...(Array.isArray(body.keywords) ? { keywords: body.keywords.map(String).slice(0, 8) } : {}),
      ...(body.importance ? { importance: body.importance } : {}),
    });

    if (!updated) {
      res.status(404).json({ error: 'Memory item not found.' });
      return;
    }
    res.json({ memory: updated });
  });

  app.delete('/api/memories/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const deleted = await repo.deleteMemory(req.auth!.userId, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Memory item not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Voice Usage Logger (100% Free Browser Web Speech) ---
  app.post('/api/usage/voice', requireAuth, apiLimiter, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { seconds?: number };
    const secs = Math.min(600, Math.max(1, Math.round(Number(body?.seconds) || 0)));
    await repo.recordUsage({
      id: makeId('use'),
      userId: req.auth!.userId,
      feature: 'voice_chat',
      provider: 'browser-web-speech',
      model: 'WebSpeechAPI',
      inputTokens: 0,
      outputTokens: 0,
      voiceSeconds: secs,
      status: 'ok',
    });
    const counts = await repo.getUserDailyUsageCounts(req.auth!.userId, getStartOfUtcDayMs());
    res.json({ userQuota: evaluateQuotaSnapshot(counts, getServerConfig().freeLimits) });
  });

  // --- AI Companion Streaming Chat (Text + Voice Modalities in Shared Conversation) ---
  app.post('/api/chat/stream', requireAuth, apiLimiter, async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const currentCfg = getServerConfig();
    const body = req.body as {
      conversationId?: string;
      message?: string;
      modality?: MessageModality;
      preferredLanguage?: PreferredLanguage;
    };

    const userText = typeof body?.message === 'string' ? body.message.trim().slice(0, 8000) : '';
    if (!userText) {
      res.status(400).json({ error: 'Message content is required.' });
      return;
    }

    const modality: MessageModality = body?.modality === 'voice' ? 'voice' : 'text';
    const [profile, settings, allMemories, dailyCounts] = await Promise.all([
      repo.getProfile(userId),
      repo.getSettings(userId),
      repo.listMemories(userId),
      repo.getUserDailyUsageCounts(userId, getStartOfUtcDayMs()),
    ]);

    const modelChoice: AiModelChoice = settings?.aiModel || 'gemini-4-hydrogen';
    const quota = evaluateQuotaSnapshot(dailyCounts, currentCfg.freeLimits);

    if (quota.quotaExceeded && modelChoice !== 'ollama') {
      await repo.recordUsage({
        id: makeId('use'),
        userId,
        feature: modality === 'voice' ? 'voice_chat' : 'text_chat',
        provider: 'gemini',
        model: modelChoice,
        inputTokens: 0,
        outputTokens: 0,
        voiceSeconds: 0,
        status: 'quota_exceeded',
        errorCode: 'DAILY_FREE_LIMIT_REACHED',
      });
      res.status(429).json({
        errorCode: 'QUOTA_EXCEEDED',
        error: 'Daily free-tier limit reached. Wait until reset or switch to local Ollama in Settings.',
        quota,
      });
      return;
    }

    if (modelChoice !== 'ollama' && !currentCfg.geminiApiKey) {
      await repo.recordUsage({
        id: makeId('use'),
        userId,
        feature: modality === 'voice' ? 'voice_chat' : 'text_chat',
        provider: 'gemini',
        model: modelChoice,
        inputTokens: 0,
        outputTokens: 0,
        voiceSeconds: 0,
        status: 'error',
        errorCode: 'GEMINI_KEY_MISSING',
      });
      res.status(503).json({
        errorCode: 'GEMINI_KEY_MISSING',
        error: GEMINI_MISSING_KEY_MESSAGE,
      });
      return;
    }

    let conversationId = body?.conversationId?.trim() || '';
    let conv = conversationId ? await repo.getConversation(userId, conversationId) : null;

    const prefLang: PreferredLanguage =
      body?.preferredLanguage || settings?.preferredLanguage || 'ar';
    const uiLang: AppLanguage = settings?.uiLanguage || 'ar';

    if (!conv) {
      conversationId = conversationId || makeId('conv');
      conv = await repo.createConversation({
        id: conversationId,
        userId,
        title: generateConversationTitle(userText, uiLang),
        language: prefLang,
        lastModality: modality,
      });
    }

    const userLang = detectPrimaryLanguage(userText);
    const userMsg = await repo.createMessage({
      id: makeId('msg'),
      conversationId: conv.id,
      userId,
      role: 'user',
      content: userText,
      modality,
      language: userLang,
      model: modelChoice === 'ollama' ? settings?.ollamaModel || 'llama3.2' : modelChoice,
    });

    await repo.updateConversationMeta(userId, conv.id, {
      lastModality: modality,
      lastMessagePreview: userText.slice(0, 180),
      messageCountDelta: 1,
    });

    const history = await repo.listMessages(userId, conv.id);
    const relevantMemories =
      settings?.memoryEnabled !== false ? semanticMemorySearch(allMemories, userText, 6) : [];

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(
      `data: ${JSON.stringify({
        type: 'meta',
        conversationId: conv.id,
        conversationTitle: conv.title,
        userMessageId: userMsg.id,
      })}\n\n`,
    );

    let fullText = '';
    let inputTokens = 0;
    let outputTokens = 0;
    let usedProvider: 'gemini' | 'ollama' = modelChoice === 'ollama' ? 'ollama' : 'gemini';
    let usedModel = modelChoice === 'ollama' ? settings?.ollamaModel || 'llama3.2' : modelChoice;

    try {
      for await (const chunk of streamCompanionChat({
        modelChoice,
        ollamaModel: settings?.ollamaModel,
        messages: history.map((m) => ({
          role: m.role,
          content: m.content,
          modality: m.modality,
        })),
        preferredLanguage: prefLang,
        preferredName: profile?.preferredName,
        memories: relevantMemories,
        isVoiceMode: modality === 'voice',
      })) {
        usedProvider = chunk.provider;
        usedModel = chunk.model;
        if (chunk.text) {
          fullText += chunk.text;
          res.write(`data: ${JSON.stringify({ type: 'delta', text: chunk.text })}\n\n`);
        }
        if (typeof chunk.inputTokens === 'number') inputTokens = chunk.inputTokens;
        if (typeof chunk.outputTokens === 'number') outputTokens = chunk.outputTokens;
      }

      const replyLang = detectPrimaryLanguage(fullText || userText);
      const assistantMsg = await repo.createMessage({
        id: makeId('msg'),
        conversationId: conv.id,
        userId,
        role: 'assistant',
        content: fullText,
        modality,
        language: replyLang,
        model: usedModel,
      });

      await repo.updateConversationMeta(userId, conv.id, {
        lastModality: modality,
        lastMessagePreview: fullText.slice(0, 180),
        messageCountDelta: 1,
      });

      await repo.recordUsage({
        id: makeId('use'),
        userId,
        feature: modality === 'voice' ? 'voice_chat' : 'text_chat',
        provider: usedProvider,
        model: usedModel,
        inputTokens,
        outputTokens,
        voiceSeconds: 0,
        status: 'ok',
      });

      // Extract memory candidates WITHOUT saving — requires user consent in UI
      let memorySuggestions: Awaited<ReturnType<typeof extractMemoryCandidates>> = [];
      if (settings?.memoryEnabled !== false && fullText.trim()) {
        try {
          const rawCandidates = await extractMemoryCandidates(
            userText,
            fullText,
            allMemories,
            modelChoice,
          );
          memorySuggestions = rawCandidates.filter((c) => sanitizeSensitiveMemory(c.content).safe);
        } catch {
          memorySuggestions = [];
        }
      }

      const updatedCounts = await repo.getUserDailyUsageCounts(userId, getStartOfUtcDayMs());
      res.write(
        `data: ${JSON.stringify({
          type: 'done',
          conversationId: conv.id,
          assistantMessageId: assistantMsg.id,
          language: replyLang,
          model: usedModel,
          provider: usedProvider,
          memorySuggestions,
          quota: evaluateQuotaSnapshot(updatedCounts, currentCfg.freeLimits),
        })}\n\n`,
      );
      res.end();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Streaming failed.';
      const isQuota = isQuotaExceededErrorMessage(msg);
      const isGeminiConfig = err instanceof GeminiConfigError;
      const statusCode = isQuota ? 429 : isGeminiConfig ? err.statusCode : 500;
      const errorCode = isQuota
        ? 'QUOTA_EXCEEDED'
        : isGeminiConfig
        ? err.code
        : 'AI_ERROR';

      await repo.recordUsage({
        id: makeId('use'),
        userId,
        feature: modality === 'voice' ? 'voice_chat' : 'text_chat',
        provider: usedProvider,
        model: usedModel,
        inputTokens: 0,
        outputTokens: 0,
        voiceSeconds: 0,
        status: isQuota ? 'quota_exceeded' : 'error',
        errorCode: isQuota ? 'UPSTREAM_429_QUOTA' : errorCode,
      });
      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          statusCode,
          errorCode,
          error: isQuota
            ? 'Free-tier AI quota temporarily exceeded (429). Please wait or switch to local Ollama.'
            : msg,
        })}\n\n`,
      );
      res.end();
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Rafiq AI] Unhandled server error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'Internal server error.' });
  });

  if (options.serveFrontend !== false) {
    if (!cfg.isProd) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          ...(options.httpServer ? { ws: { server: options.httpServer } } : {}),
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return { app, repo };
}
