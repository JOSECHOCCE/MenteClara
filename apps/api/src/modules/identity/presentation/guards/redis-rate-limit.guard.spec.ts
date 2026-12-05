import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import type { CryptoPort } from '../../../../core/ports/crypto.port';
import type { RateLimiterPort } from '../../../../core/ports/rate-limiter.port';
import { RedisRateLimitGuard } from './redis-rate-limit.guard';

function createHttpContext(
  headers: Record<string, string> = {},
  userId?: string,
): ExecutionContext {
  const req = {
    headers,
    ip: '127.0.0.1',
    authSession: userId ? { userId } : undefined,
  };
  return {
    getHandler: () => () => undefined,
    getClass: () => class DummyController {},
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('MC-IDN-001 RedisRateLimitGuard', () => {
  it('blocks excessive requests with 429 RATE_LIMIT_EXCEEDED and retryAfterSeconds', async () => {
    const reflector = {
      getAllAndOverride: () => ({ scope: 'pass_lookup', limit: 2, windowSeconds: 60 }),
    } as unknown as Reflector;

    let count = 0;
    const rateLimiter = {
      consume: async (_scope: string, _subject: string, limit: number) => {
        count += 1;
        return count <= limit
          ? { allowed: true, remaining: limit - count, retryAfterSeconds: 0 }
          : { allowed: false, remaining: 0, retryAfterSeconds: 42 };
      },
      getRemaining: async () => ({ allowed: true, remaining: 1, retryAfterSeconds: 0 }),
      reset: async () => undefined,
    } as RateLimiterPort;

    const crypto = {
      hmacSha256: (val: string) => `hmac-${val}`,
    } as unknown as CryptoPort;

    const guard = new RedisRateLimitGuard(reflector, rateLimiter, crypto);
    const ctx = createHttpContext({ 'x-forwarded-for': '190.1.2.3' });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);

    let caughtError: unknown;
    try {
      await guard.canActivate(ctx);
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(DomainHttpException);
    const domainErr = caughtError as DomainHttpException;
    expect(domainErr.getStatus()).toBe(429);
    expect(domainErr.errorCode).toBe('RATE_LIMIT_EXCEEDED');
    expect(domainErr.retryAfterSeconds).toBe(42);
  });
});
