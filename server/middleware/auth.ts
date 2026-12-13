import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getServerConfig } from '../config/env.ts';
import { getRepository } from '../db/index.ts';

export interface AuthContext {
  userId: string;
  email: string;
  sessionId: string;
  deviceId: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthContext;
  usedCookieAuth?: boolean;
}

interface JwtClaims {
  sub: string;
  email: string;
  sid: string;
  did: string;
  iat?: number;
}

export const SESSION_COOKIE_NAME = 'rafiq_session';

export function parseCookieHeader(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function setSessionCookie(res: Response, token: string, req: Request): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
    isHttps ? 'Secure' : '',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    isHttps ? 'Partitioned' : '',
  ].filter(Boolean);
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res: Response, req: Request): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'Secure' : '',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    isHttps ? 'Partitioned' : '',
  ].filter(Boolean);
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export async function verifySessionToken(token: string): Promise<AuthContext | null> {
  try {
    const cfg = getServerConfig();
    const claims = jwt.verify(token, cfg.jwtSecret) as JwtClaims;
    if (!claims.sub || !claims.sid) return null;

    const repo = getRepository();
    const [session, user] = await Promise.all([
      repo.getSessionById(claims.sid),
      repo.findUserById(claims.sub),
    ]);

    if (!session || session.revoked || session.expiresAtMs < Date.now()) {
      return null;
    }
    if (!user || !user.emailVerified) {
      return null;
    }
    if (
      user.revokedBeforeMs &&
      typeof claims.iat === 'number' &&
      claims.iat * 1000 < user.revokedBeforeMs - 1000
    ) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email,
      sessionId: session.id,
      deviceId: claims.did || session.deviceId,
    };
  } catch {
    return null;
  }
}

function isMutatingMethod(method: string): boolean {
  return method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
}

function passesCsrfCheck(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'RafiqWeb') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let usedCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    token = parseCookieHeader(req.headers.cookie, SESSION_COOKIE_NAME);
    if (token) usedCookie = true;
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  if (usedCookie && isMutatingMethod(req.method) && !passesCsrfCheck(req)) {
    res.status(403).json({ error: 'CSRF protection check failed.' });
    return;
  }

  const ctx = await verifySessionToken(token);
  if (!ctx) {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return;
  }

  req.auth = ctx;
  req.usedCookieAuth = usedCookie;
  void getRepository().touchSession(ctx.sessionId).catch(() => {});
  next();
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    token = parseCookieHeader(req.headers.cookie, SESSION_COOKIE_NAME);
  }
  if (token) {
    const ctx = await verifySessionToken(token);
    if (ctx) req.auth = ctx;
  }
  next();
}
