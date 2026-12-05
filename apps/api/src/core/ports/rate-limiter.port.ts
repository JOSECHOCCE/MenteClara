/** Token de inyección hexagonal para limitación de tasa distribuida por ventana deslizante. */
export const RATE_LIMITER_PORT = Symbol('RATE_LIMITER_PORT');

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Puerto hexagonal agnóstico para rate limiting distribuido (`mc:rl:{scope}:{subject}`). */
export interface RateLimiterPort {
  consume(
    scope: string,
    subject: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult>;
  getRemaining(
    scope: string,
    subject: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult>;
  reset(scope: string, subject: string): Promise<void>;
}
