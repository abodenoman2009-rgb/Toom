import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { DEFAULT_FREE_LIMITS, type FreeTierQuotaLimits } from '../../packages/shared/quotas.ts';

// Load local env files in priority order without overriding host/Secrets env vars.
for (const envFile of ['.env.local', '.env']) {
  const fullPath = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    dotenv.config({ path: fullPath, override: false, quiet: true });
  }
}

function parsePositiveInt(val: string | undefined, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function sanitizeEnvSecret(val: string | undefined): string {
  const trimmed = (val || '').trim().replace(/^["']|["']$/g, '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower === 'your_key_here' ||
    lower === 'your_api_key' ||
    lower === 'your_gemini_api_key' ||
    lower === 'changeme' ||
    lower.startsWith('<your_')
  ) {
    return '';
  }
  return trimmed;
}

const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export function getServerConfig() {
  const databaseUrl = process.env.DATABASE_URL?.trim() || '';
  const geminiApiKey =
    sanitizeEnvSecret(process.env.GEMINI_API_KEY) ||
    sanitizeEnvSecret(process.env.GOOGLE_API_KEY);
  const smtpUser = process.env.SMTP_USER?.trim() || '';
  const smtpPassword = process.env.SMTP_PASSWORD?.trim() || '';
  const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const smtpPort = parsePositiveInt(process.env.SMTP_PORT, 587);
  const smtpFromName = process.env.SMTP_FROM_NAME?.trim() || 'Rafiq AI';
  const ollamaBaseUrl = process.env.OLLAMA_BASE_URL?.trim() || 'http://localhost:11434';
  const appUrl = process.env.APP_URL?.trim() || 'http://localhost:3000';
  const jwtSecret = process.env.JWT_SECRET?.trim() || EPHEMERAL_JWT_SECRET;
  const isProd = process.env.NODE_ENV === 'production';

  const freeLimits: FreeTierQuotaLimits = {
    dailyMessages: parsePositiveInt(process.env.FREE_DAILY_MESSAGES_LIMIT, DEFAULT_FREE_LIMITS.dailyMessages),
    dailyAiRequests: parsePositiveInt(process.env.FREE_DAILY_AI_REQUESTS_LIMIT, DEFAULT_FREE_LIMITS.dailyAiRequests),
    dailyVoiceSeconds: parsePositiveInt(process.env.FREE_DAILY_VOICE_SECONDS_LIMIT, DEFAULT_FREE_LIMITS.dailyVoiceSeconds),
  };

  return {
    port: parsePositiveInt(process.env.PORT, 3000),
    isProd,
    appUrl,
    jwtSecret,
    databaseUrl,
    geminiApiKey,
    smtpConfigured: Boolean(smtpUser && smtpPassword),
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPassword,
    smtpFromName,
    ollamaBaseUrl,
    freeLimits,
  };
}
