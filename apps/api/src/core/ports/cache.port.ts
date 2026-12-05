/** Token de inyección hexagonal para el puerto de caché distribuida. */
export const CACHE_PORT = Symbol('CACHE_PORT');

/** Métricas acumuladas de eficiencia de caché para observabilidad administrativa. */
export interface CacheStats {
  hits: number;
  misses: number;
  hitRatePct: number;
  activeKeys: number;
}

/**
 * Puerto hexagonal agnóstico de proveedor para caché distribuida en memoria.
 * Permite intercambiar Redis (Upstash / Docker), ElastiCache o Azure Cache vía adaptador.
 */
export interface CachePort {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  remember<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<number>;
  getStats(): Promise<CacheStats>;
}
