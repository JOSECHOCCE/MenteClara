# Evidencia de Implementación: CM-IDN-007 - Implementar Recuperación y Confirmación de Contraseña

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-007`
- **Título:** Implementar recuperación y confirmación de contraseña
- **Sub-bloque:** B. Identidad, Cuentas y Autenticación
- **Objetivo:** Implementar el flujo integral de recuperación y restablecimiento de contraseña mediante tokens opacos con hash seguro en base de datos (`PasswordResetToken`), respuestas genéricas anti-enumeración de cuentas (`RF-AUTH-04/CA-01`), vigencia limitada de 15 minutos (`RF-AUTH-04/CA-02`), invalidación inmediata de todas las sesiones activas tras el cambio (`RF-AUTH-04/CA-03`, `RNF-SEC-03`), y auditoría inmutable append-only (`RNF-AUD-01`).
- **Fecha:** 2026-10-06
- **Rama:** `feature/f1-identity-security`

---

## 2. Requerimientos y Criterios Cumplidos

### A. Modelo de Persistencia y Migración SQL (`prisma/`)
1. **Modelo `PasswordResetToken`:**
   - `id`: UUID clave primaria.
   - `userId`: UUID clave foránea hacia `users` con borrado en cascada.
   - `tokenHash`: `VARCHAR(128)` con restricción `UNIQUE` (`uq_password_reset_tokens_token_hash`). El token original en claro **NUNCA** se almacena en base de datos; solo se almacena su hash SHA-256 (`RNF-SEC-02/CA-01`, `DOC-22`).
   - `expiresAt`: `TIMESTAMPTZ(6)` para control estricto de caducidad temporal.
   - `consumedAt`: `TIMESTAMPTZ(6)` nulo hasta que el token es utilizado exactamente una vez (token de un solo uso).
   - `createdAt`: `TIMESTAMPTZ(6)` para trazabilidad.
   - Índices de rendimiento: `idx_password_reset_tokens_user` y `idx_password_reset_tokens_expires_at`.
2. **Migración SQL:**
   - Generada en `prisma/migrations/20261006193000_create_password_reset_tokens/migration.sql`.

### B. Contratos de Dominio Puros (`packages/contracts`)
1. **Criptografía Segura de Tokens:**
   - `generatePasswordResetToken()`: Genera token opaco de 32 bytes criptográficamente aleatorios (64 caracteres hexadecimales) con `crypto.randomBytes` (`RNF-SEC-02/CA-02`).
   - `hashPasswordResetToken(token)`: Hashing determinista con SHA-256.
   - `PASSWORD_RESET_CONSTRAINTS`: Vigencia fija de 15 minutos (`EXPIRATION_MINUTES = 15`, `EXPIRATION_MS = 900000`).
   - `isPasswordResetTokenExpired(expiresAt)`: Función pura que determina si el token ha caducado.
2. **Códigos de Error Canónicos y Auditoría:**
   - `ApiErrorCode.INVALID_RESET_TOKEN` (HTTP 400).
   - `ApiErrorCode.EXPIRED_RESET_TOKEN` (HTTP 400).
   - `AuditAction.PASSWORD_RESET_REQUESTED` y `AuditAction.PASSWORD_RESET_COMPLETED`.

### C. Lógica de Servicio y Seguridad (`IdentityService`)
1. **Solicitud de Restablecimiento (`requestPasswordReset`):**
   - **Anti-enumeración de cuentas (RF-AUTH-04/CA-01, HU-AUTH-03/CA-01):** Si el correo no existe o la cuenta está suspendida/desactivada, el sistema retorna exactamente el mismo mensaje genérico de éxito sin lanzar error ni disparar envío de correos.
   - **Despacho seguro de correo:** Si la cuenta existe y está activa, genera el token, persiste el hash con expiración a 15 minutos y delega el envío a `EmailPort.sendPasswordReset` usando la plantilla oficial sin datos clínicos (`RNF-SEC-01`).
   - **Auditoría inmutable:** Registra `PASSWORD_RESET_REQUESTED` con `ipHash` y `requestId` sin registrar el token ni datos sensibles.
2. **Confirmación y Cambio de Contraseña (`resetPassword`):**
   - **Validación de Token:** Verifica existencia, vigencia temporal y estado de no consumo (`consumedAt == null`). Ante cualquier anomalía responde 400 `INVALID_RESET_TOKEN` o `EXPIRED_RESET_TOKEN`.
   - **Política de contraseñas:** Exige cumplimiento de 8 a 128 caracteres (`RF-AUTH-01/CA-02`).
   - **Transacción Atómica:** Marca `consumedAt = now()` y actualiza `passwordHash` (hasheado con scrypt y sal criptográfica de 16 bytes) dentro de una transacción `prisma.$transaction`.
   - **Invalidación Inmediata de Sesiones (RF-AUTH-04/CA-03, RNF-SEC-03, RNF-SEC-05):** Invoca `SessionService.invalidateAllUserSessions(userId)` revocando todas las cookies y sesiones activas en el servidor.
   - **Auditoría de éxito:** Registra `PASSWORD_RESET_COMPLETED`.

### D. Endpoints HTTP y Validaciones (`AuthController`)
1. `POST /auth/forgot-password`:
   - Anotado con `@Public()`, `@CsrfExempt()`, y `@RateLimit({ bucket: RateLimitBucket.PASSWORD_RESET })` (3 peticiones / 15 min).
   - Valida DTO con `forgotPasswordSchema` (normalización y formato sintáctico de email).
2. `POST /auth/reset-password`:
   - Anotado con `@Public()`, `@CsrfExempt()`.
   - Valida DTO con `resetPasswordSchema` (token mínimo 16 caracteres, contraseña que cumple política).

---

## 3. Cobertura de Pruebas Automatizadas

Se agregaron y verificaron 17 pruebas directas:
1. `packages/contracts/src/index.spec.ts` (3 pruebas unitarias):
   - Generación de token opaco seguro de 32 bytes (64 hex).
   - Generación de hash SHA-256 determinista para persistencia.
   - Evaluación precisa de expiración temporal con ventana de 15 minutos.
2. `apps/api/src/identity/identity.service.spec.ts` (8 pruebas unitarias):
   - Mensaje genérico anti-enumeración ante correo inexistente.
   - Mensaje genérico sin emisión ante cuenta suspendida.
   - Generación de token, almacenamiento de hash y despacho de correo ante cuenta activa.
   - Rechazo de token inexistente (HTTP 400 `INVALID_RESET_TOKEN`).
   - Rechazo de token previamente consumido (un solo uso).
   - Rechazo de token expirado (HTTP 400 `EXPIRED_RESET_TOKEN`).
   - Rechazo de contraseña débil.
   - Transacción atómica, marcado de consumo e invalidación de todas las sesiones previas.
3. `apps/api/test/identity-password-reset.api.spec.ts` (6 pruebas de integración HTTP E2E):
   - Anti-enumeración en `POST /auth/forgot-password` con correo inexistente.
   - Captura en memoria del correo con URL y token cuando la cuenta existe.
   - Rechazo de contraseñas inválidas en `POST /auth/reset-password`.
   - Rechazo de token inválido con código de error canónico `INVALID_RESET_TOKEN`.
   - Flujo completo: solicitar restablecimiento, cambiar contraseña, verificar que la sesión previa queda invalidada (401 en `/auth/me`), que la contraseña anterior ya no funciona, y que la nueva contraseña permite login.
   - Rechazo de token expirado con código `EXPIRED_RESET_TOKEN`.

---

## 4. Estado de Calidad y Verificación Global

- **Vitest Suites:** 368 pruebas pasando al 100% (12 pruebas de integración con BD real omitidas por entorno sin contenedor Postgres).
- **TypeScript (`typecheck`):** 0 errores en todos los workspaces (`contracts`, `config`, `ui`, `api`, `web`).
- **ESLint & Boundaries:** 0 errores, 100% de conformidad con los límites arquitectónicos de capas.
