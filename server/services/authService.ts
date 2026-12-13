import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getServerConfig } from '../config/env.ts';
import { getRepository } from '../db/index.ts';
import { validatePasswordStrength } from '../../packages/shared/rafiqLogic.ts';
import type { AppLanguage, AuthUserDTO, UserProfileDTO, UserSettingsDTO } from '../../packages/shared/types.ts';
import { sendOtpEmail } from './emailService.ts';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const MAX_LOGIN_FAILURES = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthSessionPayload {
  user: AuthUserDTO;
  profile: UserProfileDTO;
  settings: UserSettingsDTO;
  accessToken: string;
  sessionId: string;
}

export class AuthError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
}

function hashSha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function parseDeviceInfo(userAgent: string, requestedDeviceName?: string) {
  const cleanUa = (userAgent || '').slice(0, 240);
  const isMobile = /mobile|android|iphone|ipad/i.test(cleanUa);
  const platform = /android/i.test(cleanUa)
    ? 'Android'
    : /iphone|ipad/i.test(cleanUa)
    ? 'iOS'
    : /mac/i.test(cleanUa)
    ? 'macOS'
    : /win/i.test(cleanUa)
    ? 'Windows'
    : /linux/i.test(cleanUa)
    ? 'Linux'
    : 'Web';
  const defaultName = isMobile ? `Mobile (${platform})` : `Browser (${platform})`;
  const deviceName = requestedDeviceName?.trim().slice(0, 80) || defaultName;
  const deviceId = `dev_${hashSha256(`${platform}:${deviceName}:${cleanUa.slice(0, 60)}`).slice(0, 24)}`;
  return { deviceId, deviceName, platform, userAgent: cleanUa };
}

export async function registerUser(params: {
  email: string;
  password: string;
  preferredName?: string;
  displayName?: string;
  uiLanguage?: AppLanguage;
  ipAddress: string;
}): Promise<{ userId: string; email: string; deliveryMode: 'smtp' | 'dev-console' }> {
  const repo = getRepository();
  const email = params.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AuthError(400, 'INVALID_EMAIL', 'Please provide a valid email address.');
  }

  const pwCheck = validatePasswordStrength(params.password);
  if (!pwCheck.valid) {
    throw new AuthError(400, 'WEAK_PASSWORD', pwCheck.reason || 'Password is too weak.');
  }

  const existing = await repo.findUserByEmail(email);
  if (existing && existing.emailVerified) {
    throw new AuthError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(params.password, 10);
  let userId: string;

  if (existing && !existing.emailVerified) {
    await repo.updatePasswordHash(existing.id, passwordHash);
    await repo.updateProfile(existing.id, {
      preferredName: params.preferredName?.trim().slice(0, 60) || '',
      displayName: params.displayName?.trim().slice(0, 80) || '',
    });
    userId = existing.id;
  } else {
    userId = makeId('usr');
    await repo.createUser({
      id: userId,
      email,
      passwordHash,
      preferredName: params.preferredName?.trim().slice(0, 60) || '',
      displayName: params.displayName?.trim().slice(0, 80) || '',
      uiLanguage: params.uiLanguage || 'ar',
    });
  }

  const otp = generateSixDigitOtp();
  await repo.createEmailVerification({
    id: makeId('otp'),
    userId,
    email,
    otpHash: hashSha256(`${email}:${otp}`),
    expiresAtMs: Date.now() + OTP_TTL_MS,
  });

  const emailResult = await sendOtpEmail({
    to: email,
    otp,
    purpose: 'verify_email',
    language: params.uiLanguage || 'ar',
  });

  await repo.logSecurityEvent({
    id: makeId('sec'),
    userId,
    eventType: 'REGISTER_OTP_SENT',
    ipAddress: params.ipAddress,
    detail: `delivery=${emailResult.deliveryMode}`,
  });

  return { userId, email, deliveryMode: emailResult.deliveryMode };
}

export async function resendVerificationOtp(params: {
  email: string;
  language?: AppLanguage;
  ipAddress: string;
}): Promise<{ deliveryMode: 'smtp' | 'dev-console' }> {
  const repo = getRepository();
  const email = params.email.trim().toLowerCase();
  const user = await repo.findUserByEmail(email);
  if (!user) {
    throw new AuthError(404, 'USER_NOT_FOUND', 'No account found for this email.');
  }
  if (user.emailVerified) {
    throw new AuthError(400, 'ALREADY_VERIFIED', 'This email is already verified.');
  }

  const otp = generateSixDigitOtp();
  await repo.createEmailVerification({
    id: makeId('otp'),
    userId: user.id,
    email,
    otpHash: hashSha256(`${email}:${otp}`),
    expiresAtMs: Date.now() + OTP_TTL_MS,
  });

  const emailResult = await sendOtpEmail({
    to: email,
    otp,
    purpose: 'verify_email',
    language: params.language || 'ar',
  });

  await repo.logSecurityEvent({
    id: makeId('sec'),
    userId: user.id,
    eventType: 'RESEND_OTP_SENT',
    ipAddress: params.ipAddress,
    detail: `delivery=${emailResult.deliveryMode}`,
  });

  return { deliveryMode: emailResult.deliveryMode };
}

async function issueSessionForUser(params: {
  userId: string;
  email: string;
  emailVerified: boolean;
  createdAtMs: number;
  userAgent: string;
  ipAddress: string;
  deviceName?: string;
}): Promise<AuthSessionPayload> {
  const repo = getRepository();
  const cfg = getServerConfig();
  const sessionId = makeId('sess');
  const { deviceId, deviceName, platform, userAgent } = parseDeviceInfo(
    params.userAgent,
    params.deviceName,
  );
  const expiresAtMs = Date.now() + SESSION_TTL_MS;

  const accessToken = jwt.sign(
    {
      sub: params.userId,
      email: params.email,
      sid: sessionId,
      did: deviceId,
    },
    cfg.jwtSecret,
    { expiresIn: '7d' },
  );

  await repo.upsertDeviceAndCreateSession({
    sessionId,
    deviceId,
    userId: params.userId,
    deviceName,
    platform,
    userAgent,
    lastIp: params.ipAddress,
    tokenHash: hashSha256(accessToken),
    expiresAtMs,
  });

  const [profile, settings] = await Promise.all([
    repo.getProfile(params.userId),
    repo.getSettings(params.userId),
  ]);

  return {
    user: {
      id: params.userId,
      email: params.email,
      emailVerified: params.emailVerified,
      createdAtMs: params.createdAtMs,
    },
    profile: profile || {
      userId: params.userId,
      displayName: '',
      preferredName: '',
      bio: '',
      updatedAtMs: Date.now(),
    },
    settings: settings || {
      userId: params.userId,
      uiLanguage: 'ar',
      preferredLanguage: 'ar',
      theme: 'dark',
      aiModel: 'gemini-4-hydrogen',
      ollamaModel: 'llama3.2',
      voiceUri: '',
      voiceName: '',
      voiceSpeed: 1.0,
      voicePitch: 1.0,
      voiceVolume: 1.0,
      memoryEnabled: true,
      autoReadReplies: true,
      updatedAtMs: Date.now(),
    },
    accessToken,
    sessionId,
  };
}

export async function verifyEmailOtp(params: {
  email: string;
  otp: string;
  userAgent: string;
  ipAddress: string;
  deviceName?: string;
}): Promise<AuthSessionPayload> {
  const repo = getRepository();
  const email = params.email.trim().toLowerCase();
  const cleanOtp = params.otp.trim();

  const user = await repo.findUserByEmail(email);
  if (!user) {
    throw new AuthError(404, 'USER_NOT_FOUND', 'Account not found.');
  }

  const challenge = await repo.getLatestEmailVerification(email);
  if (!challenge || challenge.used) {
    throw new AuthError(400, 'OTP_NOT_FOUND', 'No active verification code found. Please request a new code.');
  }
  if (challenge.expiresAtMs < Date.now()) {
    await repo.markEmailVerificationUsed(challenge.id);
    throw new AuthError(400, 'OTP_EXPIRED', 'Verification code has expired. Please request a new code.');
  }
  if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
    await repo.markEmailVerificationUsed(challenge.id);
    throw new AuthError(429, 'OTP_LOCKED', 'Too many incorrect attempts. Please request a new code.');
  }

  const candidateHash = hashSha256(`${email}:${cleanOtp}`);
  if (candidateHash !== challenge.otpHash) {
    await repo.incrementEmailVerificationAttempts(challenge.id);
    throw new AuthError(400, 'OTP_INVALID', 'Invalid verification code.');
  }

  await repo.markEmailVerificationUsed(challenge.id);
  await repo.markEmailVerified(user.id);
  await repo.logSecurityEvent({
    id: makeId('sec'),
    userId: user.id,
    eventType: 'EMAIL_VERIFIED',
    ipAddress: params.ipAddress,
    detail: 'OTP verification succeeded',
  });

  return issueSessionForUser({
    userId: user.id,
    email: user.email,
    emailVerified: true,
    createdAtMs: user.createdAtMs,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    deviceName: params.deviceName,
  });
}

export async function loginWithPassword(params: {
  email: string;
  password: string;
  userAgent: string;
  ipAddress: string;
  deviceName?: string;
}): Promise<AuthSessionPayload> {
  const repo = getRepository();
  const email = params.email.trim().toLowerCase();
  const user = await repo.findUserByEmail(email);

  if (!user) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (user.lockedUntilMs && user.lockedUntilMs > Date.now()) {
    throw new AuthError(
      429,
      'ACCOUNT_LOCKED',
      'Too many failed login attempts. Please wait 5 minutes or reset your password.',
    );
  }

  const passwordMatches = await bcrypt.compare(params.password, user.passwordHash);
  if (!passwordMatches) {
    const nextFailures = user.failedLoginAttempts + 1;
    const lockedUntil = nextFailures >= MAX_LOGIN_FAILURES ? Date.now() + LOCK_DURATION_MS : null;
    await repo.updateLoginFailures(user.id, nextFailures, lockedUntil);
    await repo.logSecurityEvent({
      id: makeId('sec'),
      userId: user.id,
      eventType: 'LOGIN_FAILED',
      ipAddress: params.ipAddress,
      detail: `failures=${nextFailures}`,
    });
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (!user.emailVerified) {
    throw new AuthError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Please verify your email address with the 6-digit code before signing in.',
    );
  }

  await repo.updateLoginFailures(user.id, 0, null);
  await repo.logSecurityEvent({
    id: makeId('sec'),
    userId: user.id,
    eventType: 'LOGIN_SUCCESS',
    ipAddress: params.ipAddress,
    detail: 'Password login',
  });

  return issueSessionForUser({
    userId: user.id,
    email: user.email,
    emailVerified: user.emailVerified,
    createdAtMs: user.createdAtMs,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    deviceName: params.deviceName,
  });
}

export async function requestPasswordReset(params: {
  email: string;
  language?: AppLanguage;
  ipAddress: string;
}): Promise<{ deliveryMode: 'smtp' | 'dev-console' }> {
  const repo = getRepository();
  const email = params.email.trim().toLowerCase();
  const user = await repo.findUserByEmail(email);

  if (!user) {
    // Return uniform success without confirming email enumeration
    return { deliveryMode: getServerConfig().smtpConfigured ? 'smtp' : 'dev-console' };
  }

  const otp = generateSixDigitOtp();
  await repo.createPasswordReset({
    id: makeId('rst'),
    userId: user.id,
    email,
    otpHash: hashSha256(`${email}:${otp}`),
    expiresAtMs: Date.now() + OTP_TTL_MS,
  });

  const result = await sendOtpEmail({
    to: email,
    otp,
    purpose: 'password_reset',
    language: params.language || 'ar',
  });

  await repo.logSecurityEvent({
    id: makeId('sec'),
    userId: user.id,
    eventType: 'PASSWORD_RESET_REQUESTED',
    ipAddress: params.ipAddress,
    detail: `delivery=${result.deliveryMode}`,
  });

  return { deliveryMode: result.deliveryMode };
}

export async function completePasswordReset(params: {
  email: string;
  otp: string;
  newPassword: string;
  ipAddress: string;
}): Promise<void> {
  const repo = getRepository();
  const email = params.email.trim().toLowerCase();
  const pwCheck = validatePasswordStrength(params.newPassword);
  if (!pwCheck.valid) {
    throw new AuthError(400, 'WEAK_PASSWORD', pwCheck.reason || 'Weak password.');
  }

  const user = await repo.findUserByEmail(email);
  if (!user) {
    throw new AuthError(400, 'OTP_INVALID', 'Invalid or expired reset code.');
  }

  const challenge = await repo.getLatestPasswordReset(email);
  if (!challenge || challenge.used) {
    throw new AuthError(400, 'OTP_INVALID', 'Invalid or expired reset code.');
  }
  if (challenge.expiresAtMs < Date.now()) {
    await repo.markPasswordResetUsed(challenge.id);
    throw new AuthError(400, 'OTP_EXPIRED', 'Reset code has expired. Please request a new one.');
  }
  if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
    await repo.markPasswordResetUsed(challenge.id);
    throw new AuthError(429, 'OTP_LOCKED', 'Too many incorrect attempts.');
  }

  if (hashSha256(`${email}:${params.otp.trim()}`) !== challenge.otpHash) {
    await repo.incrementPasswordResetAttempts(challenge.id);
    throw new AuthError(400, 'OTP_INVALID', 'Invalid reset code.');
  }

  const newHash = await bcrypt.hash(params.newPassword, 10);
  await repo.markPasswordResetUsed(challenge.id);
  await repo.updatePasswordHash(user.id, newHash);
  await repo.markEmailVerified(user.id);
  await repo.revokeAllUserSessions(user.id);

  await repo.logSecurityEvent({
    id: makeId('sec'),
    userId: user.id,
    eventType: 'PASSWORD_RESET_COMPLETED',
    ipAddress: params.ipAddress,
    detail: 'All previous sessions revoked',
  });
}

export async function changeUserPassword(params: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  ipAddress: string;
}): Promise<void> {
  const repo = getRepository();
  const user = await repo.findUserById(params.userId);
  if (!user) throw new AuthError(404, 'USER_NOT_FOUND', 'Account not found.');

  const ok = await bcrypt.compare(params.currentPassword, user.passwordHash);
  if (!ok) {
    throw new AuthError(401, 'INVALID_PASSWORD', 'Current password is incorrect.');
  }

  const pwCheck = validatePasswordStrength(params.newPassword);
  if (!pwCheck.valid) {
    throw new AuthError(400, 'WEAK_PASSWORD', pwCheck.reason || 'Weak password.');
  }

  const newHash = await bcrypt.hash(params.newPassword, 10);
  await repo.updatePasswordHash(user.id, newHash);
  await repo.logSecurityEvent({
    id: makeId('sec'),
    userId: user.id,
    eventType: 'PASSWORD_CHANGED',
    ipAddress: params.ipAddress,
    detail: 'User changed password',
  });
}

export async function createDemoSession(params: {
  uiLanguage?: AppLanguage;
  userAgent: string;
  ipAddress: string;
  deviceName?: string;
}): Promise<AuthSessionPayload> {
  const repo = getRepository();
  const lang: AppLanguage = params.uiLanguage === 'en' ? 'en' : 'ar';
  const suffix = crypto.randomUUID().slice(0, 8);
  const email = `guest-${suffix}@demo.rafiq.local`;
  const userId = makeId('usr');
  const randomPassword = crypto.randomBytes(24).toString('hex') + 'A1';
  const passwordHash = await bcrypt.hash(randomPassword, 8);

  await repo.createUser({
    id: userId,
    email,
    passwordHash,
    preferredName: lang === 'ar' ? 'صديقي' : 'Friend',
    displayName: lang === 'ar' ? 'زائر رفيق' : 'Rafiq Guest',
    uiLanguage: lang,
  });
  await repo.markEmailVerified(userId);

  const created = await repo.findUserById(userId);
  await repo.logSecurityEvent({
    id: makeId('sec'),
    userId,
    eventType: 'DEMO_SESSION_CREATED',
    ipAddress: params.ipAddress,
    detail: `lang=${lang}`,
  });

  return issueSessionForUser({
    userId,
    email,
    emailVerified: true,
    createdAtMs: created?.createdAtMs ?? Date.now(),
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    deviceName: params.deviceName,
  });
}

