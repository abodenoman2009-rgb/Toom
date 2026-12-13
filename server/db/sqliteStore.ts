import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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

export class SqlitePreviewStore implements RafiqRepository {
  readonly mode = 'sqlite-preview' as const;
  private db!: DatabaseSync;
  private readonly dbPath: string;

  constructor(dbPath = path.resolve(process.cwd(), '.data', 'rafiq.db')) {
    this.dbPath = dbPath;
  }

  async init(): Promise<void> {
    if (this.dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA journal_mode = WAL;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        email_verified INTEGER NOT NULL DEFAULT 0,
        failed_login_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until_ms INTEGER,
        revoked_before_ms INTEGER,
        created_at_ms INTEGER NOT NULL,
        updated_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS user_profiles (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        display_name TEXT NOT NULL DEFAULT '',
        preferred_name TEXT NOT NULL DEFAULT '',
        bio TEXT NOT NULL DEFAULT '',
        updated_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        ui_language TEXT NOT NULL DEFAULT 'ar',
        preferred_language TEXT NOT NULL DEFAULT 'ar',
        theme TEXT NOT NULL DEFAULT 'dark',
        ai_model TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
        ollama_model TEXT NOT NULL DEFAULT 'llama3.2',
        voice_uri TEXT NOT NULL DEFAULT '',
        voice_name TEXT NOT NULL DEFAULT '',
        voice_speed REAL NOT NULL DEFAULT 1.0,
        voice_pitch REAL NOT NULL DEFAULT 1.0,
        voice_volume REAL NOT NULL DEFAULT 1.0,
        memory_enabled INTEGER NOT NULL DEFAULT 1,
        auto_read_replies INTEGER NOT NULL DEFAULT 1,
        updated_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'ar',
        last_modality TEXT NOT NULL DEFAULT 'text',
        last_message_preview TEXT NOT NULL DEFAULT '',
        message_count INTEGER NOT NULL DEFAULT 0,
        created_at_ms INTEGER NOT NULL,
        updated_at_ms INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_conv_user ON conversations(user_id, updated_at_ms DESC);

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        modality TEXT NOT NULL DEFAULT 'text',
        language TEXT NOT NULL DEFAULT 'ar',
        model TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
        created_at_ms INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id, created_at_ms ASC);

      CREATE TABLE IF NOT EXISTS memory_items (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        content TEXT NOT NULL,
        keywords_json TEXT NOT NULL DEFAULT '[]',
        importance TEXT NOT NULL DEFAULT 'medium',
        consent_confirmed INTEGER NOT NULL DEFAULT 1,
        source_conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
        created_at_ms INTEGER NOT NULL,
        updated_at_ms INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_mem_user ON memory_items(user_id, updated_at_ms DESC);

      CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        device_name TEXT NOT NULL,
        platform TEXT NOT NULL,
        user_agent TEXT NOT NULL DEFAULT '',
        last_ip TEXT NOT NULL DEFAULT '',
        last_seen_at_ms INTEGER NOT NULL,
        created_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL,
        revoked INTEGER NOT NULL DEFAULT 0,
        expires_at_ms INTEGER NOT NULL,
        last_active_at_ms INTEGER NOT NULL,
        created_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS email_verifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        used INTEGER NOT NULL DEFAULT 0,
        expires_at_ms INTEGER NOT NULL,
        created_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS password_resets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        used INTEGER NOT NULL DEFAULT 0,
        expires_at_ms INTEGER NOT NULL,
        created_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS usage_records (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        feature TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        voice_seconds INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'ok',
        error_code TEXT,
        created_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS security_events (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        event_type TEXT NOT NULL,
        ip_address TEXT NOT NULL DEFAULT '',
        detail TEXT NOT NULL DEFAULT '',
        created_at_ms INTEGER NOT NULL
      );
    `);
  }

  async close(): Promise<void> {
    this.db?.close();
  }

  private mapUser(row: Record<string, unknown> | undefined): UserRecord | null {
    if (!row) return null;
    return {
      id: String(row.id),
      email: String(row.email),
      passwordHash: String(row.password_hash),
      emailVerified: Boolean(row.email_verified),
      failedLoginAttempts: Number(row.failed_login_attempts),
      lockedUntilMs: row.locked_until_ms == null ? null : Number(row.locked_until_ms),
      revokedBeforeMs: row.revoked_before_ms == null ? null : Number(row.revoked_before_ms),
      createdAtMs: Number(row.created_at_ms),
      updatedAtMs: Number(row.updated_at_ms),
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
    const now = Date.now();
    const email = params.email.trim().toLowerCase();
    const uiLang = params.uiLanguage === 'en' ? 'en' : 'ar';

    this.db
      .prepare(
        `INSERT INTO users (id, email, password_hash, email_verified, failed_login_attempts, created_at_ms, updated_at_ms)
         VALUES (?, ?, ?, 0, 0, ?, ?)`,
      )
      .run(params.id, email, params.passwordHash, now, now);

    this.db
      .prepare(
        `INSERT INTO user_profiles (user_id, display_name, preferred_name, bio, updated_at_ms)
         VALUES (?, ?, ?, '', ?)`,
      )
      .run(params.id, params.displayName, params.preferredName, now);

    this.db
      .prepare(
        `INSERT INTO user_settings (user_id, ui_language, preferred_language, theme, ai_model, ollama_model, voice_uri, voice_name, voice_speed, voice_pitch, voice_volume, memory_enabled, auto_read_replies, updated_at_ms)
         VALUES (?, ?, ?, 'dark', 'gemini-4-hydrogen', 'llama3.2', '', '', 1.0, 1.0, 1.0, 1, 1, ?)`,
      )
      .run(params.id, uiLang, uiLang, now);

    const created = await this.findUserById(params.id);
    if (!created) throw new Error('Failed to create user');
    return created;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
    return this.mapUser(row);
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(userId) as Record<string, unknown> | undefined;
    return this.mapUser(row);
  }

  async markEmailVerified(userId: string): Promise<void> {
    this.db
      .prepare('UPDATE users SET email_verified = 1, updated_at_ms = ? WHERE id = ?')
      .run(Date.now(), userId);
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    this.db
      .prepare('UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until_ms = NULL, updated_at_ms = ? WHERE id = ?')
      .run(passwordHash, Date.now(), userId);
  }

  async updateLoginFailures(userId: string, failedAttempts: number, lockedUntilMs: number | null): Promise<void> {
    this.db
      .prepare('UPDATE users SET failed_login_attempts = ?, locked_until_ms = ?, updated_at_ms = ? WHERE id = ?')
      .run(failedAttempts, lockedUntilMs, Date.now(), userId);
  }

  async setRevokedBefore(userId: string, revokedBeforeMs: number): Promise<void> {
    this.db
      .prepare('UPDATE users SET revoked_before_ms = ?, updated_at_ms = ? WHERE id = ?')
      .run(revokedBeforeMs, Date.now(), userId);
  }

  async deleteUser(userId: string): Promise<void> {
    this.db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  }

  async getProfile(userId: string): Promise<UserProfileDTO | null> {
    const row = this.db
      .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
      .get(userId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      userId: String(row.user_id),
      displayName: String(row.display_name || ''),
      preferredName: String(row.preferred_name || ''),
      bio: String(row.bio || ''),
      updatedAtMs: Number(row.updated_at_ms),
    };
  }

  async updateProfile(
    userId: string,
    patch: Partial<Pick<UserProfileDTO, 'displayName' | 'preferredName' | 'bio'>>,
  ): Promise<UserProfileDTO> {
    const existing = await this.getProfile(userId);
    const now = Date.now();
    const displayName = patch.displayName ?? existing?.displayName ?? '';
    const preferredName = patch.preferredName ?? existing?.preferredName ?? '';
    const bio = patch.bio ?? existing?.bio ?? '';

    this.db
      .prepare(
        `INSERT INTO user_profiles (user_id, display_name, preferred_name, bio, updated_at_ms)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET display_name = excluded.display_name, preferred_name = excluded.preferred_name, bio = excluded.bio, updated_at_ms = excluded.updated_at_ms`,
      )
      .run(userId, displayName, preferredName, bio, now);

    return { userId, displayName, preferredName, bio, updatedAtMs: now };
  }

  async getSettings(userId: string): Promise<UserSettingsDTO | null> {
    const row = this.db
      .prepare('SELECT * FROM user_settings WHERE user_id = ?')
      .get(userId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      userId: String(row.user_id),
      uiLanguage: (row.ui_language === 'en' ? 'en' : 'ar') as AppLanguage,
      preferredLanguage: (row.preferred_language as PreferredLanguage) || 'ar',
      theme: (row.theme === 'light' ? 'light' : 'dark') as ThemeMode,
      aiModel: (row.ai_model as AiModelChoice) || 'gemini-4-hydrogen',
      ollamaModel: String(row.ollama_model || 'llama3.2'),
      voiceUri: String(row.voice_uri || ''),
      voiceName: String(row.voice_name || ''),
      voiceSpeed: Number(row.voice_speed ?? 1.0),
      voicePitch: Number(row.voice_pitch ?? 1.0),
      voiceVolume: Number(row.voice_volume ?? 1.0),
      memoryEnabled: Boolean(row.memory_enabled),
      autoReadReplies: Boolean(row.auto_read_replies),
      updatedAtMs: Number(row.updated_at_ms),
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
    const current = (await this.getSettings(userId)) || {
      userId,
      uiLanguage: 'ar' as AppLanguage,
      preferredLanguage: 'ar' as PreferredLanguage,
      theme: 'dark' as ThemeMode,
      aiModel: 'gemini-4-hydrogen' as AiModelChoice,
      ollamaModel: 'llama3.2',
      voiceUri: '',
      voiceName: '',
      voiceSpeed: 1.0,
      voicePitch: 1.0,
      voiceVolume: 1.0,
      memoryEnabled: true,
      autoReadReplies: true,
      updatedAtMs: Date.now(),
    };
    const next: UserSettingsDTO = { ...current, ...patch, updatedAtMs: Date.now() };

    this.db
      .prepare(
        `INSERT INTO user_settings (
          user_id, ui_language, preferred_language, theme, ai_model, ollama_model,
          voice_uri, voice_name, voice_speed, voice_pitch, voice_volume,
          memory_enabled, auto_read_replies, updated_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          ui_language = excluded.ui_language,
          preferred_language = excluded.preferred_language,
          theme = excluded.theme,
          ai_model = excluded.ai_model,
          ollama_model = excluded.ollama_model,
          voice_uri = excluded.voice_uri,
          voice_name = excluded.voice_name,
          voice_speed = excluded.voice_speed,
          voice_pitch = excluded.voice_pitch,
          voice_volume = excluded.voice_volume,
          memory_enabled = excluded.memory_enabled,
          auto_read_replies = excluded.auto_read_replies,
          updated_at_ms = excluded.updated_at_ms`,
      )
      .run(
        userId,
        next.uiLanguage,
        next.preferredLanguage,
        next.theme,
        next.aiModel,
        next.ollamaModel,
        next.voiceUri,
        next.voiceName,
        next.voiceSpeed,
        next.voicePitch,
        next.voiceVolume,
        next.memoryEnabled ? 1 : 0,
        next.autoReadReplies ? 1 : 0,
        next.updatedAtMs,
      );

    return next;
  }

  async createEmailVerification(record: Omit<OtpChallengeRecord, 'attempts' | 'used' | 'createdAtMs'>): Promise<void> {
    const email = record.email.trim().toLowerCase();
    this.db.prepare('UPDATE email_verifications SET used = 1 WHERE email = ? AND used = 0').run(email);
    this.db
      .prepare(
        `INSERT INTO email_verifications (id, user_id, email, otp_hash, attempts, used, expires_at_ms, created_at_ms)
         VALUES (?, ?, ?, ?, 0, 0, ?, ?)`,
      )
      .run(record.id, record.userId, email, record.otpHash, record.expiresAtMs, Date.now());
  }

  async getLatestEmailVerification(email: string): Promise<OtpChallengeRecord | null> {
    const row = this.db
      .prepare(
        'SELECT * FROM email_verifications WHERE email = ? AND used = 0 ORDER BY created_at_ms DESC LIMIT 1',
      )
      .get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      userId: String(row.user_id),
      email: String(row.email),
      otpHash: String(row.otp_hash),
      attempts: Number(row.attempts),
      used: Boolean(row.used),
      expiresAtMs: Number(row.expires_at_ms),
      createdAtMs: Number(row.created_at_ms),
    };
  }

  async incrementEmailVerificationAttempts(id: string): Promise<void> {
    this.db.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?').run(id);
  }

  async markEmailVerificationUsed(id: string): Promise<void> {
    this.db.prepare('UPDATE email_verifications SET used = 1 WHERE id = ?').run(id);
  }

  async createPasswordReset(record: Omit<OtpChallengeRecord, 'attempts' | 'used' | 'createdAtMs'>): Promise<void> {
    const email = record.email.trim().toLowerCase();
    this.db.prepare('UPDATE password_resets SET used = 1 WHERE email = ? AND used = 0').run(email);
    this.db
      .prepare(
        `INSERT INTO password_resets (id, user_id, email, otp_hash, attempts, used, expires_at_ms, created_at_ms)
         VALUES (?, ?, ?, ?, 0, 0, ?, ?)`,
      )
      .run(record.id, record.userId, email, record.otpHash, record.expiresAtMs, Date.now());
  }

  async getLatestPasswordReset(email: string): Promise<OtpChallengeRecord | null> {
    const row = this.db
      .prepare(
        'SELECT * FROM password_resets WHERE email = ? AND used = 0 ORDER BY created_at_ms DESC LIMIT 1',
      )
      .get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      userId: String(row.user_id),
      email: String(row.email),
      otpHash: String(row.otp_hash),
      attempts: Number(row.attempts),
      used: Boolean(row.used),
      expiresAtMs: Number(row.expires_at_ms),
      createdAtMs: Number(row.created_at_ms),
    };
  }

  async incrementPasswordResetAttempts(id: string): Promise<void> {
    this.db.prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?').run(id);
  }

  async markPasswordResetUsed(id: string): Promise<void> {
    this.db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(id);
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
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO devices (id, user_id, device_name, platform, user_agent, last_ip, last_seen_at_ms, created_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET device_name = excluded.device_name, platform = excluded.platform, last_ip = excluded.last_ip, last_seen_at_ms = excluded.last_seen_at_ms`,
      )
      .run(params.deviceId, params.userId, params.deviceName, params.platform, params.userAgent, params.lastIp, now, now);

    this.db
      .prepare(
        `INSERT INTO sessions (id, user_id, device_id, token_hash, revoked, expires_at_ms, last_active_at_ms, created_at_ms)
         VALUES (?, ?, ?, ?, 0, ?, ?, ?)`,
      )
      .run(params.sessionId, params.userId, params.deviceId, params.tokenHash, params.expiresAtMs, now, now);
  }

  async getSessionById(sessionId: string): Promise<SessionRecord | null> {
    const row = this.db
      .prepare('SELECT * FROM sessions WHERE id = ?')
      .get(sessionId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      userId: String(row.user_id),
      deviceId: String(row.device_id),
      tokenHash: String(row.token_hash),
      revoked: Boolean(row.revoked),
      expiresAtMs: Number(row.expires_at_ms),
      lastActiveAtMs: Number(row.last_active_at_ms),
      createdAtMs: Number(row.created_at_ms),
    };
  }

  async touchSession(sessionId: string): Promise<void> {
    this.db.prepare('UPDATE sessions SET last_active_at_ms = ? WHERE id = ?').run(Date.now(), sessionId);
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    this.db.prepare('UPDATE sessions SET revoked = 1 WHERE id = ? AND user_id = ?').run(sessionId, userId);
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    const now = Date.now();
    this.db.prepare('UPDATE sessions SET revoked = 1 WHERE user_id = ?').run(userId);
    this.db.prepare('UPDATE users SET revoked_before_ms = ?, updated_at_ms = ? WHERE id = ?').run(now, now, userId);
  }

  async listDeviceSessions(userId: string, currentSessionId?: string | null): Promise<DeviceSessionDTO[]> {
    const rows = this.db
      .prepare(
        `SELECT s.id AS session_id, s.device_id, d.device_name, d.platform, d.last_ip, s.revoked, s.last_active_at_ms, s.created_at_ms
         FROM sessions s
         JOIN devices d ON d.id = s.device_id
         WHERE s.user_id = ?
         ORDER BY s.last_active_at_ms DESC
         LIMIT 25`,
      )
      .all(userId) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      sessionId: String(r.session_id),
      deviceId: String(r.device_id),
      deviceName: String(r.device_name),
      platform: String(r.platform),
      lastIp: String(r.last_ip || ''),
      revoked: Boolean(r.revoked),
      isCurrent: Boolean(currentSessionId && String(r.session_id) === currentSessionId),
      lastActiveAtMs: Number(r.last_active_at_ms),
      createdAtMs: Number(r.created_at_ms),
    }));
  }

  private mapConv(row: Record<string, unknown>): ConversationDTO {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      title: String(row.title),
      language: (row.language as PreferredLanguage) || 'ar',
      lastModality: (row.last_modality === 'voice' ? 'voice' : 'text') as MessageModality,
      lastMessagePreview: String(row.last_message_preview || ''),
      messageCount: Number(row.message_count || 0),
      createdAtMs: Number(row.created_at_ms),
      updatedAtMs: Number(row.updated_at_ms),
    };
  }

  async listConversations(userId: string): Promise<ConversationDTO[]> {
    const rows = this.db
      .prepare('SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at_ms DESC LIMIT 100')
      .all(userId) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapConv(r));
  }

  async getConversation(userId: string, conversationId: string): Promise<ConversationDTO | null> {
    const row = this.db
      .prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?')
      .get(conversationId, userId) as Record<string, unknown> | undefined;
    return row ? this.mapConv(row) : null;
  }

  async createConversation(params: {
    id: string;
    userId: string;
    title: string;
    language: PreferredLanguage;
    lastModality: MessageModality;
  }): Promise<ConversationDTO> {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO conversations (id, user_id, title, language, last_modality, last_message_preview, message_count, created_at_ms, updated_at_ms)
         VALUES (?, ?, ?, ?, ?, '', 0, ?, ?)`,
      )
      .run(params.id, params.userId, params.title, params.language, params.lastModality, now, now);

    return {
      id: params.id,
      userId: params.userId,
      title: params.title,
      language: params.language,
      lastModality: params.lastModality,
      lastMessagePreview: '',
      messageCount: 0,
      createdAtMs: now,
      updatedAtMs: now,
    };
  }

  async updateConversationMeta(
    userId: string,
    conversationId: string,
    patch: { title?: string; lastModality?: MessageModality; lastMessagePreview?: string; messageCountDelta?: number },
  ): Promise<void> {
    const conv = await this.getConversation(userId, conversationId);
    if (!conv) return;
    const now = Date.now();
    this.db
      .prepare(
        `UPDATE conversations
         SET title = ?, last_modality = ?, last_message_preview = ?, message_count = message_count + ?, updated_at_ms = ?
         WHERE id = ? AND user_id = ?`,
      )
      .run(
        patch.title ?? conv.title,
        patch.lastModality ?? conv.lastModality,
        patch.lastMessagePreview ?? conv.lastMessagePreview,
        patch.messageCountDelta ?? 0,
        now,
        conversationId,
        userId,
      );
  }

  async deleteConversation(userId: string, conversationId: string): Promise<boolean> {
    const result = this.db
      .prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?')
      .run(conversationId, userId);
    return Number(result.changes) > 0;
  }

  async listMessages(userId: string, conversationId: string): Promise<ChatMessageDTO[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at_ms ASC LIMIT 300',
      )
      .all(conversationId, userId) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      conversationId: String(r.conversation_id),
      role: (r.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: String(r.content),
      modality: (r.modality === 'voice' ? 'voice' : 'text') as MessageModality,
      language: (r.language === 'en' ? 'en' : 'ar') as AppLanguage,
      model: String(r.model || 'gemini-4-hydrogen'),
      createdAtMs: Number(r.created_at_ms),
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
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO messages (id, conversation_id, user_id, role, content, modality, language, model, created_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        params.id,
        params.conversationId,
        params.userId,
        params.role,
        params.content,
        params.modality,
        params.language,
        params.model,
        now,
      );

    return {
      ...params,
      createdAtMs: now,
    };
  }

  private mapMemory(row: Record<string, unknown>): MemoryItemDTO {
    let keywords: string[] = [];
    try {
      const parsed = JSON.parse(String(row.keywords_json || '[]'));
      if (Array.isArray(parsed)) keywords = parsed.map(String);
    } catch {
      keywords = [];
    }
    return {
      id: String(row.id),
      userId: String(row.user_id),
      category: row.category as MemoryCategory,
      content: String(row.content),
      keywords,
      importance: row.importance as MemoryImportance,
      consentConfirmed: Boolean(row.consent_confirmed),
      sourceConversationId: row.source_conversation_id ? String(row.source_conversation_id) : null,
      createdAtMs: Number(row.created_at_ms),
      updatedAtMs: Number(row.updated_at_ms),
    };
  }

  async listMemories(userId: string): Promise<MemoryItemDTO[]> {
    const rows = this.db
      .prepare('SELECT * FROM memory_items WHERE user_id = ? ORDER BY updated_at_ms DESC LIMIT 200')
      .all(userId) as Array<Record<string, unknown>>;
    return rows.map((r) => this.mapMemory(r));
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
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO memory_items (id, user_id, category, content, keywords_json, importance, consent_confirmed, source_conversation_id, created_at_ms, updated_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        params.id,
        params.userId,
        params.category,
        params.content,
        JSON.stringify(params.keywords || []),
        params.importance,
        params.consentConfirmed ? 1 : 0,
        params.sourceConversationId || null,
        now,
        now,
      );

    return {
      ...params,
      createdAtMs: now,
      updatedAtMs: now,
    };
  }

  async updateMemory(
    userId: string,
    memoryId: string,
    patch: Partial<Pick<MemoryItemDTO, 'category' | 'content' | 'keywords' | 'importance'>>,
  ): Promise<MemoryItemDTO | null> {
    const existingRow = this.db
      .prepare('SELECT * FROM memory_items WHERE id = ? AND user_id = ?')
      .get(memoryId, userId) as Record<string, unknown> | undefined;
    if (!existingRow) return null;
    const existing = this.mapMemory(existingRow);
    const now = Date.now();
    const updated: MemoryItemDTO = {
      ...existing,
      ...patch,
      updatedAtMs: now,
    };

    this.db
      .prepare(
        `UPDATE memory_items
         SET category = ?, content = ?, keywords_json = ?, importance = ?, updated_at_ms = ?
         WHERE id = ? AND user_id = ?`,
      )
      .run(
        updated.category,
        updated.content,
        JSON.stringify(updated.keywords),
        updated.importance,
        now,
        memoryId,
        userId,
      );

    return updated;
  }

  async deleteMemory(userId: string, memoryId: string): Promise<boolean> {
    const res = this.db
      .prepare('DELETE FROM memory_items WHERE id = ? AND user_id = ?')
      .run(memoryId, userId);
    return Number(res.changes) > 0;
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
    this.db
      .prepare(
        `INSERT INTO usage_records (id, user_id, feature, provider, model, input_tokens, output_tokens, voice_seconds, status, error_code, created_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        params.id,
        params.userId,
        params.feature,
        params.provider,
        params.model,
        params.inputTokens,
        params.outputTokens,
        params.voiceSeconds,
        params.status,
        params.errorCode || null,
        Date.now(),
      );
  }

  async getUserDailyUsageCounts(userId: string, sinceMs: number): Promise<{
    messagesUsedToday: number;
    aiRequestsUsedToday: number;
    voiceSecondsUsedToday: number;
  }> {
    const msgRow = this.db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM messages WHERE user_id = ? AND role = 'user' AND created_at_ms >= ?",
      )
      .get(userId, sinceMs) as { cnt: number };

    const aiRow = this.db
      .prepare(
        "SELECT COUNT(*) AS reqs, COALESCE(SUM(voice_seconds), 0) AS secs FROM usage_records WHERE user_id = ? AND status = 'ok' AND created_at_ms >= ?",
      )
      .get(userId, sinceMs) as { reqs: number; secs: number };

    return {
      messagesUsedToday: Number(msgRow?.cnt || 0),
      aiRequestsUsedToday: Number(aiRow?.reqs || 0),
      voiceSecondsUsedToday: Number(aiRow?.secs || 0),
    };
  }

  async listUserUsage(userId: string, limit = 30): Promise<UsageRecordDTO[]> {
    const rows = this.db
      .prepare('SELECT * FROM usage_records WHERE user_id = ? ORDER BY created_at_ms DESC LIMIT ?')
      .all(userId, limit) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      feature: r.feature as UsageRecordDTO['feature'],
      provider: String(r.provider),
      model: String(r.model),
      inputTokens: Number(r.input_tokens || 0),
      outputTokens: Number(r.output_tokens || 0),
      voiceSeconds: Number(r.voice_seconds || 0),
      status: r.status as UsageRecordDTO['status'],
      errorCode: r.error_code ? String(r.error_code) : null,
      createdAtMs: Number(r.created_at_ms),
    }));
  }

  async getGlobalStats(): Promise<{
    totalUsers: number;
    totalConversations: number;
    totalMessages: number;
    totalAiRequests: number;
    totalVoiceSeconds: number;
    quotaErrorCount: number;
  }> {
    const u = this.db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number };
    const conv = this.db.prepare('SELECT COUNT(*) AS c FROM conversations').get() as { c: number };
    const msg = this.db.prepare('SELECT COUNT(*) AS c FROM messages').get() as { c: number };
    const ai = this.db
      .prepare(
        "SELECT COUNT(*) AS reqs, COALESCE(SUM(voice_seconds), 0) AS secs, SUM(CASE WHEN status = 'quota_exceeded' THEN 1 ELSE 0 END) AS quotas FROM usage_records",
      )
      .get() as { reqs: number; secs: number; quotas: number };

    return {
      totalUsers: Number(u?.c || 0),
      totalConversations: Number(conv?.c || 0),
      totalMessages: Number(msg?.c || 0),
      totalAiRequests: Number(ai?.reqs || 0),
      totalVoiceSeconds: Number(ai?.secs || 0),
      quotaErrorCount: Number(ai?.quotas || 0),
    };
  }

  async logSecurityEvent(params: {
    id: string;
    userId?: string | null;
    eventType: string;
    ipAddress: string;
    detail: string;
  }): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO security_events (id, user_id, event_type, ip_address, detail, created_at_ms)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(params.id, params.userId || null, params.eventType, params.ipAddress, params.detail, Date.now());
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
