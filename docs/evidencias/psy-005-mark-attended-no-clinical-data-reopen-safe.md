# Evidencia de Implementación — CM-PSY-005: Mostrar resumen consentido y marcar atención

## Metadatos
- **Tarea**: CM-PSY-005
- **Bloque**: F6 — Consulta Profesional y Vinculación (Backend)
- **Especificación**: S4 ("Marcar conserva CONSULTED/reapertura; otro profesional no marca; no crea notas ni diagnóstico (RF-PSY-04, RF-PSY-06, HU-PSY-02, HU-PSY-04)")
- **Fecha**: 2026-11-03
- **Rama**: `feature/f6-professional-consultation-binding`
- **Ruta de implementación**: `inline` (ODD)

---

## 1. Alcance y Trazabilidad

En estricto cumplimiento de **RF-PSY-04**, **RF-PSY-06**, **HU-PSY-02**, **HU-PSY-04** y **DOC-22 §41, §117**:

1. **Marcado Operativo Opcional sin Datos Clínicos (RF-PSY-06/CA-01, CA-02, HU-PSY-04/CA-01)**:
   - Endpoint `POST /professional/qr-passes/:id/attend` (con alias `POST /professional/qr-passes/:id/mark-attended`) protegido con `@Roles(UserRole.PSYCHOLOGIST)`.
   - Esquema de validación Zod estricto `markPassAttendedDtoSchema` (`.strict()`) y validador puro `assertNoClinicalNotesOrDiagnosis`: rechaza categóricamente cualquier intento de enviar o persistir notas clínicas, diagnósticos, observaciones o puntuaciones (`notes`, `clinicalNotes`, `diagnosis`, `evaluation`).
   - El sistema registra la atención operativa como un timestamp `attendedAt`, sin sustituir la historia clínica ni exigir detalles médicos.

2. **Conservación de Estado CONSULTED y Garantía de Reapertura (S4, DOC-22 §117)**:
   - El registro de `attendedAt` es una declaración operativa y **no un estado terminal**.
   - El pase conserva permanentemente su estado `QrPassStatus.CONSULTED` y no es invalidado por el marcado de atención.
   - El profesional vinculado conserva plena capacidad de reabrir y consultar el resumen mientras la vigencia temporal y el consentimiento sigan activos.

3. **Exclusividad Estricta de Marcado (S4: otro profesional no marca)**:
   - Validador puro `assertCanMarkPassAttended`: Si un profesional distinto al que vinculó el pase intenta marcar la atención (`pass.boundProfessionalId !== professionalId`), la solicitud es rechazada con HTTP 403 `ForbiddenException` (`NOT_BOUND_PROFESSIONAL: Solo el profesional vinculado puede registrar la atención del pase QR`).

4. **Idempotencia y Prevención de Duplicado de Marca (DOC-22 §41)**:
   - Si el pase ya cuenta con `attendedAt` registrado, la operación es idempotente: devuelve la marca temporal existente sin sobreescribirla en base de datos (`update` omitido).

5. **Control de Precondiciones y Ciclo de Vida**:
   - Pases en estado `ACTIVE` aún no consultados no pueden ser marcados como atendidos: deniega con HTTP 400 `BadRequestException` (`PASS_NOT_CONSULTED`).
   - Pases revocados por el estudiante o expirados por reloj deniegan con HTTP 410 `GoneException` (`QR_PASS_REVOKED`, `QR_PASS_EXPIRED`).
   - Pases inexistentes deniegan con HTTP 404 `NotFoundException`.

6. **Auditoría Append-Only (RF-PSY-06, S4)**:
   - Emisión del evento `AuditAction.QR_PASS_ATTENDED` con `outcome: AuditOutcome.SUCCESS`, `entityType: "QrPass"`, `entityId: passId`, `actorId: psychologistId`, minimización de metadata y aviso legal confidencial (`PROFESSIONAL_QR_CONSULT_WARNING_NOTICE`, Ley N° 30947).

---

## 2. Artefactos Modificados y Creados

1. `packages/contracts/src/index.ts`:
   - Agregada acción de auditoría `AuditAction.QR_PASS_ATTENDED`.
2. `packages/contracts/src/index.spec.ts`:
   - Verificación de presencia de `AuditAction.QR_PASS_ATTENDED`.
3. `packages/contracts/src/professional.ts`:
   - DTO `MarkPassAttendedResponseDto`.
   - Validadores puros de dominio `assertCanMarkPassAttended` y `assertNoClinicalNotesOrDiagnosis`.
4. `packages/contracts/src/professional.spec.ts`:
   - 11 nuevas pruebas unitarias cubriendo marcado autorizado, rechazo a otros profesionales, rechazo a pases no consultados, rechazo a revocados/expirados y bloqueo a payloads con notas clínicas o diagnóstico.
5. `apps/api/src/professional/dto/professional.dto.ts`:
   - Esquema Zod `markPassAttendedDtoSchema` y tipo inferido `MarkPassAttendedDto`.
6. `apps/api/src/professional/professional.service.ts`:
   - Método `markAttended(psychologistId, passId, dto, now)` implementando validación de datos clínicos, verificación de dominio, idempotencia, persistencia y auditoría inmutable.
7. `apps/api/src/professional/professional.controller.ts`:
   - Endpoint `POST /professional/qr-passes/:id/attend` y `POST /professional/qr-passes/:id/mark-attended` con validación Zod y `ParseUUIDPipe`.
8. `apps/api/src/professional/professional.service.spec.ts`:
   - 8 nuevas pruebas unitarias cubriendo marcado exitoso con auditoría, conservación de estado CONSULTED, idempotencia, rechazo a segundo psicólogo (403), rechazo a pase activo (400), pase revocado (410), pase expirado (410), pase no encontrado (404) y rechazo a notas clínicas (400).
9. `apps/api/src/professional/professional.controller.spec.ts`:
   - 1 nueva prueba unitaria verificando delegación de `markAttended`.

---

## 3. Métricas de Pruebas (Preferencia #451)

- **Pruebas anteriores del monorepo**: 956 pruebas pasando (0 fallos).
- **Nuevas pruebas añadidas**: 20 pruebas (11 en contracts + 9 en api).
- **Total acumulado del monorepo**: 976 pruebas pasando (0 fallos).
- **Resultado pass/fail**: 976/976 pasando (100% éxito, 0 fallos).
- **Typecheck**: 100% limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
- **Límites arquitectónicos**: 100% verificado (`node scripts/check-boundaries.mjs` OK).
