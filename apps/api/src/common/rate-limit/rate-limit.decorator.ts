import { SetMetadata } from "@nestjs/common";
import { RateLimitBucket } from "@campusmente/contracts";

export const RATE_LIMIT_METADATA_KEY = "campusmente:rate_limit";

export interface RateLimitOptions {
  /**
   * Bucket o categoría del límite de tasa
   */
  bucket: RateLimitBucket;

  /**
   * Número máximo de peticiones permitidas en la ventana (opcional, sobrescribe la política por defecto)
   */
  maxRequests?: number;

  /**
   * Duración de la ventana en segundos (opcional, sobrescribe la política por defecto)
   */
  windowSeconds?: number;

  /**
   * Si es true, inspecciona el payload en busca de señales de crisis de salud mental antes de aplicar o rechazar por cuota.
   * Por defecto true en LLM_COPILOT y evaluaciones.
   */
  checkCrisisPriority?: boolean;
}

/**
 * Decorador para aplicar control de tasa configurable con prioridad ética (RNF-SEC-06, RNF-LLM-09, DOC-22)
 */
export function RateLimit(options: RateLimitOptions) {
  return SetMetadata(RATE_LIMIT_METADATA_KEY, {
    bucket: options.bucket,
    maxRequests: options.maxRequests,
    windowSeconds: options.windowSeconds,
    checkCrisisPriority:
      options.checkCrisisPriority !== undefined
        ? options.checkCrisisPriority
        : options.bucket === RateLimitBucket.LLM_COPILOT,
  });
}
