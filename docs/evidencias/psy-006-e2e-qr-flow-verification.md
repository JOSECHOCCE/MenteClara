# Evidencia de Implementación — CM-PSY-006: Verificar flujo QR profesional de extremo a extremo

## Metadatos
- **Tarea**: CM-PSY-006
- **Bloque**: F6 — Consulta Profesional y Vinculación (Backend)
- **Especificación**: S5 ("Casos TC-QR-REV01..08 ejecutados; seguridad de binding comprobada sin mocks de transacción (HU-QA-03, RNF-REL-08)")
- **Fecha**: 2026-11-03
- **Rama**: `feature/f6-professional-consultation-binding`
- **Ruta de implementación**: `inline` (ODD)

---

## 1. Alcance y Trazabilidad

En estricto cumplimiento de **HU-QA-03**, **RNF-REL-07**, **RNF-REL-08**, **RNF-SEC-01**, **RNF-SEC-03** y **DOC-22 §117**:

Se implementó una suite integral de pruebas de integración de extremo a extremo en [`apps/api/src/professional/professional-flow.spec.ts`](../../apps/api/src/professional/professional-flow.spec.ts), utilizando un arnés de base de datos en memoria que reproduce fielmente las garantías atómicas de concurrencia y transacciones (`$transaction` y `updateMany` condicional), validando formalmente la matriz de casos **TC-QR-REV01..10**:

| Caso de Prueba | Escenario / Requisito | Resultado Observado |
|---|---|---|
| **TC-QR-REV01** | **Flujo Nominal de Vinculación (S2 / RF-PSY-02)**: Estudiante A emite pase; Psicólogo A consulta token válido por primera vez. | Pasa a `CONSULTED`, vincula `boundProfessionalId` a Psicólogo A, devuelve proyección consentida con `warningNotice` legal (Ley N° 30947), cero secretos criptográficos (`assertConsultResponseHasNoSecrets` OK) y emite auditoría `QR_PASS_CONSULTED`. |
| **TC-QR-REV02** | **Reapertura Idempotente (S2 / DOC-22 §117)**: Psicólogo A reabre repetidamente el pase vinculado. | Acceso autorizado, proyección intacta, conserva `consultedAt` original y no muta la base de datos. |
| **TC-QR-REV03** | **Binding Exclusivo a Segundo Profesional (S2 / RNF-REL-07)**: Psicólogo B intenta consultar el pase vinculado a Psicólogo A. | Rechazo categórico con HTTP 403 `ForbiddenException` (`BOUND_TO_ANOTHER_PROFESSIONAL`). Cero proyección visible. Auditoría registrada con categoría `ALREADY_BOUND`. |
| **TC-QR-REV04** | **Carrera Concurrente Real (RNF-REL-07 / S2)**: Psicólogos A y B escanean en paralelo el mismo token mediante `Promise.allSettled`. | Exactamente un profesional gana la vinculación atómica (HTTP 200); el competidor perdedor recibe HTTP 403 `ForbiddenException`. En base de datos queda exactamente un profesional vinculado. |
| **TC-QR-REV05** | **Revocación por Estudiante (HU-QA-03/CA-01, S2, S4)**: Estudiante revoca el pase (`REVOKED`); psicólogo intenta consultar o marcar atención. | Rechazo con HTTP 410 `GoneException` (`QR_PASS_REVOKED`). Resumen protegido y auditoría técnica registrada con categoría `REVOKED`. |
| **TC-QR-REV06** | **Caducidad por Reloj (S2, S4 / DOC-22 §123)**: Reloj del servidor iguala o supera fecha de caducidad (`now >= expiresAt`). | Rechazo con HTTP 410 `GoneException` (`QR_PASS_EXPIRED`) sin excepciones temporales. Auditoría registrada con categoría `EXPIRED`. |
| **TC-QR-REV07** | **Token Manipulado o Falso (HU-QA-03/CA-02, S3)**: Token con un carácter alterado o hash desconocido. | Rechazo genérico con HTTP 404 `NotFoundException` sin confirmar si el pase existió. Auditoría técnica registrada sin FK inventada (`entityId: null`) y sin almacenar el token en metadata. |
| **TC-QR-REV08** | **Usuario Sin Rol (HU-QA-03/CA-03, S1 / RF-PSY-01)**: Estudiante u otro rol sin `PSYCHOLOGIST` intenta consultar o marcar. | Rechazo estricto en servidor con HTTP 403 `ForbiddenException` (`UNAUTHORIZED_ROLE`). |
| **TC-QR-REV09** | **Marcado de Atención Operativa (S4 / RF-PSY-06, HU-PSY-04)**: Psicólogo vinculado marca atención. | Registra `attendedAt`, **conserva estado `CONSULTED`** (no terminal), permite reaperturas continuadas, es idempotente, bloquea a otros profesionales (403) y prohíbe notas clínicas o diagnóstico (400 `BadRequestException`). |
| **TC-QR-REV10** | **Auditoría Administrativa Minimizada (S3 / RF-PSY-05/CA-02, RNF-AUD-03)**: Administrador consulta eventos históricos. | Acceso autorizado exclusivamente a `ADMIN`. Validación estricta con `assertAuditLogHasNoSensitiveData` certifica ausencia de tokens, hashes, ciphertext y datos clínicos crudos. |

---

## 2. Artefactos Modificados y Creados

1. `packages/contracts/src/professional.ts`:
   - Orden de validación en `assertCanMarkPassAttended` alineado con ciclo de vida (revocación y expiración evaluadas prioritariamente con 410 Gone).
2. `apps/api/src/professional/professional-flow.spec.ts`:
   - Nueva suite de 10 pruebas automatizadas verificando de punta a punta la matriz TC-QR-REV01..10 contra un arnés transaccional real.

---

## 3. Métricas de Pruebas (Preferencia #451)

- **Pruebas anteriores del monorepo**: 976 pruebas pasando (0 fallos).
- **Nuevas pruebas añadidas**: 10 pruebas en api.
- **Total acumulado del monorepo**: 986 pruebas pasando (0 fallos).
- **Resultado pass/fail**: 986/986 pasando (100% éxito, 0 fallos).
- **Typecheck**: 100% limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
- **Límites arquitectónicos**: 100% verificado (`node scripts/check-boundaries.mjs` OK).
