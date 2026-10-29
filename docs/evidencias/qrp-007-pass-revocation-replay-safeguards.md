# CM-QRP-007 — Evidencia: Revocar pase QR y salvaguarda de replay

**Tarea**: CM-QRP-007  
**Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)  
**Branch**: `feature/f5-preparation-sheet-qr-pass`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento estricto de la especificación **S7** (RF-QR-06, RF-QR-07, CM-SEC-005, CM-IDN-011, HU-QR-05) y las decisiones consolidadas en DOC-22 §117 y §123:

1. **Revocación Voluntaria y Confirmada por Propietario (`POST /qr-passes/:id/revoke`)**:
   - Requiere confirmación explícita mediante `RevokeQrPassDto` (`{ confirmed: true, reason?: string }`) validado con `revokeQrPassDtoSchema` (RF-QR-06/CA-01).
   - Acceso exclusivo para el rol `STUDENT` dueño del pase. Intento de revocar un pase ajeno por parte de `StudentB` es rechazado categóricamente con `403 Forbidden` (`OWNERSHIP_VIOLATION_IDOR`).
   - Registra fecha y hora exacta de revocación (`revokedAt = now`) en la entidad `qrPass` (RF-QR-06/CA-03).
   - Registra auditoría append-only estructurada mediante `AuditService` con `action: AuditAction.QR_PASS_REVOKED`, `actorRole: UserRole.STUDENT`, motivo y estado previo (RF-QR-06/CA-03, RNF-AUD-01).

2. **Revocación tras Consulta (`CONSULTED` -> `REVOKED`)**:
   - Conforme a DOC-22 §117 y RF-QR-06, el estudiante tiene el derecho irrenunciable de revocar su pase en cualquier momento, tanto si está `ACTIVE` como si ya fue consultado (`CONSULTED`).
   - La revocación tras consulta impide todo acceso futuro sin eliminar la custodia de lo ya visualizado legítimamente en la atención profesional.

3. **Salvaguardas de Reopen, Image y Replay (S7)**:
   - **Reopen denegado**: Una vez revocado el pase, cualquier llamada a `validatePassUsability()` o intento de consulta por parte del psicólogo es rechazada de inmediato con HTTP 410 `GoneException` (`QR_PASS_REVOKED` — "Este pase ya no está disponible.") (HU-QR-05/CA-02).
   - **Replay/Repetición de respuesta no reabre**: La máquina de estados (`assertValidQrPassTransition`) prohíbe taxativamente transiciones desde `REVOKED` hacia `ACTIVE` o `CONSULTED`. Reenviar un token o una respuesta previa jamás reabre el pase; el estado `REVOKED` es terminal e inmutable.

4. **Idempotencia Transaccional (S7)**:
   - Si el estudiante repite `POST /qr-passes/:id/revoke` sobre un pase que ya fue revocado previamente, la API responde de forma idempotente con HTTP 200, retornando el estado `REVOKED`, preservando intacta la fecha original de revocación `revokedAt`, sin mutar la base de datos ni emitir eventos duplicados de auditoría.

5. **Protección de Pases Expirados**:
   - Validador puro en contratos `assertCanRevokeQrPass()`: Un pase que ya se encuentra caducado (`EXPIRED` en BD o por reloj del servidor) no admite revocación, rechazando con `409 ConflictException` (`QR_PASS_ALREADY_EXPIRED`).

---

## 2. Endpoints Implementados

| Método | Ruta | Rol Requerido | Descripción |
|---|---|---|---|
| `POST` | `/qr-passes/:id/revoke` | `STUDENT` | Revoca un pase QR propio en estado `ACTIVE` o `CONSULTED` con confirmación, auditoría y salvaguardas de replay (S7). |

---

## 3. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/qr-pass.ts` | Modificado | Validador puro `assertCanRevokeQrPass` e interfaz `RevokeQrPassResponseDto`. |
| `packages/contracts/src/qr-pass.spec.ts` | Modificado | 6 nuevas pruebas unitarias para `assertCanRevokeQrPass`, revocación tras consulta, idempotencia y salvaguardas de reopen/replay. |
| `apps/api/src/qr/dto/qr-pass.dto.ts` | Modificado | Esquema Zod `revokeQrPassDtoSchema` y tipo `RevokeQrPassDto`. |
| `apps/api/src/qr/qr-pass.service.ts` | Modificado | Método `revokePass` con Anti-IDOR, idempotencia, verificación de expiración previa, actualización atómica y auditoría `AuditAction.QR_PASS_REVOKED`. |
| `apps/api/src/qr/qr-pass.service.spec.ts` | Modificado | 7 nuevas pruebas unitarias para revocación de ACTIVE y CONSULTED, salvaguarda de reopen, idempotencia, Anti-IDOR (403), expirado (409) e inexistente (404). |
| `apps/api/src/qr/qr-pass.controller.ts` | Modificado | Endpoint `POST /qr-passes/:id/revoke` con guardias de rol y validación de DTO. |
| `apps/api/src/qr/qr-pass.controller.spec.ts` | Modificado | 1 nueva prueba unitaria para delegación de revocación en controlador. |
| `apps/api/src/qr/qr.module.ts` | Modificado | Importación de `AuditModule` para inyección de dependencias de auditoría. |

---

## 4. Pruebas y Cobertura

- **Pruebas anteriores (Bloque F5)**: 125 pruebas (63 en contracts + 62 en api).
- **Nuevas pruebas añadidas**: 14 pruebas (6 en contracts + 8 en api).
- **Total acumulado**: 139 pruebas (69 en contracts + 70 en api).
- **Resultado pass/fail**: 139/139 pasando (0 fallos).
- **Typecheck**: Limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
