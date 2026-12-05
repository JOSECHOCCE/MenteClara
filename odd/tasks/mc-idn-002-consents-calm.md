# MC-IDN-002 — Gestión de Consentimiento Informado Versionado y Rutas Públicas de Calma

- **Feature / Bloque:** Bloque 2 (`odd/tasks/v2-b2-identity-guide.md`)
- **Topic Engram:** `odd/mc-idn-002-consents-calm/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b2-identity-guide` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado por tarea en curso según regla `3.4`)
- **Líneas autoradas reales:** `1219` líneas (`15` archivos en commit `25db181`: contratos Zod, puerto + repositorio Prisma de consentimientos/calma, servicios, `RequireActiveConsentGuard`, controladores, ajuste `ZodError` cross-package y suite focalizada de `MC-IDN-002`)

## Specs

- **S1 (Contratos `@campusmente/contracts`):** Definir `ACTIVE_CONSENT_VERSION = '2.0.0'` y los esquemas Zod isomórficos para `/api/v1/consents/current`, `/accept` (`acceptedScreening === true`, `acceptedAiProcessing === true`, `acceptedAnonymizedStats: boolean`), `/revoke` y `/api/v1/public/calm/breathing` (`BOX_4_4_4_4` / `RELAX_4_7_8`, niveles opcionales de malestar `1..10`, duración `10..1800`).
- **S2 (`RF-IDN-04` — Consentimiento granular versionado y revocable):** Implementar `GET /api/v1/consents/current`, `POST /api/v1/consents/accept` y `POST /api/v1/consents/revoke` restringidos a rol `STUDENT` con `SessionGuard`, `CsrfGuard` (en mutaciones) y `RolesGuard`; registrar `ipHash` HMAC y traza `AUDIT` (`CONSENT_ACCEPTED`, `CONSENT_REVOKED`); al revocar, marcar `revokedAt` en `consents` e invalidar inmediatamente todo `context_passes` en estado `ACTIVE` pasándolo a `REVOKED`; alinear `hasActiveConsent` en `/api/v1/auth/me` a versión vigente `2.0.0`.
- **S3 (`RF-IDN-04 CA-01` — `RequireActiveConsentGuard`):** Exportar `RequireActiveConsentGuard` devolviendo `422 UNPROCESSABLE_ENTITY` (`errorCode: 'CONSENT_REQUIRED'`) cuando un `STUDENT` carezca de consentimiento vigente `2.0.0` (antes de aceptar o inmediatamente tras revocar), y `200` una vez aceptado.
- **S4 (`RF-CAL-01` — Ruta pública `/api/v1/public/calm/breathing`):** Permitir registro de respiración rápida sin autenticación (`200 OK`, tasa `30 req/h` por IP en Redis vía `RedisRateLimitGuard`), persistiendo en `calm_tool_sessions` en modo anónimo o vinculado a `userId` si el estudiante envía cookie `mc_session` activa.

## Tasks

- [x] **MC-IDN-002**: Implementar contratos, repositorio transaccional Prisma, servicios, `RequireActiveConsentGuard`, controladores (`/api/v1/consents/*` y `/api/v1/public/calm/breathing`), pruebas unitarias y suite HTTP/PostgreSQL/Redis real focalizada en `MC-IDN-002`
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-IDN-001`
  - **Route:** `inline + verified` (`Risk: item 1, 2 & 3` — revocación transaccional en `consents` y `context_passes`, guardia de acceso `RequireActiveConsentGuard`, contratos compartidos `@campusmente/contracts`, ajuste de `hasActiveConsent` en repositorio de identidad y normalización `ZodError` CJS/ESM)
  - **RED -> GREEN:** Rojo observado antes de implementar (`3 failed` en `consents-contracts.spec.ts` y `2 failed` suites en `api`). Verde tras implementación y remediación de mapeo `ZodError` (`task-1950` + verificador `56eb070f`): `prettier --check`, `typecheck` (`contracts` y `api`), `eslint`, `consents-contracts.spec.ts` (`3/3`), `require-active-consent.guard.spec.ts` (`4/4`) y `consent-calm.integration.spec.ts` (`3/3` en PostgreSQL 16 + Redis 7). Suite global reservada para cierre de bloque (regla `3.5`).
  - **Commit:** `25db181`

## Log

- **L1 (2026-12-04):** `"MC-IDN-002 adelante"` — Documento ODD y espejo completo en Engram creados antes de iniciar el ciclo TDD (`RED -> GREEN -> REFACTOR`) con pruebas focalizadas exclusivamente en `MC-IDN-002`.
- **L2 (2026-12-04):** Descubierto y corregido mapeo cross-package CJS/ESM de `ZodError` en `GlobalHttpExceptionFilter` (`apps/api/src/core/http/http-exception.filter.ts`) para garantizar `400 VALIDATION_ERROR`. Verificador independiente (`56eb070f-46d7-4e96-98f5-1ecfeed9b365`) emitió dictamen **`PASS` en `S1–S4`** sin bloqueantes bajo pruebas focalizadas exclusivamente en `MC-IDN-002` (nota no bloqueante: tolerancia de cookie `mc_session` obsoleta en `/public/calm/breathing` verificada por inspección de `public-calm.service.ts`). Commit `25db181`.
