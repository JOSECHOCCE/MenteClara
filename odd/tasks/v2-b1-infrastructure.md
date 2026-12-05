# Bloque 1 — Infraestructura Distribuida Cloud-Agnostic (MenteClara UNSCH v2)
Feature: Construir los puertos y adaptadores hexagonales Cloud-Agnostic de caché Redis (`CachePort`), colas asíncronas BullMQ con backoff y DLQ (`QueuePort`), Object Storage S3/Cloudflare R2 + CDN (`StoragePort`) y cifrado `AES-256-GCM` + respaldos automatizados 3-2-1 (`CryptoPort` / `ops.backup`).
Branch: `feature/v2-b1-infrastructure` (delivery strategy: `ask-on-risk`)

## Specs

- S1 (`MC-INF-001`): Implementar `CachePort` (`get`, `set`, `remember`, `del`, `delByPrefix`, `getStats`) + `RedisCacheAdapter` sobre `ioredis` con prefijo `mc:cache:`, contadores atómicos `hits`/`misses`, expiración real TTL e invalidación por prefijo no bloqueante (`SCAN`), validado con test de integración contra Redis real.
- S2 (`MC-INF-002`): Implementar `QueuePort` + topología BullMQ (`assessment.analyze`, `rag.index`, `ops.backup`) con `PROCESS_ROLE=all|api|worker`, *exponential backoff*, deduplicación y *Dead-Letter Queues* (`*.dlq`), validado contra Redis real.
- S3 (`MC-INF-003`): Implementar `StoragePort` con protocolo estándar S3 (`@aws-sdk/client-s3`) para Cloudflare R2 / AWS S3 / MinIO + CDN y validador de firma mágica binaria de imágenes (`PNG`/`JPEG`/`WebP`), con prueba real de subida/lectura/rechazo.
- S4 (`MC-INF-004`): Implementar `CryptoPort` (`AES-256-GCM` con rotación de claves, `Argon2id`, `HMAC-SHA256`) y motor de respaldos programados cifrados 3-2-1 (`ops.backup`: dump consistente -> `gzip` -> `AES-256-GCM` -> `SHA-256` -> S3/R2 -> descarga, verificación y restauración).

## Tasks

- [x] **MC-INF-001**: Implementar `CachePort` y `RedisCacheAdapter` (*Cache-Aside*, TTL e invalidación por prefijo) (linked `S1`, route `inline + verified`, commit `a78ccae`)
- [x] **MC-INF-002**: Implementar `QueuePort` y topología `BullMQ` con *Workers*, *backoff* y `DLQ` (linked `S2`, route `inline + verified`, commit `04adc5e`)
- [ ] **MC-INF-003**: Implementar `StoragePort` con protocolo S3 (`@aws-sdk/client-s3`) + validador de imágenes (linked `S3`, route `inline`, commit `pending`)
- [ ] **MC-INF-004**: Implementar `CryptoPort` (`AES-256-GCM`) y motor de respaldos automatizados 3-2-1 (linked `S4`, route `inline`, commit `pending`)

## Log

- **L1 (Inicio Bloque 1):** `"ya haz todo"` — Bloque 0 integrado en `main` y `origin/main` (`03832f3`); `.env` y `apps/api/.env` alineados hacia los contenedores Docker `v2` (`127.0.0.1:5433` y `6379`). Creada rama `feature/v2-b1-infrastructure` e iniciado `MC-INF-001` bajo TDD estricto (`RED -> GREEN -> REFACTOR`).
- **L2 (MC-INF-001 Completado):** Aplicado ciclo TDD estricto: escrita primero la suite `test/integration/redis-cache.integration.spec.ts` y observada fase `RED` (`2.82 s`). Creados `src/core/ports/cache.port.ts` (puro sin `ioredis`), `src/infrastructure/cache/redis-cache.adapter.ts` (`mc:cache:`, contadores atómicos `:cache-stats:`, `SCAN` + `UNLINK` sin `KEYS *`, validación de TTL positivo, `remember` preservando valores falsy, `lazyConnect` + `onModuleDestroy` seguro) y `CacheModule` global en `AppModule`. Validado al 100% contra Redis 7 real (`test:integration` `6/6` en `4.66 s`, `typecheck`, `lint`, `format:check`, `build`, `pnpm test` `6/6`) y aprobado por verificador independiente (`PASS`). Commit `a78ccae`.
- **L3 (MC-INF-002 Completado):** Aplicado ciclo TDD estricto: escrita primero `apps/api/test/integration/bullmq-queue.integration.spec.ts` y observada fase `RED`. Instalado `bullmq` (`^6.7.12`, con `msgpackr-extract: false` en `pnpm-workspace.yaml`). Creados `src/core/ports/queue.port.ts` (puro sin `bullmq`/`ioredis`), `src/infrastructure/queue/bullmq-queue.adapter.ts` (`assessment.analyze`, `rag.index`, `ops.backup`, `PROCESS_ROLE=all|api|worker`, saneado `:` -> `-` en `jobId`, backoff exponencial y `*.dlq` idempotentes), `QueueModule` global y wiring en `AppModule`. Validado contra Redis 7 real (`test:integration` `11/11`, `pnpm test` `6/6`, `typecheck`, `lint`, `format:check`, `build`) y aprobado por verificador independiente (`PASS`). Commit `04adc5e`.
