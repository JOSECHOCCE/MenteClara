# Bloque 0 — Respaldo v1, Limpieza y Cimientos v2 (MenteClara UNSCH)
Feature: Archivar v1 en `archive/v1-legacy`, limpiar el workspace para reconstruir desde cero con Arquitectura Hexagonal Cloud-Agnostic (NestJS + PostgreSQL/pgvector + Redis/BullMQ + Cloudflare R2/CDN/AI Gateway + PWA Next.js vía Figma MCP y 21st).
Branch: `feature/v2-b0-clean-slate`

## Specs

- S1: "borra todo vamos a construir desde cero" — Archivar el estado v1 en `origin/archive/v1-legacy` y dejar el workspace limpio conservando `.git`, `.engram`, `.agents`, `.gitignore`, `.gitattributes` y `.env` locales, junto al Backlog Maestro v2 en `docs/plan-v2-implementacion.md`.
- S2: "si osi hay que construir de nuevo desde cero para evitar errores bugs sovbre codigo, etc" / "también quiero mantener de posgre nestjs" / "migrara a aws o azure" — Inicializar monorepo `pnpm` limpio (`packages/contracts`, `packages/config`, `apps/api`, `apps/web`) con TypeScript estricto, ESLint, Prettier, boundaries y CI verde.
- S3: "el docente le gusta que haya temas de cache colas cnn, resplados servidores,etc" — Configurar `docker-compose.yml` local con `pgvector/pgvector:pg16`, `redis:7-alpine` y capturador SMTP (`mailpit`), con healthchecks reales verificados.
- S4: Esquema Prisma v2 limpio desde cero (3 roles: `STUDENT`, `PSYCHOLOGIST`, `ADMIN`; facultades/escuelas UNSCH; guía visual; evaluaciones 5 dimensiones; micro-herramientas; check-ins; pases QR + código corto) + migración inicial + seed verificado contra PostgreSQL real.

## Tasks

- [x] **MC-001**: Archivar v1 en `archive/v1-legacy` y limpiar workspace (linked `S1`, route `inline`, commit `46d1679`)
- [ ] **MC-002**: Inicializar monorepo limpio y pipeline CI (linked `S2`, route `inline`, commit `pending`)
- [ ] **MC-003**: Levantar `docker-compose.yml` local con PostgreSQL+pgvector, Redis y Mailpit (linked `S3`, route `inline`, commit `pending`)
- [ ] **MC-004**: Crear esquema Prisma v2, migración inicial y seed UNSCH en PostgreSQL real (linked `S4`, route `inline`, commit `pending`)

## Log

- **L1 (Original):** `"si me parece excelente adelnate, diseña un plan de implementación o baklog"` -> `"borra todo vamos a construir desde cero"` / `"cual me recomiendas tengo ambos"` (respecto a Docker Desktop vs PostgreSQL 18 nativo + Upstash Redis).
- **L2 (MC-001 Completado):** Respaldo intacto de `v1` creado y subido a `origin/archive/v1-legacy` (`1c19dfe`). Workspace limpiado desde rama `feature/v2-b0-clean-slate` (commit `46d1679`) conservando `.git`, `.engram`, `.agents`, `.gitignore`, `.gitattributes`, `.env` locales, `README.md` y `docs/plan-v2-implementacion.md`.
