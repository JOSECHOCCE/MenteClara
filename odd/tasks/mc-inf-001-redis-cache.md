# MC-INF-001 — `CachePort` y `RedisCacheAdapter` (*Cache-Aside*, TTL, Métricas e Invalidación `SCAN`)

- **Feature / Bloque:** Bloque 1 (`odd/tasks/v2-b1-infrastructure.md`)
- **Topic Engram:** `odd/mc-inf-001-redis-cache/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b1-infrastructure` (`a78ccae`)
- **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (`pnpm --filter @campusmente/api run test:integration` + `pnpm test`) | **Líneas autoradas:** `+324 / -2` excl. `pnpm-lock.yaml` (`55` líneas)

## Specs

- **S1 (`MC-INF-001`):** `"ya haz todo"` — Implementar puerto hexagonal puro `CachePort` (`get`, `set`, `remember`, `del`, `delByPrefix`, `getStats`) y `RedisCacheAdapter` sobre `ioredis` (`^5.6.0`) con prefijo `mc:cache:`, serialización JSON preservando falsy (`false`, `0`, `""`), contadores atómicos `:cache-stats:hits`/`:cache-stats:misses`, validación estricta de TTL positivo, invalidación por lotes con `SCAN` + `UNLINK` (nunca `KEYS *`), `lazyConnect` + cierre limpio en `onModuleDestroy`, validado contra Redis 7 real.

## Tasks

- [x] **MC-INF-001**: Implementar `CachePort`, `RedisCacheAdapter`, `CacheModule` y pruebas reales contra Redis 7
  - **Linked:** `S1`
  - **Dependencias:** `MC-004`
  - **Route:** `inline + verified` (`Risk: item 5` — nueva dependencia `ioredis` `^5.6.0` en `apps/api/package.json`)
  - **Superficies:** `apps/api/package.json`, `apps/api/src/core/ports/cache.port.ts`, `apps/api/src/infrastructure/cache/redis-cache.adapter.ts`, `apps/api/src/infrastructure/cache/cache.module.ts`, `apps/api/src/app.module.ts`, `apps/api/test/integration/redis-cache.integration.spec.ts`
  - **TDD / Evidencia:** Aplicado ciclo `RED -> GREEN`: escrita primero `apps/api/test/integration/redis-cache.integration.spec.ts` y observada fase `RED` (`2.82 s`); implementados puerto puro (0 imports `ioredis`), adaptador y módulo global DI; superados `test:integration` (`6/6` en `4.66 s` contra Redis 7 en `127.0.0.1:6379`), `typecheck`, `lint`, `format:check`, `build`, `pnpm test` (`6/6`) y verificador independiente (`PASS`)
  - **Commits:** `a78ccae`, `0cf85c3` (registro ODD)

## Log

- **L1 (2026-12-04):** Iniciado Bloque 1 en `feature/v2-b1-infrastructure` bajo `"ya haz todo"` con TDD estricto sobre Redis 7 Docker.
- **L2 (2026-12-04):** Validados 6 escenarios reales (`hits`/`misses`, valores falsy, `remember`, TTL expirado, `SCAN`+`UNLINK`, inyección `CACHE_PORT` en `AppModule`), `PASS` de verificador independiente y commit `a78ccae`.
- **L3 (2026-12-04):** Creado documento ODD individual por tarea (`odd/tasks/mc-inf-001-redis-cache.md`) con espejo completo en Engram.
