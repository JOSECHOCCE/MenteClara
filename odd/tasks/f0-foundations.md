# Feature: F0 — Fundaciones y Entorno de CampusMente

- **Documento:** `odd/tasks/f0-foundations.md`
- **Topic Engram:** `odd/f0-foundations/tasks`
- **Bloque:** F0 (CM-FND-001 a CM-FND-012)
- **Modo TDD:** OFF para configuración de infraestructura; verificaciones funcionales automáticas por tarea
- **Estado global:** COMPLETADO

---

## 1. Contexto y Objetivo

CampusMente es una plataforma web para detección temprana y orientación psicológica universitaria (UNSCH), orientada a complementar y preparar la atención presencial sin diagnosticar, sin agendar citas y sin sustituir la evaluación clínica.

El objetivo del bloque F0 es establecer las fundaciones del sistema de forma reproducible y verificable:

- Repositorio Git limpio e inicializado en la raíz del proyecto.
- Arquitectura monorepo con `pnpm` workspaces (`apps/web`, `apps/api`, `packages/contracts`, `packages/ui`, `packages/config`).
- TypeScript estricto, ESLint, Prettier y aislamiento de capas arquitectónicas (dominio aislado de infraestructura/Nest/Prisma).
- Configuración de base de datos PostgreSQL con soporte pgvector en Docker Compose.
- Esquema de base de datos inicial y migraciones con Prisma, siguiendo convenciones de UUID, timestamps UTC e integridad referencial.
- Separación de configuración pública vs secreta con validación estricta al inicio y exclusión de secretos.
- Infraestructura de pruebas unitarias, de integración con base de datos de prueba y tests de salud/readiness.
- Configuración de pruebas E2E con Playwright.
- Endpoints de salud (`/health/live`, `/health/ready`) separando liveness de disponibilidad de base de datos.
- Pipeline de CI en GitHub Actions que ejecute lint, build, tests y análisis de secretos.
- Base de diseño visual accesible (`DESIGN.md`, tokens, componentes base accesibles con roles y etiquetas semánticas).
- Infraestructura de seeds sintéticos protegida contra ejecuciones accidentales fuera del entorno demo.

---

## 2. Restricciones y Contratos

1. **Sin datos clínicos reales ni credenciales en código:** Todo dato es estrictamente sintético (ficticio) y adecuadamente rotulado.
2. **Respeto a las instrucciones y entorno nativo:** No sobrescribir `AGENTS.md` ni modificar configuraciones nativas del harness Gentle.
3. **Validación real por evidencia:** Ninguna tarea se marca VERIFICADO sin ejecución real de comandos y registro de salida.
4. **Respeto al alcance F0:** No adelantar tablas o seeds de módulos posteriores (como usuarios, instrumentos, fichas) sin sus correspondientes contratos y migraciones.

---

## 3. Plan de Tareas y Estado

- [x] **CM-FND-001**: Reconocer repositorio y registrar entorno Gentle Shell
  - _Dependencias_: Ninguna
  - _Evidencia_: `docs/evidencias/entorno-inicial.md`
  - _Resultado_: Git root local diagnosticado, Node v24.13.0, pnpm 12.8.1, gentle-ai 3.7.0, engram 2.2.1 comprobados. Integridad documental validada.

- [x] **CM-FND-002**: Crear monorepo y fijar dependencias compatibles
  - _Dependencias_: CM-FND-001
  - _Superficies_: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `apps/`, `packages/`
  - _Evidencia_: `docs/evidencias/fnd-002-monorepo.md`
  - _Resultado_: Monorepo pnpm funcional con apps/api, apps/web, packages/config, packages/contracts, packages/ui. Typecheck 0 errores, script inexistente falla con error claro.

- [x] **CM-FND-003**: Configurar compilación estricta y análisis estático
  - _Dependencias_: CM-FND-002
  - _Superficies_: `tsconfig.base.json`, `eslint.config.mjs`, `scripts/check-boundaries.mjs`, `.prettierignore`, `package.json`
  - _Evidencia_: `docs/evidencias/fnd-003-static-analysis.md`
  - _Resultado_: TypeScript estricto, ESLint y verificador de límites arquitectónicos. Import prohibido en contratos detectado y falló con código 1; configuración válida pasó lint y typecheck con código 0.

- [x] **CM-FND-004**: Levantar PostgreSQL y pgvector en Docker
  - _Dependencias_: CM-FND-002
  - _Superficies_: `docker-compose.yml`, `docker/`, `.env.example`
  - _Evidencia_: `docs/evidencias/fnd-004-docker-postgres.md`
  - _Resultado_: Contenedor `pgvector/pgvector:pg16` corriendo y healthy en puerto 5433 (evitando colisión con PostgreSQL local en 5432). Extensiones `vector` v0.8.7 y `uuid-ossp` v1.1 activas en `campusmente_db` y `campusmente_test`. TCP host test y pruebas negativas comprobadas.

- [x] **CM-FND-005**: Preparar Prisma y migraciones reproducibles
  - _Dependencias_: CM-FND-004
  - _Superficies_: `prisma/schema.prisma`, `prisma/migrations/`, `apps/api/src/infrastructure/prisma/`, `package.json`
  - _Evidencia_: `docs/evidencias/fnd-005-prisma-migrations.md`
  - _Resultado_: Esquema Prisma configurado con modelos `audit_events` y `system_settings` (UUID, timestamps UTC, JSONB). Migración `20261005162400_init_foundations` aplicada con éxito e idempotencia comprobada en `campusmente_db` y `campusmente_test`. Cliente generado y verificado con 3 tests de integración pasando.

- [x] **CM-FND-006**: Separar configuración pública y secreta
  - _Dependencias_: CM-FND-002
  - _Superficies_: `.gitignore`, `.env.example`, `apps/web/.env.example`, `apps/api/.env.example`, `packages/config/src/env.ts`, `packages/config/src/env.spec.ts`, `scripts/scan-secrets.mjs`
  - _Evidencia_: `docs/evidencias/fnd-006-config-secrets.md`
  - _Resultado_: Validación tipada con Zod (`apiEnvSchema`, `webEnvSchema`). Omisión de variables obligatorias genera fallo redactado sin filtrar secretos (input sensible omitido). Frontend web estrictamente aislado sin variables privadas. Escáner `scripts/scan-secrets.mjs` verificado con 0 fugas y 5 pruebas unitarias automatizadas pasando.

- [x] **CM-FND-007**: Configurar pruebas unitarias y API con DB temporal
  - _Dependencias_: CM-FND-003, CM-FND-005
  - _Superficies_: `packages/config/src/database-guard.ts`, `packages/config/src/database-guard.spec.ts`, `apps/api/src/health/health.service.spec.ts`, `apps/api/test/setup.ts`, `apps/api/test/factories/fnd-factories.ts`, `apps/api/test/app.api.spec.ts`, `apps/api/vitest.config.ts`
  - _Evidencia_: `docs/evidencias/fnd-007-testing-database.md`
  - _Resultado_: Guardia de seguridad `assertTestDatabase()` bloquea ejecuciones contra DBs no de prueba (`DatabaseSafetyError`). Pruebas unitarias puras en memoria para `HealthService` y pruebas de API con Supertest y persistencia real en `campusmente_test`. Total de 17 pruebas nuevas todas pasando (0 fallos).

- [x] **CM-FND-008**: Configurar Playwright y pruebas de navegador
  - _Dependencias_: CM-FND-002, CM-FND-007
  - _Superficies_: `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `apps/web/src/app/icon.tsx`, `apps/web/src/app/layout.tsx`, `package.json`
  - _Evidencia_: `docs/evidencias/fnd-008-playwright-smoke.md`
  - _Resultado_: Configuración de Playwright con servidor Next.js automatizado y captura de evidencia sin PII. Smoke tests pasando en navegador Microsoft Edge (Chromium engine) en Windows y configurados para matriz multi-navegador en CI. Verificación de encabezados accesibles, alerta ética de límites clínicos y prueba negativa de caída de servidor.

- [x] **CM-FND-009**: Exponer salud y disponibilidad del backend
  - _Dependencias_: CM-FND-004, CM-FND-006
  - _Superficies_: `apps/api/src/health/health.service.ts`, `apps/api/src/health/health.controller.ts`, `apps/api/src/health/health.service.spec.ts`, `apps/api/test/app.api.spec.ts`
  - _Evidencia_: `docs/evidencias/fnd-009-health-endpoints.md`
  - _Resultado_: `/health/live` desacoplado que responde 200 OK independientemente del estado de la DB. `/health/ready` valida conectividad a PostgreSQL y aplicación de migraciones, degradando a 503 ante fallos con cero fuga de secretos o stack traces (RNF-DISP-04). 10 pruebas unitarias y de integración pasando al 100%.

- [x] **CM-FND-010**: Crear pipeline CI completo
  - _Dependencias_: CM-FND-007, CM-FND-008, CM-FND-009
  - _Superficies_: `.github/workflows/ci.yml`, `scripts/audit-dependencies.mjs`, `docs/seguridad/auditoria-dependencias.md`, `package.json`
  - _Evidencia_: `docs/evidencias/fnd-010-ci-pipeline.md`
  - _Resultado_: Pipeline GitHub Actions modular configurado con escaneo de secretos, auditoría de dependencias (RNF-SEC-11), Prettier, ESLint, typecheck estricto, pruebas unitarias, pruebas de API con servicio PostgreSQL 16 + pgvector, build de producción y pruebas E2E con Playwright. Todas las comprobaciones verdes localmente.

- [x] **CM-FND-011**: Implementar base visual y prototipos Stitch
  - _Dependencias_: CM-FND-002
  - _Superficies_: `DESIGN.md`, `packages/ui/`, `apps/web/`
  - _Evidencia_: `docs/evidencias/fnd-011-visual-stitch.md`
  - _Resultado_: Sistema de diseño desktop-only (≥ 1024px) con tokens completos en Tailwind y JS, 4 componentes accesibles WCAG AA (Button, Input, Alert, Card) con roles semánticos, focus-visible, aria-busy/invalid/describedby. Skip-link para navegación por teclado. 37 pruebas de componentes con @testing-library/react + jsdom (34 nuevas). Build y typecheck verificados.

- [x] **CM-FND-012**: Crear infraestructura de seeds sintéticos y reset acotado
  - _Dependencias_: CM-FND-005, CM-FND-006
  - _Superficies_: `scripts/seed.ts`, `scripts/seeders/`, `prisma/seed.ts`, `packages/contracts/`, `packages/config/`
  - _Evidencia_: `docs/evidencias/fnd-012-synthetic-seeds.md`
  - _Resultado_: Infraestructura modular de seeds sintéticos (`scripts/seed.ts`, `scripts/seeders/f0-foundations.seeder.ts`) con etiqueta obligatoria `DEMO_SYNTHETIC_UNSCH_2026`. Guardias estrictas de seguridad (`assertSeedableDatabase`, `assertResettableDatabase`) que impiden ejecución en producción y restringen reset destructivo únicamente a bases `demo` o `test`. Idempotencia estricta comprobada (0 duplicados en re-ejecución) y reset acotado verificado. 20 pruebas nuevas automatizadas (1 contracts, 12 config, 7 api).

---

## 4. Registro de Evidencias

- `docs/evidencias/entorno-inicial.md` (CM-FND-001: VERIFICADO)
- `docs/evidencias/fnd-002-monorepo.md` (CM-FND-002: VERIFICADO)
- `docs/evidencias/fnd-003-static-analysis.md` (CM-FND-003: VERIFICADO)
- `docs/evidencias/fnd-004-docker-postgres.md` (CM-FND-004: VERIFICADO)
- `docs/evidencias/fnd-005-prisma-migrations.md` (CM-FND-005: VERIFICADO)
- `docs/evidencias/fnd-006-config-secrets.md` (CM-FND-006: VERIFICADO)
- `docs/evidencias/fnd-007-testing-database.md` (CM-FND-007: VERIFICADO)
- `docs/evidencias/fnd-008-playwright-smoke.md` (CM-FND-008: VERIFICADO)
- `docs/evidencias/fnd-009-health-endpoints.md` (CM-FND-009: VERIFICADO)
- `docs/evidencias/fnd-010-ci-pipeline.md` (CM-FND-010: VERIFICADO)
- `docs/evidencias/fnd-011-visual-stitch.md` (CM-FND-011: VERIFICADO)
- `docs/evidencias/fnd-012-synthetic-seeds.md` (CM-FND-012: VERIFICADO)
