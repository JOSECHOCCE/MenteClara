# Bloque 2 — Identidad (3 Roles), Seguridad, Consentimiento y Guía Visual UNSCH

Feature: Construir identidad basada en sesiones opacas `HttpOnly` en Redis, protección CSRF sincronizada, Rate Limiting distribuido, RBAC de 3 roles (`STUDENT`, `PSYCHOLOGIST`, `ADMIN`), gestión administrativa de usuarios (`RF-ADM-02`), consentimiento informado versionado, rutas públicas de calma, Guía Visual UNSCH en CDN y bitácora inmutable `audit_logs` + `ClinicalPrivacyGuard`.
Branch: `feature/v2-b2-identity-guide` | Delivery strategy: `ask-on-risk` | Ecosystem: `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
Test runner: `vitest` (`pnpm test` + `pnpm --filter @campusmente/api run test:integration` al cierre global) | Running authored lines: `5153` (`MC-IDN-001` `2666` + `MC-IDN-002` `1219` + `MC-IDN-003` `1268`; consultar `chained-pr` al completar Bloque 2)

## Specs

- S1 (`MC-IDN-001`): Implementar `/api/v1/public/faculties` (`CachePort` 3600s), `/api/v1/auth/*` (`csrf`, `register`, `login`, `logout`, `logout-all`, `me`), `/api/v1/admin/users` (`GET`/`POST`/`PATCH` sin datos clínicos), `SessionGuard`, `CsrfGuard`, `RolesGuard`, `RedisRateLimitGuard` (`429` tras 5 logins fallidos/15m) y revocación instantánea en Redis al hacer `logout-all` o suspender cuenta.
- S2 (`MC-IDN-002`): Implementar `/api/v1/consents/current`, `/accept`, `/revoke`, `RequireActiveConsentGuard` (`422 CONSENT_REQUIRED`) y ruta pública `/api/v1/public/calm/breathing`.
- S3 (`MC-IDN-003`): Implementar Guía Visual UNSCH (`/api/v1/public/guide/steps`, `/status` en Redis `Cache-Aside` y endpoints `ADMIN` con subida a S3/R2 + invalidación automática `mc:cache:guide:*`).
- S4 (`MC-IDN-004`): Implementar bitácora inmutable `audit_logs` y `ClinicalPrivacyGuard` con pruebas negativas bloqueando `403 CLINICAL_PRIVACY_VIOLATION` ante accesos `ADMIN` a recursos clínicos individuales.

## Tasks

- [x] **MC-IDN-001**: Implementar autenticación por sesión `HttpOnly` en Redis, CSRF, Rate-Limit, RBAC 3 roles y `/api/v1/admin/users` (linked `S1`, doc `odd/tasks/mc-idn-001-auth-rbac.md`, route `inline + verified`, `Risk: item 2, 3 & 4`, commit `f4d02ca`)
- [x] **MC-IDN-002**: Implementar gestión de consentimiento informado versionado y rutas públicas de calma (linked `S2`, doc `odd/tasks/mc-idn-002-consents-calm.md`, route `inline + verified`, `Risk: item 1, 2 & 3`, commit `25db181`)
- [x] **MC-IDN-003**: Implementar módulo de Guía Visual UNSCH con CDN y *Cache-Aside* (linked `S3`, doc `odd/tasks/mc-idn-003-guide-cdn-cache.md`, route `inline + verified`, `Risk: item 1, 2 & 3`, commit `e421d47`)
- [ ] **MC-IDN-004**: Implementar bitácora inmutable `audit_logs` y `ClinicalPrivacyGuard` (linked `S4`, route `inline`, commit `pending`)

## Log

- **L1 (Inicio Bloque 2 - 2026-12-04):** `"FUE ERROR DISCULAPA, PUSHEA Y ADELANTE LOQ UE SIGUE"` — Bloque 1 integrado y pusheado en `main` y `origin/main` (`f116dd8`). Creada rama `feature/v2-b2-identity-guide` e iniciado **`MC-IDN-001`** bajo TDD estricto (`RED -> GREEN -> REFACTOR`) contra PostgreSQL 16 + Redis 7 reales.
- **L2 (Cierre `MC-IDN-001` - 2026-12-04):** Completada y verificada `MC-IDN-001` (`f4d02ca`, `2666` líneas autoradas) con pruebas reales en Docker (`24/24` en `test:integration`, `6/6` `contracts`, `13/13` `api` unit, `1/1` `web`), compilación limpia (`typecheck`/`lint`/`build`) y dictamen `PASS` en `S1–S4` del verificador independiente tras re-verificación acotada de los bloqueantes corregidos. Pendiente confirmación explícita del usuario para iniciar `MC-IDN-002`.
- **L3 (Inicio `MC-IDN-002` - 2026-12-04):** `"MC-IDN-002 adelante"` — Creado documento ODD [mc-idn-002-consents-calm.md](odd/tasks/mc-idn-002-consents-calm.md) y su espejo en Engram previo a pruebas `RED -> GREEN` focalizadas exclusivamente en `MC-IDN-002`.
- **L4 (Cierre `MC-IDN-002` - 2026-12-04):** Completada y verificada `MC-IDN-002` (`25db181`, `1219` líneas autoradas) con pruebas focalizadas exclusivas de la tarea (`consents-contracts` `3/3`, `require-active-consent.guard` `4/4`, `consent-calm.integration` `3/3`), `typecheck` y `eslint` limpios y dictamen `PASS` en `S1–S4` del verificador independiente. Pendiente confirmación explícita para iniciar `MC-IDN-003`.
- **L5 (Inicio `MC-IDN-003` - 2026-12-04):** `"comit continua"` — Regla `.agents/rules/gentle-odd-workflow.md` registrada en `83bfcd2`; creado documento ODD [mc-idn-003-guide-cdn-cache.md](odd/tasks/mc-idn-003-guide-cdn-cache.md) y su espejo en Engram previo a pruebas `RED -> GREEN` focalizadas exclusivamente en `MC-IDN-003`.
- **L6 (Cierre `MC-IDN-003` - 2026-12-04):** Completada y verificada `MC-IDN-003` (`e421d47`, `1268` líneas autoradas) con pruebas focalizadas exclusivas de la tarea (`guide-contracts` `3/3`, `guide-image.policy` `2/2`, `guide-cdn-cache.integration` `2/2`), `prettier`/`typecheck`/`eslint` limpios y dictamen `PASS` en `S1–S4` del verificador independiente. Pendiente confirmación explícita para iniciar `MC-IDN-004` (y al cierre del Bloque 2 ejecutar compuerta global `3.5`).
