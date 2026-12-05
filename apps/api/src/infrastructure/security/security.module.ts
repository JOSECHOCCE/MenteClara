import { Global, Module } from '@nestjs/common';
import { RATE_LIMITER_PORT } from '../../core/ports/rate-limiter.port';
import { SESSION_STORE_PORT } from '../../core/ports/session-store.port';
import { RedisRateLimiterAdapter } from './redis-rate-limiter.adapter';
import { REDIS_SECURITY_OPTIONS, RedisSessionStoreAdapter } from './redis-session-store.adapter';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_SECURITY_OPTIONS,
      useFactory: () => ({
        redisUrl: process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379',
        keyPrefix: 'mc:',
      }),
    },
    RedisSessionStoreAdapter,
    RedisRateLimiterAdapter,
    {
      provide: SESSION_STORE_PORT,
      useExisting: RedisSessionStoreAdapter,
    },
    {
      provide: RATE_LIMITER_PORT,
      useExisting: RedisRateLimiterAdapter,
    },
  ],
  exports: [
    SESSION_STORE_PORT,
    RATE_LIMITER_PORT,
    RedisSessionStoreAdapter,
    RedisRateLimiterAdapter,
  ],
})
export class SecurityModule {}
