# MC-IDN-004 — Bitácora Inmutable `audit_logs`, Redacción PII y `ClinicalPrivacyGuard`

- **Feature / Bloque:** Bloque 2 (`odd/tasks/v2-b2-identity-guide.md`)
- **Topic Engram:** `odd/mc-idn-004-audit-clinical-privacy/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b2-identity-guide` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado por tarea en curso según regla `3.4`, seguido por compuerta global de cierre Bloque 2 según regla `3.5`)
- **Líneas autoradas reales:** `945` líneas (`15` archivos en commit `b42861f`: redactor PII + logger sanitario, puerto/repositorio/servicio *append-only* `AuditLogService`, `@ClinicalResource` + `ClinicalPrivacyGuard`, módulo `@Global()` `AuditModule`, pruebas unitarias y suite negativa HTTP/PostgreSQL/Redis real para `MC-IDN-004`)

## Specs

- **S1 (`RNF-SEC-04` — Redacción determinista de PII en logs de aplicación):** Implementar utilidad pura `redactPiiValue` y `RedactedAppLogger` (conectado en `apps/api/src/app.factory.ts`) que enmascare claves sensibles (`password`, `passwordHash`, `token`, `rawToken`, `csrf`, `secret`, `authorization`, `cookie`, `email`, `ip`, `ipAddress`, `freeText`, `narrative`, `psychologistBrief`, `clinicalSnapshot`, `displayAlias`, `phone`) y patrones inline de correos/tokens antes de emitir logs en consola o persistir `metadata`.
- **S2 (`RNF-SEC-04` / `ADR` — Servicio *append-only* `AuditLogService` y `PrismaAuditLogRepository`):** Implementar puerto hexagonal `AuditLogRepositoryPort` (`apps/api/src/core/ports/audit-log.port.ts`), repositorio `PrismaAuditLogRepository` y servicio `AuditLogService` estrictamente *append-only* (cero métodos `update*` ni `delete*` en repositorio o servicio), pseudonimizando direcciones IP vía `CryptoPort.hmacSha256(ip, 'ip')` y sanitizando `metadata` con `redactPiiValue`.
- **S3 (`RF-IDN-03`, `RNF-PRI-01`, `ADR-007` — `ClinicalPrivacyGuard` y `@ClinicalResource`):** Implementar `@ClinicalResource(resourceType)` y `ClinicalPrivacyGuard` para rechazar todo intento de un usuario `ADMIN` sobre recursos clínicos individuales (`screenings`, `calm-tools`, `checkins`, `context-passes`) con HTTP `403` (`errorCode: 'CLINICAL_PRIVACY_VIOLATION'` de `ErrorEnvelopeSchema`), registrando en tiempo real un evento `DENIED` (`action: 'CLINICAL_ACCESS_BLOCKED'`) en `audit_logs` con `ipHash` HMAC.
- **S4 (Verificación negativa transversal obligatoria):** Verificar mediante pruebas unitarias e integración real en Docker (PostgreSQL 16 + Redis 7) que un token válido de `ADMIN` recibe `403 CLINICAL_PRIVACY_VIOLATION` y genera evidencia `DENIED` en `audit_logs` en cada recurso clínico (`screenings`, `calm-tools`, `checkins`, `context-passes`), mientras `STUDENT` y `PSYCHOLOGIST` conservan acceso según sus roles (`RolesGuard`).

## Tasks

- [x] **MC-IDN-004**: Implementar redacción PII + `RedactedAppLogger`, `AuditLogRepositoryPort` / `PrismaAuditLogRepository` / `AuditLogService` *append-only*, `@ClinicalResource` + `ClinicalPrivacyGuard`, módulo `@Global()` `AuditModule`, pruebas unitarias y suite negativa HTTP/PostgreSQL/Redis focalizada en `MC-IDN-004`
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-IDN-001`
  - **Route:** `inline + verified` (`Risk: item 2 & 3` — guardia transversal de aislamiento clínico, logger sanitario en arranque HTTP y puerto/servicio de auditoría inmutable exportado en `@Global()`)
  - **RED -> GREEN:** Rojo observado antes de implementar (`4 failed` suites en `api`). Verde tras implementación y ajuste HTTP `201` en probes (`task-2153` + verificador `63219f1f`): `prettier --check`, `pnpm --filter @campusmente/api run typecheck`, `eslint`, `pii-redactor.spec.ts` (`2/2`), `audit-log.service.spec.ts` (`2/2`), `clinical-privacy.guard.spec.ts` (`3/3`) y `clinical-privacy-audit.integration.spec.ts` (`2/2` en PostgreSQL 16 + Redis 7).
  - **Commit:** `b42861f`

## Log

- **L1 (2026-12-04):** `"si"` (confirmando `MC-IDN-004`) — Creados documento ODD y espejo completo en Engram previo a pruebas `RED -> GREEN` focalizadas exclusivamente en `MC-IDN-004`.
- **L2 (2026-12-04):** Verificador independiente (`63219f1f-7bf1-4dab-86df-d67f4e0d8ff3`) emitió dictamen **`PASS` en `S1–S4`** con `0` bloqueantes bajo pruebas focalizadas exclusivamente en `MC-IDN-004`. Commit `b42861f`.
