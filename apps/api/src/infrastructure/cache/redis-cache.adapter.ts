import { Inject, Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import Redis from 'ioredis';
import { CachePort, CacheStats } from '../../core/ports/cache.port';

export const REDIS_CACHE_OPTIONS = Symbol('REDIS_CACHE_OPTIONS');

export interface RedisCacheOptions {
  redisUrl?: string;
  keyPrefix?: string;
}

const DEFAULT_KEY_PREFIX = 'mc:cache:';
const SCAN_BATCH_SIZE = 100;
const DELETE_BATCH_SIZE = 200;

@Injectable()
export class RedisCacheAdapter implements CachePort, OnModuleDestroy {
  private readonly client: Redis;
  private readonly keyPrefix: string;
  private readonly hitsKey: string;
  private readonly missesKey: string;

  constructor(@Optional() @Inject(REDIS_CACHE_OPTIONS) options?: RedisCacheOptions) {
    const redisUrl = options?.redisUrl ?? process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';
    this.keyPrefix = options?.keyPrefix ?? DEFAULT_KEY_PREFIX;
    const statsPrefix = this.keyPrefix.endsWith(':cache:')
      ? this.keyPrefix.replace(/:cache:$/, ':cache-stats:')
      : `${this.keyPrefix}stats:`;

    this.hitsKey = `${statsPrefix}hits`;
    this.missesKey = `${statsPrefix}misses`;

    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
    });
    // Evita cierres abruptos del proceso si un entorno sin Redis inicializa solo el grafo DI
    this.client.on('error', () => undefined);
  }

  async ping(): Promise<string> {
    return this.client.ping();
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(this.buildKey(key));
    if (raw === null) {
      await this.client.incr(this.missesKey);
      return null;
    }

    await this.client.incr(this.hitsKey);
    return JSON.parse(raw) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
      throw new RangeError('El TTL de caché debe ser un número finito mayor que cero.');
    }
    if (value === undefined) {
      throw new TypeError('No se puede almacenar un valor undefined en caché.');
    }

    const ttlInt = Math.max(1, Math.floor(ttlSeconds));
    const serialized = JSON.stringify(value);
    await this.client.set(this.buildKey(key), serialized, 'EX', ttlInt);
  }

  async remember<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const freshValue = await loader();
    if (freshValue !== undefined && freshValue !== null) {
      await this.set(key, freshValue, ttlSeconds);
    }
    return freshValue;
  }

  async del(key: string): Promise<void> {
    await this.client.unlink(this.buildKey(key));
  }

  async delByPrefix(prefix: string): Promise<number> {
    const keys = await this.scanKeys(`${this.buildKey(prefix)}*`);
    if (keys.length === 0) {
      return 0;
    }

    let deleted = 0;
    for (let i = 0; i < keys.length; i += DELETE_BATCH_SIZE) {
      const chunk = keys.slice(i, i + DELETE_BATCH_SIZE);
      deleted += await this.client.unlink(...chunk);
    }
    return deleted;
  }

  async getStats(): Promise<CacheStats> {
    const [rawHits, rawMisses, activeKeys] = await Promise.all([
      this.client.get(this.hitsKey),
      this.client.get(this.missesKey),
      this.countKeys(`${this.keyPrefix}*`),
    ]);

    const hits = Number(rawHits ?? 0);
    const misses = Number(rawMisses ?? 0);
    const total = hits + misses;
    const hitRatePct = total === 0 ? 0 : Math.round((hits / total) * 10000) / 100;

    return { hits, misses, hitRatePct, activeKeys };
  }

  async resetStats(): Promise<void> {
    await this.client.unlink(this.hitsKey, this.missesKey);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === 'wait' || this.client.status === 'end') {
      this.client.disconnect();
      return;
    }
    await this.client.quit().catch(() => this.client.disconnect());
  }

  private buildKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  private async scanKeys(pattern: string): Promise<string[]> {
    const matches: string[] = [];
    let cursor = '0';

    do {
      const [nextCursor, batch] = await this.client.scan(
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        SCAN_BATCH_SIZE,
      );
      cursor = nextCursor;
      if (batch.length > 0) {
        matches.push(...batch);
      }
    } while (cursor !== '0');

    return matches;
  }

  private async countKeys(pattern: string): Promise<number> {
    const keys = await this.scanKeys(pattern);
    return keys.length;
  }
}
