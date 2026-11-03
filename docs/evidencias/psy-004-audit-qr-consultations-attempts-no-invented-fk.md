# Evidencia de Implementación — CM-PSY-004: Auditar consultas e intentos sin FK inventada

## Metadatos
- **Tarea**: CM-PSY-004
- **Bloque**: F6 — Consulta Profesional y Vinculación (Backend)
- **Especificación**: S3 ("Consulta exitosa/fallida registra categoría; ningún log contiene ficha/token; admin ve solo auditoría minimizada (RF-PSY-05, RNF-AUD-03, HU-PSY-03)")
- **Fecha**: 2026-11-03
- **Rama**: `feature/f6-professional-consultation-binding`
- **Ruta de implementación**: `inline` (ODD)

---

## 1. Alcance y Trazabilidad

En estricto cumplimiento de **RF-PSY-05**, **RNF-AUD-03**, **HU-PSY-03** y **DOC-22 §117**:

1. **Auditoría de Intentos sin FK Inventada (HU-PSY-03/CA-02, RNF-AUD-03)**:
   - Ante la consulta con un token inexistente o no encontrado en base de datos (`!pass`), el sistema emite un evento de auditoría `AuditAction.QR_PASS_CONSULT_FAILED` con `outcome: AuditOutcome.FAILED` y categoría `"NOT_FOUND"`.
   - **Regla de integridad referencial**: `entityId` se omite (`null` en base de datos). **No se inventan UUIDs ficticios ni claves foráneas falsas**.
   - **Protección contra fuga técnica**: El log no almacena el token crudo ni confirma si un pase existió.

2. **Categorización Técnica Estricta de Eventos (S3)**:
   - Se formalizó el catálogo cerrado de categorías `QrPassConsultAuditCategory`:
     - `"SUCCESS"`: Consulta exitosa y vinculación atómica (o reapertura autorizada del mismo profesional), con `entityId: pass.id` y `AuditOutcome.SUCCESS`.
     - `"NOT_FOUND"`: Token no reconocido en el sistema, `entityId: null`, `AuditOutcome.FAILED`.
     - `"REVOKED"`: Pase revocado previamente por el estudiante, `entityId: pass.id`, `AuditOutcome.DENIED`.
     - `"EXPIRED"`: Pase caducado temporalmente (`now >= expiresAt`), `entityId: pass.id`, `AuditOutcome.DENIED`.
     - `"ALREADY_BOUND"`: Intento de consulta por un psicólogo diferente al vinculado, `entityId: pass.id`, `AuditOutcome.DENIED`.
     - `"CONFLICT"`: Pérdida en carrera de concurrencia (`updateResult.count === 0`), `entityId: pass.id`, `AuditOutcome.DENIED`.

3. **Garantía Absoluta de Cero Fuga de Secretos ni Datos Clínicos (RNF-AUD-03, HU-PSY-03)**:
   - Implementado el validador puro de dominio `assertAuditLogHasNoSensitiveData`, que rechaza la persistencia o retorno de cualquier registro que contenga tokens (`token`, `tokenHash`), material criptográfico (`ciphertext`, `keyId`, `nonce`, `tag`), o contenido personal/clínico (`projection`, `answers`, `questions`, `concerns`, `clinicalNotes`, `phq9`).

4. **Acceso Exclusivo para Roles Autorizados (RF-PSY-05/CA-02)**:
   - Implementado el controlador administrativo `ProfessionalAuditController` (`GET /admin/audit/qr-passes`) protegido estrictamente con `RolesGuard` y `@Roles(UserRole.ADMIN)`.
   - Validado con `assertAdminAuthorizedForAudit`: deniega con HTTP 403 `ForbiddenException` a estudiantes (`STUDENT`), a psicólogos sin rol administrador (`PSYCHOLOGIST`) y a administradores suspendidos o inactivos.
   - Devuelve la proyección minimizada `MinimizedQrPassAuditDto` garantizando la privacidad de los estudiantes.

---

## 2. Artefactos Modificados y Creados

1. `packages/contracts/src/index.ts`:
   - Agregada acción de auditoría `AuditAction.QR_PASS_CONSULT_FAILED`.
2. `packages/contracts/src/professional.ts`:
   - Definición de `QrPassConsultAuditCategory` y DTO `MinimizedQrPassAuditDto`.
   - Validadores puros de dominio `assertAdminAuthorizedForAudit` y `assertAuditLogHasNoSensitiveData`.
3. `packages/contracts/src/index.spec.ts`:
   - Verificación de presencia de `AuditAction.QR_PASS_CONSULT_FAILED`.
4. `packages/contracts/src/professional.spec.ts`:
   - 10 nuevas pruebas unitarias cubriendo autorización de administradores, rechazo de otros roles y detección de fuga de secretos/datos clínicos en logs.
5. `apps/api/src/professional/professional.service.ts`:
   - Actualizado `consultPass` para emitir `AuditAction.QR_PASS_CONSULT_FAILED` en todos los flujos de fallo/denegación (sin FK inventada en not_found).
   - Implementado método `getQrPassAuditLogs(adminUser, options)` con verificación de autorización y minimización estricta.
6. `apps/api/src/professional/professional-audit.controller.ts`:
   - Controlador administrativo `GET /admin/audit/qr-passes` con `@Roles(UserRole.ADMIN)`.
7. `apps/api/src/professional/professional.module.ts`:
   - Registro de `ProfessionalAuditController`.
8. `apps/api/src/professional/professional.service.spec.ts`:
   - 9 nuevas pruebas unitarias cubriendo emisión de auditoría en fallos (not_found, revoked, expired, already_bound, conflict), ausencia de FK inventada y consulta administrativa con control de roles.
9. `apps/api/src/professional/professional-audit.controller.spec.ts`:
   - 1 prueba unitaria verificando delegación de `getQrPassAuditLogs`.
10. `apps/api/src/professional/index.ts`:
    - Re-export de `ProfessionalAuditController`.

---

## 3. Métricas de Pruebas (Preferencia #451)

- **Pruebas anteriores del monorepo**: 936 pruebas pasando (0 fallos).
- **Nuevas pruebas añadidas**: 20 pruebas (10 en contracts + 10 en api).
- **Total acumulado del monorepo**: 956 pruebas pasando (0 fallos).
- **Resultado pass/fail**: 956/956 pasando (100% éxito, 0 fallos).
- **Typecheck**: 100% limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
- **Límites arquitectónicos**: 100% verificado (`node scripts/check-boundaries.mjs` OK).
