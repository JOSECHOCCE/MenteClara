import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../../src/app.module';
import { CACHE_PORT, CachePort } from '../../src/core/ports/cache.port';
import { RedisCacheAdapter } from '../../src/infrastructure/cache/redis-cache.adapter';

const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';

describe('MC-INF-001 RedisCacheAdapter (CachePort integration against real Redis 7)', () => {
  const testNamespace = `mc:test:${randomUUID()}:cache:`;
  let cache: RedisCacheAdapter & CachePort;

  beforeAll(async () => {
    cache = new RedisCacheAdapter({
      redisUrl: REDIS_URL,
      keyPrefix: testNamespace,
    });
    await cache.ping();
  });

  afterEach(async () => {
    await cache.delByPrefix('');
    await cache.resetStats();
  });

  afterAll(async () => {
    await cache.delByPrefix('');
    await cache.resetStats();
    await cache.onModuleDestroy();
  });

  it('tracks real cache misses, hits, activeKeys and hitRatePct in Redis', async () => {
    const missed = await cache.get<{ count: number }>('guide:steps');
    expect(missed).toBeNull();

    await cache.set('guide:steps', { count: 4 }, 30);
    const hit = await cache.get<{ count: number }>('guide:steps');
    expect(hit).toEqual({ count: 4 });

    const stats = await cache.getStats();
    expect(stats.misses).toBe(1);
    expect(stats.hits).toBe(1);
    expect(stats.hitRatePct).toBe(50);
    expect(stats.activeKeys).toBe(1);
  });

  it('caches falsy JSON values (false, 0, empty string) without treating them as misses', async () => {
    await cache.set('flag:open', false, 20);
    await cache.set('count:zero', 0, 20);
    await cache.set('banner:empty', '', 20);

    const loader = vi.fn(async () => true);

    expect(await cache.get<boolean>('flag:open')).toBe(false);
    expect(await cache.remember('flag:open', 20, loader)).toBe(false);
    expect(await cache.get<number>('count:zero')).toBe(0);
    expect(await cache.get<string>('banner:empty')).toBe('');
    expect(loader).not.toHaveBeenCalled();
  });

  it('implements Cache-Aside remember() invoking loader only once on cold miss', async () => {
    const loader = vi.fn(async () => ({ items: ['FIMGC', 'FCS'], total: 2 }));

    const first = await cache.remember('heatmap:30d', 30, loader);
    const second = await cache.remember('heatmap:30d', 30, loader);

    expect(first).toEqual({ items: ['FIMGC', 'FCS'], total: 2 });
    expect(second).toEqual(first);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('enforces positive TTL and expires keys automatically in Redis', async () => {
    await expect(cache.set('invalid:zero', 'v', 0)).rejects.toThrow();
    await expect(cache.set('invalid:neg', 'v', -10)).rejects.toThrow();

    await cache.set('ephemeral:key', { ok: true }, 1);
    expect(await cache.get<{ ok: boolean }>('ephemeral:key')).toEqual({ ok: true });

    await new Promise((resolve) => setTimeout(resolve, 1250));
    expect(await cache.get<{ ok: boolean }>('ephemeral:key')).toBeNull();
  });

  it('supports single-key del() and non-blocking SCAN delByPrefix() isolation', async () => {
    await cache.set('guide:steps', [1, 2, 3], 60);
    await cache.set('guide:status', { isOpen: true }, 60);
    await cache.set('heatmap:7d', { cells: 9 }, 60);
    await cache.set('other:keep', 'safe', 60);

    await cache.del('heatmap:7d');
    expect(await cache.get('heatmap:7d')).toBeNull();

    const deletedCount = await cache.delByPrefix('guide:');
    expect(deletedCount).toBe(2);
    expect(await cache.get('guide:steps')).toBeNull();
    expect(await cache.get('guide:status')).toBeNull();
    expect(await cache.get<string>('other:keep')).toBe('safe');
  });

  it('wires CACHE_PORT through NestJS AppModule global dependency injection', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();

    const injectedCache = moduleRef.get<CachePort>(CACHE_PORT);
    const diKey = `test-di-${randomUUID()}`;

    try {
      await injectedCache.set(diKey, { wired: true }, 15);
      await expect(injectedCache.get<{ wired: boolean }>(diKey)).resolves.toEqual({ wired: true });
    } finally {
      await injectedCache.del(diKey);
      await moduleRef.close();
    }
  });
});
