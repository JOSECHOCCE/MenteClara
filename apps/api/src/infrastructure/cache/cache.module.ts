import { Global, Module } from '@nestjs/common';
import { CACHE_PORT } from '../../core/ports/cache.port';
import { REDIS_CACHE_OPTIONS, RedisCacheAdapter } from './redis-cache.adapter';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CACHE_OPTIONS,
      useFactory: () => ({
        redisUrl: process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379',
        keyPrefix: 'mc:cache:',
      }),
    },
    RedisCacheAdapter,
    {
      provide: CACHE_PORT,
      useExisting: RedisCacheAdapter,
    },
  ],
  exports: [CACHE_PORT, RedisCacheAdapter],
})
export class CacheModule {}
