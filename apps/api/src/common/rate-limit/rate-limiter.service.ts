import { Injectable } from "@nestjs/common";
import {
  RateLimitBucket,
  RateLimitPolicy,
  DEFAULT_RATE_LIMIT_POLICIES,
} from "@campusmente/contracts";

export interface RateLimitConsumptionResult {
  allowed: boolean;
  remaining: number;
  resetSeconds: number;
  total: number;
  bucket: RateLimitBucket;
}

@Injectable()
export class RateLimiterService {
  // Mapa en memoria con timestamps para ventana deslizante (sliding window)
  private readonly records = new Map<string, number[]>();

  /**
   * Consume un token de tasa para el bucket e identificador proporcionados
   */
  consume(
    bucket: RateLimitBucket,
    identifier: string,
    customPolicy?: Partial<RateLimitPolicy>,
  ): RateLimitConsumptionResult {
    const defaultPolicy =
      DEFAULT_RATE_LIMIT_POLICIES[bucket] ||
      DEFAULT_RATE_LIMIT_POLICIES[RateLimitBucket.GENERAL];

    const maxRequests = customPolicy?.maxRequests ?? defaultPolicy.maxRequests;
    const windowSeconds =
      customPolicy?.windowSeconds ?? defaultPolicy.windowSeconds;
    const windowMs = windowSeconds * 1000;

    const key = `${bucket}:${identifier}`;
    const now = Date.now();
    const threshold = now - windowMs;

    // Purgar timestamps anteriores a la ventana deslizante actual
    const timestamps = (this.records.get(key) || []).filter(
      (t) => t > threshold,
    );

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0] || now;
      const resetSeconds = Math.max(
        1,
        Math.ceil((oldest + windowMs - now) / 1000),
      );
      this.records.set(key, timestamps);
      return {
        allowed: false,
        remaining: 0,
        resetSeconds,
        total: maxRequests,
        bucket,
      };
    }

    timestamps.push(now);
    this.records.set(key, timestamps);

    const oldest = timestamps[0] ?? now;
    const resetSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000),
    );

    return {
      allowed: true,
      remaining: maxRequests - timestamps.length,
      resetSeconds,
      total: maxRequests,
      bucket,
    };
  }

  /**
   * Restablece el contador para un bucket e identificador específicos
   */
  reset(bucket: RateLimitBucket, identifier: string): void {
    const key = `${bucket}:${identifier}`;
    this.records.delete(key);
  }
}
