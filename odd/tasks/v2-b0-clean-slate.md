# Bloque 0 — Respaldo v1, Limpieza y Cimientos v2 (MenteClara UNSCH)
Feature: Archivar v1 en `archive/v1-legacy`, limpiar el workspace para reconstruir desde cero con Arquitectura Hexagonal Cloud-Agnostic (NestJS + PostgreSQL/pgvector + Redis/BullMQ + Cloudflare R2/CDN/AI Gateway + PWA Next.js vía Figma MCP y 21st).
Branch: `feature/v2-b0-clean-slate`

## Specs

- S1: "borra todo vamos a construir desde cero" — Archivar el estado v1 en `origin/archive/v1-legacy` y dejar el workspace limpio conservando `.git`, `.engram`, `.agents`, `.gitignore`, `.gitattributes` y `.env` locales, junto al Backlog Maestro v2 en `docs/plan-v2-implementacion.md`.
- S2: "si osi hay que construir de nuevo desde cero para evitar errores bugs sovbre codigo, etc" / "también quiero mantener de posgre nestjs" / "migrara a aws o azure" — Inicializar monorepo `pnpm` limpio (`packages/contracts`, `packages/config`, `apps/api`, `apps/web`) con TypeScript estricto, ESLint, Prettier, boundaries y CI verde.
- S3: "el docente le gusta que haya temas de cache colas cnn, resplados servidores,etc" — Configurar `docker-compose.yml` local con `pgvector/pgvector:pg16`, `redis:7-alpine` y capturador SMTP (`mailpit`), con healthchecks reales verificados.
- S4: Esquema Prisma v2 limpio desde cero (3 roles: `STUDENT`, `PSYCHOLOGIST`, `ADMIN`; facultades/escuelas UNSCH; guía visual; evaluaciones 5 dimensiones; micro-herramientas; check-ins; pases QR + código corto) + migración inicial + seed verificado contra PostgreSQL real.
- S5: "una consulta en docs esta bien docuemntado tarea por tarea para armar el sistema, ? los requisitos funcionales no funcionales , que es lo que va hacer nuestro sistema, cual es el proposito, arquitectura, base de dtaos etc, osea una documentación profesional a nivel de ingeniero" -> "si adelante" — Crear los 6 documentos maestros de ingeniería de software en `docs/` (`01-vision-y-alcance.md` a `06-backlog-ingenieria.md`) alineados 1:1 con la arquitectura y las 27 tareas de v2.

## Tasks

- [x] **MC-001**: Archivar v1 en `archive/v1-legacy` y limpiar workspace (linked `S1`, route `inline`, commit `46d1679`)
- [x] **MC-001B**: Redactar suite documental profesional de ingeniería (`docs/01` a `docs/06`) y enlazar índice (linked `S5`, route `inline`, commit `3cc07f7`)
- [x] **MC-002**: Inicializar monorepo limpio y pipeline CI (linked `S2`, route `inline + verified`, commit `de1ad98`)
- [ ] **MC-003**: Levantar `docker-compose.yml` local con PostgreSQL+pgvector, Redis y Mailpit (linked `S3`, route `inline`, commit `pending`)
- [ ] **MC-004**: Crear esquema Prisma v2, migración inicial y seed UNSCH en PostgreSQL real (linked `S4`, route `inline`, commit `pending`)

## Log

- **L1 (Original):** `"si me parece excelente adelnate, diseña un plan de implementación o baklog"` -> `"borra todo vamos a construir desde cero"` / `"cual me recomiendas tengo ambos"` (respecto a Docker Desktop vs PostgreSQL 18 nativo + Upstash Redis).
- **L2 (MC-001 Completado):** Respaldo intacto de `v1` creado y subido a `origin/archive/v1-legacy` (`1c19dfe`). Workspace limpiado desde rama `feature/v2-b0-clean-slate` (commit `46d1679`) conservando `.git`, `.engram`, `.agents`, `.gitignore`, `.gitattributes`, `.env` locales, `README.md` y `docs/plan-v2-implementacion.md`.
- **L3 (Solicitud de Documentación de Ingeniería):** `"una consulta en docs esta bien docuemntado tarea por tarea para armar el sistema, ? los requisitos funcionales no funcionales , que es lo que va hacer nuestro sistema, cual es el proposito, arquitectura, base de dtaos etc, osea una documentación profesional a nivel de ingeniero"` -> `"si adelante"`. Se incorpora `MC-001B` previo a `MC-002`.
- **L4 (MC-001B Completado):** Creados y enlazados los 6 documentos maestros de ingeniería en `docs/` (`01` a `06`, commit `3cc07f7`): visión/alcance UNSCH y reglas éticas `RN-01..08`, SRS con 28 RF + 18 RNF verificables, vistas C4 + `ADR-001..008`, ERD físico de 19 tablas en PostgreSQL 16 + `pgvector(768)` + Redis + BullMQ + R2, contratos REST/SSE + motor psicométrico de 5 dimensiones + `ModelRouter` sobre Cloudflare AI Gateway, y fichas técnicas tarea por tarea (`MC-001` a `MC-DEP-002`).
- **L5 (Limpieza `.agents/rules` y Push):** `"y MC-00?, elimina agents rules, pushea al repositorio, se esta trabajando con ele cosistema de gentle ai?"` — Eliminado el directorio `.agents/rules` (y sus referencias activas en `docs/03` y `docs/06`), quedando el repositorio bajo el ecosistema global de Gentle AI + configuración `.engram/` y `odd/`. Push autorizado de `feature/v2-b0-clean-slate` hacia `origin`.
- **L6 (MC-002 Completado):** `"si es tarea por tarea"` — Inicializado monorepo `pnpm` limpio (`@campusmente/config`, `@campusmente/contracts` isomórfico puro, `@campusmente/api` NestJS con `/health` y `Dockerfile` multi-etapa con `pnpm deploy --prod --legacy`, `@campusmente/web` Next.js 15 App Router y `.github/workflows/ci.yml`), retirando `apps/api/prisma` de `.gitignore`. Validado desde estado limpio (`pnpm clean` -> `pnpm typecheck` -> `pnpm lint` -> `pnpm format:check` -> `pnpm build` -> `pnpm test` 6/6 en verde) y verificado de forma independiente (`PASS` tras corregir orden de `typecheck` en CI, `Dockerfile` y fronteras ESLint). Commit `de1ad98`.
