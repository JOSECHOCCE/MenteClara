import { randomUUID } from 'node:crypto';
import { Inject, Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import Redis from 'ioredis';
import { RateLimitResult, RateLimiterPort } from '../../core/ports/rate-limiter.port';
import { REDIS_SECURITY_OPTIONS, RedisSecurityOptions } from './redis-session-store.adapter';

const DEFAULT_PREFIX = 'mc:';
const CONSUME_SLIDING_LUA = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, tonumber(ARGV[1]))
local count = redis.call('ZCARD', KEYS[1])
local limit = tonumber(ARGV[2])
if count >= limit then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return {0, 0, tostring(oldest[2] or ARGV[3])}
end
redis.call('ZADD', KEYS[1], tonumber(ARGV[3]), ARGV[4])
redis.call('EXPIRE', KEYS[1], tonumber(ARGV[5]))
return {1, limit - (count + 1), '0'}
`;

/** Limitador de tasa por ventana deslizante atómica sobre `Redis ZSET` (`mc:rl:{scope}:{subject}`). */
@Injectable()
export class RedisRateLimiterAdapter implements RateLimiterPort, OnModuleDestroy {
  private readonly client: Redis;
  private readonly keyPrefix: string;

  constructor(@Optional() @Inject(REDIS_SECURITY_OPTIONS) options?: RedisSecurityOptions) {
    const redisUrl = options?.redisUrl ?? process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';
    this.keyPrefix = options?.keyPrefix ?? DEFAULT_PREFIX;
    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
    });
    this.client.on('error', () => undefined);
  }

  async consume(
    scope: string,
    subject: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    const key = this.buildKey(scope, subject);
    const nowMs = Date.now();
    const windowMs = windowSeconds * 1000;
    const minScore = nowMs - windowMs;
    const member = `${nowMs}:${randomUUID().slice(0, 8)}`;

    const rawResult = (await this.client.eval(
      CONSUME_SLIDING_LUA,
      1,
      key,
      String(minScore),
      String(limit),
      String(nowMs),
      member,
      String(windowSeconds),
    )) as [number, number, string];

    const allowed = Number(rawResult[0]) === 1;
    const remaining = Math.max(0, Number(rawResult[1] ?? 0));
    if (allowed) {
      return {
        allowed: true,
        remaining,
        retryAfterSeconds: 0,
      };
    }

    const oldestTs = Number(rawResult[2] ?? nowMs);
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestTs + windowMs - nowMs) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  async getRemaining(
    scope: string,
    subject: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    const key = this.buildKey(scope, subject);
    const nowMs = Date.now();
    const windowMs = windowSeconds * 1000;
    const minScore = nowMs - windowMs;

    const pipeline = this.client.pipeline();
    pipeline.zremrangebyscore(key, 0, minScore);
    pipeline.zcard(key);
    pipeline.zrange(key, 0, 0, 'WITHSCORES');
    const result = await pipeline.exec();

    const count = Number(result?.[1]?.[1] ?? 0);
    const allowed = count < limit;
    if (allowed) {
      return {
        allowed: true,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: 0,
      };
    }

    const oldestRaw = result?.[2]?.[1] as string[] | undefined;
    const oldestTs = oldestRaw && oldestRaw.length >= 2 ? Number(oldestRaw[1]) : nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestTs + windowMs - nowMs) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  async reset(scope: string, subject: string): Promise<void> {
    await this.client.unlink(this.buildKey(scope, subject));
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === 'wait' || this.client.status === 'end') {
      this.client.disconnect();
      return;
    }
    await this.client.quit().catch(() => this.client.disconnect());
  }

  private buildKey(scope: string, subject: string): string {
    return `${this.keyPrefix}rl:${scope}:${subject}`;
  }
}
