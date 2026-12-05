import type { CookieOptions, Request, Response } from 'express';
import {
  PRE_CSRF_COOKIE_NAME,
  PRE_LOGIN_CSRF_TTL_SECONDS,
  SESSION_COOKIE_NAME,
} from '../domain/session-ttl.policy';

export function resolveClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0]?.trim() ?? '127.0.0.1';
  }
  return req.ip ?? '127.0.0.1';
}

export function buildClientContext(req: Request): { ipAddress: string; userAgent?: string } {
  return {
    ipAddress: resolveClientIp(req),
    userAgent:
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
  };
}

export function isSecureTransport(req: Request): boolean {
  if (process.env['NODE_ENV'] === 'production' || process.env['COOKIE_SECURE'] === 'true') {
    return true;
  }
  const forwardedProto = req.headers['x-forwarded-proto'];
  return req.secure || forwardedProto === 'https';
}

function baseCookieOptions(req: Request): CookieOptions {
  return {
    httpOnly: true,
    secure: isSecureTransport(req),
    sameSite: 'lax',
    path: '/',
  };
}

export function setSessionCookie(
  req: Request,
  res: Response,
  rawToken: string,
  ttlSeconds: number,
): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    ...baseCookieOptions(req),
    maxAge: ttlSeconds * 1000,
  });
}

export function clearSessionCookie(req: Request, res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, baseCookieOptions(req));
}

export function setPreLoginCsrfCookie(req: Request, res: Response, cookieId: string): void {
  res.cookie(PRE_CSRF_COOKIE_NAME, cookieId, {
    ...baseCookieOptions(req),
    maxAge: PRE_LOGIN_CSRF_TTL_SECONDS * 1000,
  });
}
