import { randomUUID, timingSafeEqual } from 'node:crypto';
import type { Role, UserStatus } from '@campusmente/contracts';
import { Inject, Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import Redis from 'ioredis';
import { ActiveSessionRecord, SessionStorePort } from '../../core/ports/session-store.port';

export const REDIS_SECURITY_OPTIONS = Symbol('REDIS_SECURITY_OPTIONS');

export interface RedisSecurityOptions {
  redisUrl?: string;
  keyPrefix?: string;
}

const DEFAULT_PREFIX = 'mc:';
const HEX_SHA256_PATTERN = /^[0-9a-fA-F]{64}$/;

/** Adaptador Redis para sesiones opacas `mc:sess:{id}` e índice `mc:user_sess:{userId}`. */
@Injectable()
export class RedisSessionStoreAdapter implements SessionStorePort, OnModuleDestroy {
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

  async createSession(record: ActiveSessionRecord, ttlSeconds: number): Promise<void> {
    const sessKey = this.sessionKey(record.sessionId);
    const userSetKey = this.userSessionsKey(record.userId);

    const pipeline = this.client.pipeline();
    pipeline.hset(sessKey, {
      userId: record.userId,
      role: record.role,
      schoolId: record.schoolId ?? '',
      status: record.status,
      csrfHash: record.csrfHash,
      expiresAt: record.expiresAt,
    });
    pipeline.expire(sessKey, ttlSeconds);
    pipeline.sadd(userSetKey, record.sessionId);
    pipeline.expire(userSetKey, ttlSeconds);
    await pipeline.exec();
  }

  async getSession(sessionId: string): Promise<ActiveSessionRecord | null> {
    const data = await this.client.hgetall(this.sessionKey(sessionId));
    if (!data['userId'] || !data['role'] || !data['csrfHash'] || !data['expiresAt']) {
      return null;
    }

    return {
      sessionId,
      userId: data['userId'],
      role: data['role'] as Role,
      schoolId: data['schoolId'] && data['schoolId'].length > 0 ? data['schoolId'] : null,
      status: (data['status'] as UserStatus) ?? 'ACTIVE',
      csrfHash: data['csrfHash'],
      expiresAt: data['expiresAt'],
    };
  }

  async touchSession(
    sessionId: string,
    userId: string,
    ttlSeconds: number,
    newExpiresAtIso: string,
  ): Promise<void> {
    const sessKey = this.sessionKey(sessionId);
    const userSetKey = this.userSessionsKey(userId);
    const currentSetTtl = await this.client.ttl(userSetKey);
    const targetSetTtl = Math.max(ttlSeconds, currentSetTtl > 0 ? currentSetTtl : 0);

    const pipeline = this.client.pipeline();
    pipeline.hset(sessKey, 'expiresAt', newExpiresAtIso);
    pipeline.expire(sessKey, ttlSeconds);
    pipeline.sadd(userSetKey, sessionId);
    pipeline.expire(userSetKey, targetSetTtl);
    await pipeline.exec();
  }

  async updateSessionCsrf(sessionId: string, newCsrfHash: string): Promise<void> {
    await this.client.hset(this.sessionKey(sessionId), 'csrfHash', newCsrfHash);
  }

  async deleteSession(sessionId: string, userId: string): Promise<void> {
    const pipeline = this.client.pipeline();
    pipeline.unlink(this.sessionKey(sessionId));
    pipeline.srem(this.userSessionsKey(userId), sessionId);
    await pipeline.exec();
  }

  async deleteAllUserSessions(userId: string): Promise<number> {
    const userSetKey = this.userSessionsKey(userId);
    const sessionIds = await this.client.smembers(userSetKey);
    const keysToUnlink = [userSetKey, ...sessionIds.map((sessionId) => this.sessionKey(sessionId))];
    if (keysToUnlink.length > 0) {
      await this.client.unlink(...keysToUnlink);
    }
    return sessionIds.length;
  }

  async storePreLoginCsrf(
    tokenIdHash: string,
    csrfSecretHash: string,
    ttlSeconds: number,
  ): Promise<void> {
    await this.client.set(this.preCsrfKey(tokenIdHash), csrfSecretHash, 'EX', ttlSeconds);
  }

  async verifyPreLoginCsrf(tokenIdHash: string, csrfSecretHash: string): Promise<boolean> {
    if (!HEX_SHA256_PATTERN.test(tokenIdHash) || !HEX_SHA256_PATTERN.test(csrfSecretHash)) {
      return false;
    }
    const stored = await this.client.get(this.preCsrfKey(tokenIdHash));
    if (!stored || !HEX_SHA256_PATTERN.test(stored)) {
      return false;
    }
    return timingSafeEqual(
      Buffer.from(stored.toLowerCase(), 'hex'),
      Buffer.from(csrfSecretHash.toLowerCase(), 'hex'),
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === 'wait' || this.client.status === 'end') {
      this.client.disconnect();
      return;
    }
    await this.client.quit().catch(() => this.client.disconnect());
  }

  private sessionKey(sessionId: string): string {
    return `${this.keyPrefix}sess:${sessionId}`;
  }

  private userSessionsKey(userId: string): string {
    return `${this.keyPrefix}user_sess:${userId}`;
  }

  private preCsrfKey(tokenIdHash: string): string {
    return `${this.keyPrefix}csrf:${tokenIdHash}`;
  }

  static generateMemberId(): string {
    return randomUUID();
  }
}
