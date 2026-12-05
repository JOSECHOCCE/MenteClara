# MC-004 — Esquema Prisma v2 (19 Tablas), `pgvector` HNSW y Semilla UNSCH

- **Feature / Bloque:** Bloque 0 (`odd/tasks/v2-b0-clean-slate.md`)
- **Topic Engram:** `odd/mc-004-prisma-schema-seed/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b0-clean-slate` (`84d9b3f`)
- **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (`pnpm --filter @campusmente/api run test:db`, `test:infra`, `pnpm test`) | **Líneas autoradas:** `+1641 / -16` excl. `pnpm-lock.yaml` (`420` líneas; incluye `531` líneas SQL de migración inicial)

## Specs

- **S1 (`MC-004`):** Implementar `apps/api/prisma/schema.prisma` limpio con las 19 tablas del modelo v2 (`docs/04`), migración SQL inicial (`vector(768)` + índice `HNSW` `idx_knowledge_chunks_embedding_hnsw` + 8 `CHECK` SQL + índice parcial en `context_passes`), semilla idempotente con 9 facultades y 28 escuelas reales UNSCH más 3 cuentas demo con `Argon2id`, verificada contra PostgreSQL 16 real.

## Tasks

- [x] **MC-004**: Crear esquema Prisma 19 tablas, migración SQL inicial con `pgvector`, seed UNSCH idempotente y validar `Dockerfile` Alpine
  - **Linked:** `S1`
  - **Dependencias:** `MC-003`
  - **Route:** `inline + verified` (`Risk: item 1, 2 & 5` — esquema y migración BD, hash `Argon2id` en cuentas demo, dependencias `@prisma/client` / `@node-rs/argon2` y `Dockerfile` Alpine)
  - **Superficies:** `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261203000000_init_v2_schema/migration.sql`, `apps/api/prisma/migrations/migration_lock.toml`, `apps/api/prisma/seed.ts`, `apps/api/test/db/schema-and-seed.db.spec.ts`, `apps/api/test/infra/compose.infra.spec.ts`, `apps/api/Dockerfile`, `apps/api/package.json`, `pnpm-workspace.yaml`
  - **TDD / Evidencia:** Aplicado ciclo `RED -> GREEN`: escrita primero `apps/api/test/db/schema-and-seed.db.spec.ts` y observada fase `RED` antes de crear `schema.prisma`/`seed.ts`; corregido `Dockerfile` Alpine (`openssl` + `.prisma/client` generado tras `pnpm --prod deploy --legacy` probado con `docker build` + `docker run` -> `AlpineContainerOK: function true true`); superados `prisma validate`, `typecheck`, `lint`, `format:check`, `build`, `pnpm test` (`6/6`), `test:infra` (`4/4`), `test:db` (`4/4`) y verificador independiente (`PASS`)
  - **Commits:** `84d9b3f`, `03832f3` (cierre Bloque 0)

## Log

- **L1 (2026-12-03 / 2026-12-04):** Autorizaciones `"siguiente tarea"` -> `"adelantee"` -> `"ya esta docker"`. Ejecutada fase `RED`, modeladas 19 tablas y migración inicial con `pgvector` HNSW y `Argon2id` (`algorithm: 2`).
- **L2 (2026-12-04):** Validado en vivo contenedor Docker Postgres (`127.0.0.1:5433`) e imagen Alpine; commit `84d9b3f` e integración rápida en `main` / `origin/main` (`03832f3`).
- **L3 (2026-12-04):** Creado documento ODD individual por tarea (`odd/tasks/mc-004-prisma-schema-seed.md`) con espejo completo en Engram.
