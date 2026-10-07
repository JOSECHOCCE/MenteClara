# Evidencia de Implementación: CM-IDN-012 - Solicitud de Desactivación y Eliminación Demo

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-012`
- **Título:** Implementar solicitud de desactivación y eliminación demo
- **Sub-bloque:** C. Consentimiento Informado y Privacidad
- **Objetivo:** Implementar los endpoints `POST /auth/me/deactivation` y `POST /auth/me/deletion-requests`, exigiendo confirmación explícita (`RF-AUTH-08/CA-01`), garantizando que la cuenta desactivada no pueda iniciar sesión e invalidando sesiones activas (`RF-AUTH-08/CA-02`), informando el aviso de tratamiento de datos que se conservan o purgan (`RF-AUTH-08/CA-03`), registrando solicitudes rastreables en base de datos (`RNF-PRI-05/CA-02`), emitiendo auditoría inmutable append-only (`AuditAction.ACCOUNT_DEACTIVATED` y `AuditAction.ACCOUNT_DELETION_REQUESTED`), y asegurando el criterio de aceptación demo: no afirmar eliminación física inmediata hasta que concluya el ciclo de purga.
- **Fecha:** 2026-10-07
- **Rama:** `feature/f1-identity-security`

---

## 2. Requerimientos Funcionales y Técnicos Cumplidos

### A. Contratos y DTOs (`@campusmente/contracts`)
- **`DeactivateAccountRequestDto`**: `{ confirmation: string, reason?: string }`
  - Validación Zod: `confirmation` debe ser `"CONFIRMAR_DESACTIVACION"` o `"DESACTIVAR"`.
- **`DeactivateAccountResponseDto`**: `{ userId, status: "DEACTIVATED", deactivatedAt, message, dataTreatmentNotice }`.
- **`DeletionRequestDto`**: `{ confirmation: string, reason?: string }`
  - Validación Zod: `confirmation` debe ser `"CONFIRMAR_ELIMINACION"` o `"ELIMINAR"`.
- **`DeletionRequestResponseDto`**: `{ requestId, userId, status: "PENDING", requestedAt, scheduledPurgeAt, message, dataTreatmentNotice }`.
- **`CANONICAL_DATA_TREATMENT_NOTICE` (`RF-AUTH-08/CA-03`):**
  - **Datos retenidos:** Auditoría append-only legal (`RNF-AUD-01`) y fichas de atención médica/psicológica pasadas bajo secreto profesional deontológico (**DEC-P03** / Ley N° 30947).
  - **Datos anonimizados:** Estadísticas y métricas agregadas institucionales desvinculadas de la identidad del estudiante.
  - **Datos purgados:** Sesiones activas, credenciales y pases QR temporales.

### B. Modelo Relacional Prisma (`prisma/schema.prisma`)
- Nuevo modelo `DeletionRequest` (`deletion_requests`):
  - Almacena `id`, `userId`, `reason`, `status: PENDING`, `requestedAt`, `scheduledFor` (30 días de ciclo demo) y `completedAt`.
  - Índice optimizado `[userId, status]` para trazabilidad y auditoría.

### C. Backend NestJS (`apps/api`)
- **`IdentityService.deactivateOwnAccount`:**
  - Actualiza el estado a `AccountStatus.DEACTIVATED`.
  - Invalida todas las sesiones activas mediante `SessionService.invalidateAllUserSessions`.
  - Limpia la cookie `cm_session` en la respuesta HTTP.
  - Emite auditoría append-only `AuditAction.ACCOUNT_DEACTIVATED`.
- **`IdentityService.createDeletionRequest`:**
  - Registra la solicitud rastreable en `deletion_requests`.
  - Desactiva el acceso inmediato e invalida sesiones activas.
  - Emite auditoría append-only `AuditAction.ACCOUNT_DELETION_REQUESTED`.
- **Protección en Login (`RF-AUTH-08/CA-02`):**
  - Si un usuario desactivado intenta autenticarse en `POST /auth/login`, deniega con HTTP 403 `FORBIDDEN` ("Cuenta desactivada: Acceso restringido").
- **Controlador `AuthController`:**
  - `POST /auth/me/deactivation` (HTTP 200).
  - `POST /auth/me/deletion-requests` (HTTP 202 Accepted).

### D. Cliente Web Frontend (`apps/web/src/lib/api-client.ts`)
- Métodos tipados `authApi.deactivateAccount` y `authApi.requestDeletion` agregados a la capa cliente.

---

## 3. Cobertura y Verificación Automatizada

Suite de integración API dedicada en [`apps/api/test/account-lifecycle.api.spec.ts`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/test/account-lifecycle.api.spec.ts):

1. **`RF-AUTH-08/CA-01`**: `POST /auth/me/deactivation` rechaza con HTTP 400 si la confirmación no es explícita.
2. **`RF-AUTH-08/CA-01, CA-03`**: Desactiva la cuenta, informa el aviso de tratamiento de datos y emite auditoría `ACCOUNT_DEACTIVATED`.
3. **`RF-AUTH-08/CA-02`**: La cuenta desactivada deniega inmediatamente cualquier intento posterior de login con HTTP 403.
4. **`RNF-PRI-05/CA-02, RF-AUTH-08`**: `POST /auth/me/deletion-requests` almacena la solicitud rastreable con estado `PENDING` en base de datos y auditoría `ACCOUNT_DELETION_REQUESTED`.

### Métricas de Verificación:
- **Pruebas de la suite:** 4/4 pruebas passing.
- **Verificación estática (TypeScript):** 0 errores en los 5 paquetes (`pnpm run typecheck`).
- **Linter de arquitectura y calidad:** 0 errores (`pnpm run lint`).
