# Evidencia de Implementación — CM-PSY-003: Consultar y vincular primer psicólogo atómicamente

## Metadatos
- **Tarea**: CM-PSY-003
- **Bloque**: F6 — Consulta Profesional y Vinculación (Backend)
- **Especificación**: S2 ("Binding atómico al primer psicólogo; concurrencia: segundo recibe 403; mismo reabre; revocado/expirado 410 (RF-PSY-02, RNF-REL-07, DOC-22 §117)")
- **Fecha**: 2026-11-03
- **Rama**: `feature/f6-professional-consultation-binding`
- **Ruta de implementación**: `inline` (ODD)

---

## 1. Alcance y Trazabilidad

En estricto cumplimiento de **RF-PSY-02**, **RF-PSY-04**, **RNF-REL-07**, **RNF-SEC-01**, **RNF-SEC-03** y **DOC-22 §6, §117, §125**:

1. **Búsqueda Timing-Safe por Token Hash SHA-256**:
   - El token recibido en `POST /professional/qr-passes/consult` es validado con esquema estricto Zod (`min 10`, `max 256`, `trim`, `strict`).
   - Se indexa y localiza de forma determinista mediante `tokenHash = hashQrToken(dto.token)`, previniendo ataques de temporización sobre tokens crudos.
   - Si no existe registro en base de datos, retorna HTTP 404 `NotFoundException: Pase QR no encontrado o inválido`.

2. **Vinculación Atómica al Primer Psicólogo (RNF-REL-07, DOC-22 §117)**:
   - Al escanear por primera vez un pase en estado `ACTIVE` con `boundProfessionalId === null`, se ejecuta una mutación atómica dentro de una transacción Prisma (`$transaction`):
     ```ts
     const updateResult = await tx.qrPass.updateMany({
       where: {
         id: pass.id,
         boundProfessionalId: null,
         status: QrPassStatus.ACTIVE,
       },
       data: {
         boundProfessionalId: psychologistId,
         status: QrPassStatus.CONSULTED,
         consultedAt: now,
       },
     });
     ```
   - Garantiza que la transición `ACTIVE` -> `CONSULTED` y la asociación de `boundProfessionalId` sean inseparables.

3. **Resolución de Carreras y Concurrencia (RNF-REL-07 / S2)**:
   - Si dos psicólogos compiten por escanear simultáneamente el mismo pase, el segundo observará `updateResult.count === 0`.
   - Se recarga el estado del pase y, al constatar que fue vinculado a otro profesional, se rechaza categóricamente con HTTP 403 `ForbiddenException` (`BOUND_TO_ANOTHER_PROFESSIONAL: Este pase ya ha sido vinculado a otro profesional de la salud (RNF-REL-07)`).

4. **Reapertura Idempotente y Autorizada por el Mismo Profesional (S2)**:
   - Si el psicólogo solicitante es el mismo ya vinculado (`pass.boundProfessionalId === psychologistId`), la operación se autoriza como reapertura legítima.
   - No muta campos ni timestamps de la base de datos (`updateMany` no es ejecutado), devolviendo la proyección inmutable y su `consultedAt` original.

5. **Rechazo a Terceros Psicólogos (S2)**:
   - Si un pase ya se encuentra vinculado a un profesional `psychologistA`, cualquier solicitud de consulta proveniente de un `psychologistB` distinto es denegada con HTTP 403 `ForbiddenException`.

6. **Control Estricto de Caducidad y Revocación (S2 / DOC-22 §117)**:
   - Si el pase fue revocado por el estudiante (`status === REVOKED` o `revokedAt !== null`), deniega con HTTP 410 `GoneException` (`QR_PASS_REVOKED`).
   - Si el reloj actual supera la fecha de expiración (`now >= expiresAt`), deniega con HTTP 410 `GoneException` (`QR_PASS_EXPIRED`).

7. **Proyección Segura sin Secretos ni Datos Clínicos Crudos (RF-PSY-04, RNF-SEC-01)**:
   - Verificado con `assertConsultResponseHasNoSecrets`: la respuesta proyectada omite material criptográfico (`token`, `tokenHash`, `ciphertext`, `keyId`, `nonce`, `tag`) y excluye diagnósticos o puntajes clínicos brutos (`phq9_total`, respuestas individuales).
   - Incluye el aviso canónico de confidencialidad legal (`PROFESSIONAL_QR_CONSULT_WARNING_NOTICE`, Ley N° 30947).

8. **Auditoría Append-Only (RF-PSY-01/CA-03)**:
   - Se emite el evento `AuditAction.QR_PASS_CONSULTED` con `actorId`, `actorRole: PSYCHOLOGIST`, `outcome: SUCCESS`, `entityType: "QrPass"`.

---

## 2. Artefactos Modificados y Creados

1. `packages/contracts/src/professional.ts`:
   - Agregada constante `PROFESSIONAL_QR_CONSULT_WARNING_NOTICE`.
   - DTOs `ConsultQrPassDto` y `ProfessionalQrPassConsultResponseDto`.
   - Validadores de dominio `assertCanConsultQrPass` y `assertConsultResponseHasNoSecrets`.
2. `packages/contracts/src/professional.spec.ts`:
   - 9 nuevas pruebas unitarias cubriendo vinculación atómica, rechazo a distintos psicólogos, reapertura del mismo psicólogo, detección de pases revocados/expirados y ausencia de secretos en la respuesta.
3. `apps/api/src/professional/dto/professional.dto.ts`:
   - Esquema Zod `consultQrPassDtoSchema` y tipo inferido `ConsultQrPassDto`.
4. `apps/api/src/professional/professional.service.ts`:
   - Método `consultPass(psychologistId, dto, now)` implementando búsqueda por token hash, validación de dominio, enlace atómico transaccional, resolución de concurrencia y auditoría.
5. `apps/api/src/professional/professional.controller.ts`:
   - Endpoint `POST /professional/qr-passes/consult` protegido por rol `PSYCHOLOGIST`, con validación de body mediante `ZodValidationPipe(consultQrPassDtoSchema)`.
6. `apps/api/src/professional/professional.service.spec.ts`:
   - 7 nuevas pruebas unitarias cubriendo primer enlace exitoso, reapertura sin mutación, bloqueo a segundo psicólogo (403), carrera concurrente (403), pase revocado (410), pase expirado (410), pase inexistente (404).
7. `apps/api/src/professional/professional.controller.spec.ts`:
   - 1 nueva prueba unitaria verificando delegación del endpoint `POST /professional/qr-passes/consult`.
8. `apps/api/src/professional/index.ts`:
   - Export de DTOs profesionales.

---

## 3. Métricas de Pruebas (Preferencia #451)

- **Pruebas anteriores del monorepo**: 919 pruebas pasando (0 fallos).
- **Nuevas pruebas añadidas**: 17 pruebas (9 en contracts + 8 en api).
- **Total acumulado del monorepo**: 936 pruebas pasando (0 fallos).
- **Resultado pass/fail**: 936/936 pasando (0 fallos).
- **Typecheck**: 100% limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
- **Límites arquitectónicos**: 100% verificado (`node scripts/check-boundaries.mjs` OK).
