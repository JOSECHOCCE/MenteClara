# MC-003 — Entorno Local Docker (`pgvector:pg16`, `redis:7-alpine`, `mailpit`)

- **Feature / Bloque:** Bloque 0 (`odd/tasks/v2-b0-clean-slate.md`)
- **Topic Engram:** `odd/mc-003-docker-compose-infra/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b0-clean-slate` (`26ffc11`)
- **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (`pnpm --filter @campusmente/api run test:infra` + `pnpm test`) | **Líneas autoradas:** `+241 / -2`

## Specs

- **S1 (`MC-003`):** `"el docente le gusta que haya temas de cache colas cnn, resplados servidores,etc"` — Configurar `docker-compose.yml` con `pgvector/pgvector:pg16` (`vector`, `pgcrypto`), `redis:7-alpine` (`--appendonly yes`) y `axllent/mailpit:latest` (`1025`/`8025` + `readyz`), aislando puerto host de PostgreSQL respecto a instalaciones nativas en `5432` y documentando `.env.example`.

## Tasks

- [x] **MC-003**: Configurar stack `docker-compose.yml` con healthchecks reales y suite de sonda TCP/SQL
  - **Linked:** `S1`
  - **Dependencias:** `MC-002`
  - **Route:** `inline + verified` (`Risk: item 1 & 5` — entorno de contenedores, volúmenes `menteclara_v2_*` y puertos de infraestructura)
  - **Superficies:** `docker-compose.yml`, `docker/postgres/init/01-extensions.sql`, `.env.example`, `apps/api/package.json`, `apps/api/test/infra/compose.infra.spec.ts`
  - **TDD / Evidencia:** Aplicado ciclo `RED -> GREEN`: escrita primero `apps/api/test/infra/compose.infra.spec.ts` observando `4 failed` antes de crear `docker-compose.yml`; tras levantar contenedores `healthy` (Postgres Docker mapeado a `127.0.0.1:5433` por colisión con Postgres nativo en PID `6444`), pasaron `4/4` en `test:infra`, `6/6` en `pnpm test`, `format:check`, `typecheck`, `lint` y verificador independiente (`PASS`)
  - **Commits:** `26ffc11`, `d85a686` (registro ODD)

## Log

- **L1 (2026-12-02):** Usuario levantó Docker Desktop (`"ya tengo a docker corriendo"`). Se observó fase `RED` antes de crear `docker-compose.yml`.
- **L2 (2026-12-02):** Levantados `menteclara_postgres` (`5433`), `menteclara_redis` (`6379`) y `menteclara_mailpit` (`1025`/`8025`) en estado `healthy`; verificación `PASS` y commit `26ffc11`.
- **L3 (2026-12-04):** Creado documento ODD individual por tarea (`odd/tasks/mc-003-docker-compose-infra.md`) con espejo completo en Engram.
