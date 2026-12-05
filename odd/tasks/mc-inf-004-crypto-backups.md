# MC-INF-004 — `CryptoPort` (`AES-256-GCM`) y Motor de Respaldos Automatizados 3-2-1

- **Feature / Bloque:** Bloque 1 (`odd/tasks/v2-b1-infrastructure.md`)
- **Topic Engram:** `odd/mc-inf-004-crypto-backups/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b1-infrastructure` (`91b443b`) | **Estrategia de entrega:** `exception-ok` (autorizado `"ADELANTE AMBOS"`) | **Test runner:** `vitest` (`pnpm test` + `pnpm --filter @campusmente/api run test:integration` + `test:db` + `test:infra`)
- **Líneas autoradas:** `+1311 / -1` (`12` archivos)

## Specs

- **S1 (`MC-INF-004` / `RNF-SEC-01`):** Implementar puerto hexagonal puro `CryptoPort` (`apps/api/src/core/ports/crypto.port.ts`) y adaptador `Aes256GcmCryptoAdapter` con:
  - Cifrado autenticado `AES-256-GCM` (`96-bit IV` + `128-bit Auth Tag`) con versionado `v{N}:...` y rotación nativa (`CRYPTO_KEK_V1`, `CRYPTO_KEK_V2`, `CRYPTO_ACTIVE_KEY_VERSION`) conservando lectura histórica.
  - Cifrado autenticado de respaldos binarios usando keyring dedicado `BACKUP_ENCRYPTION_KEY_V{N}` y cabecera `MCBK` verificada con `SHA-256`.
  - Hashing de contraseñas `Argon2id` compatible con `seed.ts` y firmas `HMAC-SHA256` (`audit`, `short_code`, `ip`) con comparación `timingSafeEqual`.
- **S2 (`MC-INF-004` / `RF-OPS-01` / `RNF-REL-03`):** Implementar `PrismaService` / `DatabaseModule` + procesador `DatabaseBackupProcessor` (cola BullMQ `ops.backup`, cron `03:00` `America/Lima` y disparo manual):
  - Volcado lógico consistente en transacción `REPEATABLE READ READ ONLY` sobre PostgreSQL 16 (compatible Windows + Alpine sin binario externo `pg_dump`), compresión `gzip` nivel `6`, cifrado `AES-256-GCM`, checksum `SHA-256`, subida S3 a `private/backups/postgres/YYYY/MM/DD/...`, registro en `backup_records` y política de retención `> 30 días`.
  - Utilidad verificadora `verifyAndDecryptBackup` que descarga el artefacto desde S3, valida `SHA-256`, descifra `AES-256-GCM`, descomprime y comprueba integridad exacta contra `backup_records` y registros reales en Postgres.

## Tasks

- [x] **MC-INF-004**: Implementar `CryptoPort`, `Aes256GcmCryptoAdapter`, `PrismaService`, `DatabaseBackupProcessor` (`ops.backup`) y `verifyAndDecryptBackup` bajo TDD estricto
  - **Linked:** `S1`, `S2`
  - **Dependencias:** `MC-INF-002`, `MC-INF-003`
  - **Route:** `inline + verified` (`Risk: item 1, 2, 3, 4 & 5` — cifrado clínico/respaldos, acceso BD/retención 30d, campo opcional `repeat` en `QueuePort`, worker BullMQ y fronteras hexagonales)
  - **Superficies:** `apps/api/src/core/ports/crypto.port.ts`, `apps/api/src/core/ports/queue.port.ts`, `apps/api/src/infrastructure/queue/bullmq-queue.adapter.ts`, `apps/api/src/infrastructure/crypto/*`, `apps/api/src/infrastructure/database/*`, `apps/api/src/infrastructure/backup/*`, `apps/api/src/app.module.ts`, `apps/api/test/integration/backup-pipeline.integration.spec.ts`
  - **TDD / Evidencia:** Aplicado ciclo `RED -> GREEN`: escritas primero `aes256gcm-crypto.adapter.spec.ts` (`4` unitarias) y `backup-pipeline.integration.spec.ts` (`4` E2E reales Postgres 16 `:5433` + BullMQ Redis 7 `:6379` + HTTP S3), observando fase `RED` (`6.53 s`); implementados `CryptoPort` puro, `Aes256GcmCryptoAdapter` (`AES-256-GCM` 96-bit IV + 128-bit Tag + AAD, rotación `v1->v2`, header `MCBK` en `BACKUP_ENCRYPTION_KEY_V*`, `Argon2id` paritario con `seed.ts`, `HMAC-SHA256` timing-safe), `PrismaService` lazy CI-safe, y `DatabaseBackupProcessor` (`REPEATABLE READ READ ONLY` + `gzip` nivel 6 + `MCBK` + `SHA-256` + S3 + `backup_records` + retención 30 días + cron `0 3 * * *` `America/Lima` vía `upsertJobScheduler` + `verifyAndDecryptBackup`); corregido `@Inject(PrismaService)` por Vitest/esbuild y API `upsertJobScheduler` de BullMQ v6; superados `format:check`, `lint`, `typecheck`, `build`, `pnpm test` (`14` pruebas: `contracts` `3/3`, `web` `1/1`, `api` `10/10`), `test:infra` (`4/4`), `test:db` (`4/4`), `test:integration` (`19/19`) y verificador independiente (`PASS` en S1/S2)
  - **Commit:** `91b443b`

## Log

- **L1 (2026-12-04):** Usuario autorizó `"ADELANTE AMBOS"` (estrategia `exception-ok` sobre Bloque 1 + arranque de `MC-INF-004` con Docker activo). Creado documento ODD antes del primer archivo de prueba/código y sincronizado espejo en Engram.
- **L2 (2026-12-04):** Observada fase `RED` (`6.53 s`), implementados `CryptoPort`, `Aes256GcmCryptoAdapter`, `PrismaService`, `DatabaseBackupProcessor` y `upsertJobScheduler` para cron BullMQ v6; verificado ciclo real completo PostgreSQL 16 + Redis 7 + S3 HTTP + rechazo `SHA-256` alterado + retención 30 días. Verificador independiente `PASS` en `S1` y `S2`; commit `91b443b`.
