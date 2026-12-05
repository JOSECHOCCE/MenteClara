import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import { CRYPTO_PORT, CryptoPort } from '../../../../core/ports/crypto.port';
import { RATE_LIMITER_PORT, RateLimiterPort } from '../../../../core/ports/rate-limiter.port';
import {
  RATE_LIMIT_METADATA_KEY,
  type RateLimitConfig,
  type RequestWithAuthSession,
} from '../auth.decorators';

@Injectable()
export class RedisRateLimitGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(RATE_LIMITER_PORT) private readonly rateLimiter: RateLimiterPort,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const config = this.reflector.getAllAndOverride<RateLimitConfig | undefined>(
      RATE_LIMIT_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!config) {
      return true;
    }

    const req = context.switchToHttp().getRequest<RequestWithAuthSession>();
    const rawIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ??
      req.ip ??
      '127.0.0.1';

    const subject = req.authSession?.userId
      ? `user:${req.authSession.userId}`
      : `ip:${this.crypto.hmacSha256(rawIp, 'ip')}`;

    const result = await this.rateLimiter.consume(
      config.scope,
      subject,
      config.limit,
      config.windowSeconds,
    );

    if (!result.allowed) {
      throw new DomainHttpException(
        429,
        'RATE_LIMIT_EXCEEDED',
        'Has superado el límite temporal de peticiones permitido.',
        result.retryAfterSeconds,
      );
    }

    return true;
  }
}
