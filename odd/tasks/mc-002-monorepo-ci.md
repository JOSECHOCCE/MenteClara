# MC-002 — Monorepo `pnpm` Limpio, Fronteras Hexagonales y Pipeline CI

- **Feature / Bloque:** Bloque 0 (`odd/tasks/v2-b0-clean-slate.md`)
- **Topic Engram:** `odd/mc-002-monorepo-ci/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama y Commit:** `feature/v2-b0-clean-slate` (`de1ad98`)
- **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (`pnpm test`) | **Líneas autoradas:** `+896 / -3` excl. `pnpm-lock.yaml` (`4566` líneas)

## Specs

- **S1 (`MC-002`):** `"si osi hay que construir de nuevo desde cero"` / `"también quiero mantener de posgre nestjs"` / `"migrara a aws o azure"` — Inicializar monorepo `pnpm` limpio (`packages/config`, `packages/contracts` isomórfico puro con Zod, `apps/api` NestJS + `GET /health` + `Dockerfile` Alpine, `apps/web` Next.js 15 App Router), ESLint con fronteras hexagonales (`no-restricted-imports`), TypeScript estricto, Prettier y `.github/workflows/ci.yml`.

## Tasks

- [x] **MC-002**: Inicializar monorepo limpio, contratos isomórficos, boundaries ESLint, `GET /health`, `Dockerfile` y CI
  - **Linked:** `S1`
  - **Dependencias:** `MC-001`, `MC-001B`
  - **Route:** `inline + verified` (`Risk: item 2, 3 & 5` — cabeceras de seguridad `x-powered-by`, contratos `@campusmente/contracts`, build/CI/`Dockerfile`)
  - **Superficies:** `package.json`, `pnpm-workspace.yaml`, `eslint.config.mjs`, `.prettierrc.json`, `.github/workflows/ci.yml`, `packages/config/*`, `packages/contracts/*`, `apps/api/src/*`, `apps/api/Dockerfile`, `apps/api/test/health.api.spec.ts`, `apps/web/*`
  - **TDD / Evidencia:** Escritas pruebas reales (`packages/contracts/test/contracts.spec.ts` `3/3`, `apps/api/test/health.api.spec.ts` `2/2` HTTP Supertest contra `AppModule`, `apps/web/test/contracts-integration.spec.ts` `1/1`); verificador independiente en solo lectura corrigió orden de `typecheck` en CI, `Dockerfile` y fronteras ESLint y devolvió `PASS`
  - **Verificación ejecutada:** `pnpm clean` -> `pnpm typecheck` (`0` errores) -> `pnpm lint` (`0` errores) -> `pnpm format:check` (`PASS`) -> `pnpm build` (`PASS`) -> `pnpm test` (`6/6 PASS`)
  - **Commits:** `de1ad98`, `df00ec3` (registro ODD)

## Log

- **L1 (2026-12-02):** Usuario autorizó inicio de `MC-002` (`"si es tarea por tarea"`). Se armó la estructura del monorepo, `contracts` puro y esqueletos `api`/`web`.
- **L2 (2026-12-02):** Tras auditoría de verificador independiente, se corrigió el orden de `typecheck`, fronteras ESLint y multi-stage `Dockerfile`, logrando veredicto `PASS` y commit `de1ad98`.
- **L3 (2026-12-04):** Creado documento ODD individual por tarea (`odd/tasks/mc-002-monorepo-ci.md`) con espejo completo en Engram.
