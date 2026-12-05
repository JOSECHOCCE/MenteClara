import { ScreeningSseEventSchema, type ScreeningSseEvent } from '@campusmente/contracts';
import { Inject, Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import Redis from 'ioredis';
import {
  ScreeningEventsPort,
  ScreeningEventUnsubscribe,
} from '../../modules/screening/application/ports/screening-events.port';

export const REDIS_SCREENING_EVENTS_OPTIONS = Symbol('REDIS_SCREENING_EVENTS_OPTIONS');

export interface RedisScreeningEventsOptions {
  redisUrl?: string;
  statePrefix?: string;
  pubSubPrefix?: string;
  stateTtlSeconds?: number;
}

const DEFAULT_STATE_PREFIX = 'mc:sse:state:';
const DEFAULT_PUBSUB_PREFIX = 'mc:pubsub:screening:';
const DEFAULT_STATE_TTL_SECONDS = 3600;

@Injectable()
export class RedisScreeningEventsAdapter implements ScreeningEventsPort, OnModuleDestroy {
  private readonly publisher: Redis;
  private readonly subscriber: Redis;
  private readonly statePrefix: string;
  private readonly pubSubPrefix: string;
  private readonly stateTtlSeconds: number;
  private readonly listeners = new Map<string, Set<(payload: ScreeningSseEvent) => void>>();

  constructor(
    @Optional() @Inject(REDIS_SCREENING_EVENTS_OPTIONS) options?: RedisScreeningEventsOptions,
  ) {
    const redisUrl = options?.redisUrl ?? process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';
    this.statePrefix = options?.statePrefix ?? DEFAULT_STATE_PREFIX;
    this.pubSubPrefix = options?.pubSubPrefix ?? DEFAULT_PUBSUB_PREFIX;
    this.stateTtlSeconds = options?.stateTtlSeconds ?? DEFAULT_STATE_TTL_SECONDS;

    this.publisher = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
    this.subscriber = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });

    this.publisher.on('error', () => undefined);
    this.subscriber.on('error', () => undefined);

    this.subscriber.on('message', (channel: string, rawMessage: string) => {
      const callbacks = this.listeners.get(channel);
      if (!callbacks || callbacks.size === 0) {
        return;
      }
      try {
        const parsed = ScreeningSseEventSchema.parse(JSON.parse(rawMessage));
        for (const callback of [...callbacks]) {
          callback(parsed);
        }
      } catch {
        // Descarta mensajes malformados sin afectar otros suscriptores activos.
      }
    });
  }

  async publishScreeningEvent(screeningId: string, payload: ScreeningSseEvent): Promise<void> {
    const serialized = JSON.stringify(payload);
    const stateKey = `${this.statePrefix}${screeningId}`;
    const channel = `${this.pubSubPrefix}${screeningId}`;

    await this.publisher.set(stateKey, serialized, 'EX', this.stateTtlSeconds);
    await this.publisher.publish(channel, serialized);
  }

  async getLastScreeningEvent(screeningId: string): Promise<ScreeningSseEvent | null> {
    const raw = await this.publisher.get(`${this.statePrefix}${screeningId}`);
    if (!raw) {
      return null;
    }
    try {
      return ScreeningSseEventSchema.parse(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async subscribeScreeningEvents(
    screeningId: string,
    onEvent: (payload: ScreeningSseEvent) => void,
  ): Promise<ScreeningEventUnsubscribe> {
    const channel = `${this.pubSubPrefix}${screeningId}`;
    let channelListeners = this.listeners.get(channel);
    const shouldSubscribe = !channelListeners || channelListeners.size === 0;

    if (!channelListeners) {
      channelListeners = new Set();
      this.listeners.set(channel, channelListeners);
    }
    channelListeners.add(onEvent);

    if (shouldSubscribe) {
      try {
        await this.subscriber.subscribe(channel);
      } catch (error) {
        channelListeners.delete(onEvent);
        if (channelListeners.size === 0) {
          this.listeners.delete(channel);
        }
        throw error;
      }
    }

    let unsubscribed = false;
    return async () => {
      if (unsubscribed) {
        return;
      }
      unsubscribed = true;
      const set = this.listeners.get(channel);
      if (!set) {
        return;
      }
      set.delete(onEvent);
      if (set.size === 0) {
        this.listeners.delete(channel);
        await this.subscriber.unsubscribe(channel).catch(() => undefined);
      }
    };
  }

  async onModuleDestroy(): Promise<void> {
    this.listeners.clear();
    await Promise.all([this.closeClient(this.subscriber), this.closeClient(this.publisher)]);
  }

  private async closeClient(client: Redis): Promise<void> {
    if (client.status === 'wait' || client.status === 'end') {
      client.disconnect();
      return;
    }
    await client.quit().catch(() => client.disconnect());
  }
}
