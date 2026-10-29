# CM-QRP-001 — Evidencia: Modelar pase QR, previsualizaciones y proyección congelada

**Tarea**: CM-QRP-001  
**Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)  
**Branch**: `feature/f5-preparation-sheet-qr-pass`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En estricto cumplimiento de la especificación **S2** (RF-QR-02, RF-QR-03, HU-QR-03, RNF-SEC-03) y los contratos consolidados de arquitectura (DOC-22 §110-125), se implementó el modelado completo de datos y servicios para **previsualizaciones voluntarias** (`qr_pass_previews`) y **pases QR** (`qr_passes`).

1. **Aislamiento Categórico de Tokens en Previsualizaciones (S2)**:
   - La previsualización no tiene token: `token`, `tokenHash`, `ciphertext`, `nonce`, `keyId`, `tag` y secretos quedan terminantemente prohibidos en `QrPassPreview`.
   - Se implementó el validador puro `assertPreviewHasNoToken()` que inspecciona recursivamente los campos del preview y rechaza intentos de contaminación de credenciales.
   - La previsualización NO es un estado del pase QR; es una entidad previa e independiente.

2. **Proyección Congelada Inmutable y Minimización (RNF-SEC-03, S2)**:
   - La previsualización persiste una instantánea congelada (`projection` en formato JSON) calculada al momento de su creación.
   - **Garantía anti-reconstrucción**: la vista del profesional o del pase emitido consulta la proyección congelada persistida, nunca reconstruida en caliente desde la ficha actual del estudiante. Modificaciones posteriores a la ficha no alteran pases ni previews emitidos.
   - Función `computeProjectionHash()` genera un hash SHA-256 canónico determinista e independiente del orden de atributos para certificar la inmutabilidad (`assertProjectionIntegrity()`).
   - Función `assertProjectionDoesNotContainRawScoresOrAnswers()` garantiza que la proyección jamás contenga puntajes psicométricos crudos (`phq9_total`, `gad7_total`), respuestas a reactivos individuales ni diagnósticos clínicos.

3. **Restricciones Relacionales, Unicidad y Transacciones con Rollback Real (S2, S5)**:
   - Clave única `uq_qr_passes_preview_id`: una previsualización solo puede dar origen a un único pase (`previewId` es `@unique`).
   - Clave única `uq_qr_passes_token_hash`: integridad y unicidad del hash de lookup profesional.
   - Enlace relacional estricto con `User` (`userId`), `PreparationSheet` y `Assessment` (`onDelete: SetNull` para preservar la proyección histórica aunque se alteren las fuentes).
   - Atomicidad con rollback real: la emisión (`issuePassFromPreview`) se ejecuta dentro de `$transaction(async (tx) => { ... })`. Si la creación del pase falla (por ejemplo colisión o error simulado), la transacción revierte por completo: la previsualización no se marca consumida (`consumedAt` permanece `null`) y no se genera ningún registro parcial huérfano.

4. **Ciclo de Vida y Expiración Estricta (DOC-22 §110, §123)**:
   - Previsualización: expira estrictamente a los 10 minutos (`QR_PREVIEW_EXPIRY_MINUTES = 10`). Si `now >= expiresAt`, se deniega la emisión arrojando `409 ConflictException` (`PREVIEW_EXPIRED`).
   - Pase QR: vigencia fijada por defecto en 7 días calendario (`QR_PASS_DEFAULT_VALIDITY_DAYS = 7`, DEC-P01).
   - Máquina de estados formal: `ACTIVE` -> `CONSULTED`, `REVOKED`, `EXPIRED`. Estados `REVOKED` y `EXPIRED` son terminales (nunca regresan a `ACTIVE` ni se enmascara una revocación).

5. **Salvaguarda Anti-IDOR Estricta**:
   - `StudentB` denegado con `403 Forbidden` al intentar consultar previsualizaciones, emitir pases o inspeccionar pases de `StudentA`.
   - Consulta pública de detalle de pase (`getPass`) omite deliberadamente `ciphertext`, `tokenHash`, `keyId`, `nonce` y `tag` en el DTO de respuesta.

---

## 2. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/qr-pass.ts` | Nuevo | Contratos puros, enums (`QrPassStatus`, `QrShareableField`), constantes de vigencia, DTOs, validadores (`assertPreviewHasNoToken`, `assertProjectionDoesNotContainRawScoresOrAnswers`, `assertShareableFieldsSelection`, `computeProjectionHash`, `assertProjectionIntegrity`, `assertValidQrPassTransition`, `isQrPreviewExpired`, `isQrPassExpired`). |
| `packages/contracts/src/qr-pass.spec.ts` | Nuevo | 20 pruebas unitarias de contratos puros (aislamiento de token, minimización, hash determinista, transiciones de estado, vigencias). |
| `packages/contracts/src/index.ts` | Modificado | Exportación canónica de `qr-pass.ts` manteniendo compatibilidad de exports. |
| `prisma/schema.prisma` | Modificado | Modelos `QrPassPreview` y `QrPass` con restricciones FK, unicidad e índices, y relaciones en `User`, `PreparationSheet` y `Assessment`. |
| `apps/api/src/qr/dto/qr-pass.dto.ts` | Nuevo | Esquemas Zod tipados para creación de previsualización y confirmación de emisión. |
| `apps/api/src/qr/qr-pass.service.ts` | Nuevo | Servicio NestJS para previsualizaciones, emisión transaccional con rollback, comprobación de integridad y Anti-IDOR. |
| `apps/api/src/qr/qr-pass.service.spec.ts` | Nuevo | 14 pruebas unitarias de servicio, rollback transaccional, expiración y Anti-IDOR. |
| `apps/api/src/qr/qr.module.ts` | Modificado | Registro de `QrPassService` en providers y exports. |
| `apps/api/src/qr/index.ts` | Modificado | Exportación de `QrPassService` y DTOs de pase QR. |

---

## 3. Criterios de Aceptación y Verificación

| Criterio | Estado | Evidencia |
|---|---|---|
| **S2 / RF-QR-02** (Preview no tiene token) | ✅ VERIFICADO | Test `assertPreviewHasNoToken` y tests de servicio confirman que el preview no almacena ni expone tokens. |
| **S2 / RF-QR-03** (Proyección congelada no reconstruida) | ✅ VERIFICADO | Persistencia en `projection` JSON con hash SHA-256 verificado en `getPreview` y `issuePassFromPreview`. |
| **S2 / RNF-SEC-03** (No puntajes crudos en proyección) | ✅ VERIFICADO | Test `rechaza categóricamente proyecciones contaminadas con puntajes crudos de PHQ o GAD`. |
| **S2 / S5** (Rollback transaccional real) | ✅ VERIFICADO | Test `rollback real: si la creación del pase falla, la transacción no persiste pase ni consume preview`. |
| **S2 / S5** (Preview única y no duplicable) | ✅ VERIFICADO | Test `rechaza si la previsualización ya fue consumida previamente (409 ConflictException)`. |
| **S2 / S6** (Expiración estricta de preview 10 min) | ✅ VERIFICADO | Test `rechaza si la previsualización ha caducado (409 ConflictException)`. |
| **S2 / RNF-SEC-04** (Anti-IDOR estricto) | ✅ VERIFICADO | Tests `deniega acceso con 403 Forbidden a StudentB` en preview, emisión y consulta de pase. |

---

## 4. Métricas de Pruebas

Conforme a la preferencia de workspace #451:

| Métrica | Valor |
|---|---|
| **Pruebas previas (CM-FIC-001)** | 23 |
| **Pruebas nuevas de esta tarea (CM-QRP-001)** | 34 (20 en contracts + 14 en service) |
| **Total acumulado del bloque F5** | 57 |
| **Resultado de ejecución** | ✅ **57/57 PASARON (0 fallas)** |

---

## 5. Risk Assessment

`Risk: item 1 (data or irreversible effects)` — Se incorporaron los modelos `QrPassPreview` y `QrPass` en `prisma/schema.prisma` con claves foráneas referenciando `User`, `PreparationSheet` y `Assessment`, restricciones de unicidad en `previewId` y `tokenHash`, e índices optimizados por `userId` y `expiresAt`. Los cambios son aditivos y preservan la integridad de datos existentes.
