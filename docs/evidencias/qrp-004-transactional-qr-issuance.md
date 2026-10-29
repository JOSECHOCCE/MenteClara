# CM-QRP-004 — Evidencia: Emitir pase QR transaccional con expiración y hash

**Tarea**: CM-QRP-004  
**Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)  
**Branch**: `feature/f5-preparation-sheet-qr-pass`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento estricto de la especificación **S5** (RF-QR-04, RF-QR-05, RNF-REL-05, HU-QR-04, HU-QR-07, CM-SEC-005, CM-IDN-011) y las decisiones consolidadas en DOC-22 §111, §123 y §125, se implementó el endpoint y servicio de **emisión transaccional atómica** para pases QR a partir de previsualizaciones confirmadas.

1. **Emisión Transaccional Atómica y Rollback Real (RNF-REL-05/CA-01, S5)**:
   - La confirmación mediante `POST /qr-passes` con `{ previewId, confirmed: true }` se ejecuta dentro de una transacción interactiva de Prisma (`$transaction`).
   - Si ocurre un fallo en cualquier punto de la persistencia (por ejemplo colisión de hash o error de BD), la transacción revierte íntegramente: la previsualización no se marca como consumida (`consumedAt` permanece `null`) y no se crea ningún pase parcial o huérfano.

2. **Detección de Previsualización Vieja u Obsoleta (409 Conflict / S5)**:
   - **Expiración temporal**: si `now >= expiresAt` (límite de 10 minutos superado), se rechaza con `409 ConflictException` (`PREVIEW_EXPIRED`).
   - **Desincronización de revisión (DOC-22 §123)**: si la ficha de preparación fuente incrementó su revisión tras crearse la vista previa (`currentSheet.revision !== preview.sourcePreparationSheetRevision`), se rechaza con `409 ConflictException` (`PREVIEW_STALE`), impidiendo que el estudiante emita un pase basado en una vista previa desactualizada.
   - Validador puro en contratos: `assertPreviewNotStale()`.

3. **Consumo Único, No Duplicación y Conservación de Expiración en Reintentos (S5)**:
   - Una previsualización no puede generar múltiples pases distintos.
   - Si el estudiante reintenta sobre una previsualización ya consumida (`consumedAt !== null`), el sistema recupera el pase existente, descifra el token con AES-256-GCM para el estudiante y lo retorna con `idempotentReplay: true`.
   - **Reintento no reinicia expiración**: el pase retornado conserva estrictamente su fecha de caducidad original (`expiresAt` fijada en la primera emisión, 7 días desde el momento de emisión inicial).

4. **Vigencia Estricta del Pase QR (DEC-P01, DOC-22 §123)**:
   - La vigencia se calcula a partir de `now + QR_PASS_DEFAULT_VALIDITY_DAYS * 24 * 60 * 60 * 1000`.
   - Constante en contratos: `QR_PASS_VALIDITY_MINUTES = 10080` (7 días).

5. **Aislamiento Criptográfico y Anti-IDOR (RF-QR-04, RNF-SEC-04)**:
   - Generación de token opaco de 32 bytes y su hash SHA-256 para búsqueda indexada sin almacenar tokens en texto plano.
   - Cifrado simétrico AES-256-GCM con nonce único y auth tag.
   - Estricto Anti-IDOR: `StudentB` recibe `403 Forbidden` (`OWNERSHIP_VIOLATION_IDOR`) al intentar confirmar o recuperar pases desde una previsualización de `StudentA`.

---

## 2. Endpoints Implementados

| Método | Ruta | Rol Requerido | Descripción |
|---|---|---|---|
| `POST` | `/qr-passes` | `STUDENT` | Confirma la previsualización y emite el pase QR transaccional con expiración y hash (S5). |
| `POST` | `/qr-passes/previews` | `STUDENT` | Genera una previsualización voluntaria con proyección inmutable (S3). |
| `GET` | `/qr-passes/previews/:id` | `STUDENT` | Consulta previsualización propia con verificación de integridad y Anti-IDOR. |
| `GET` | `/qr-passes/:id` | `STUDENT` | Consulta detalle de pase propio sin exponer material criptográfico secreto. |

---

## 3. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/qr-pass.ts` | Modificado | Constante `QR_PASS_VALIDITY_MINUTES = 10080` y validador puro `assertPreviewNotStale`. |
| `packages/contracts/src/qr-pass.spec.ts` | Modificado | 4 nuevas pruebas unitarias para vigencia de 10080 minutos, preview expirada y preview stale por revisión. |
| `apps/api/src/qr/qr-pass.service.ts` | Modificado | Método `confirmPass` con inyección de `QrCryptoService`, validación de `PREVIEW_STALE`/`PREVIEW_EXPIRED`, reintento idempotente que no reinicia expiración y transacción atómica. |
| `apps/api/src/qr/qr-pass.service.spec.ts` | Modificado | 6 nuevas pruebas unitarias para emisión atómica, preview vieja 409, stale 409, reintento sin reinicio de expiración, rollback real y Anti-IDOR. |
| `apps/api/src/qr/qr-pass.controller.ts` | Modificado | Endpoint `POST /qr-passes` validado con `confirmQrPassDtoSchema`. |
| `apps/api/src/qr/qr-pass.controller.spec.ts` | Modificado | 1 nueva prueba unitaria para delegación de confirmación en controlador. |

---

## 4. Criterios de Aceptación y Verificación

| Criterio | Estado | Evidencia |
|---|---|---|
| **S5 / DOC-22 §123** (Preview vieja 409 PREVIEW_EXPIRED) | ✅ VERIFICADO | Test `rechaza si la preview es vieja por superar los 10 minutos (409 ConflictException)`. |
| **S5 / DOC-22 §123** (Preview desincronizada 409 PREVIEW_STALE) | ✅ VERIFICADO | Test `rechaza si la preview es obsoleta por modificación posterior de la ficha (409 PREVIEW_STALE)`. |
| **S5** (Consumida no duplicada) | ✅ VERIFICADO | Test `reintento idempotente de preview ya consumida no duplica pase en base de datos`. |
| **S5** (Reintento no reinicia expiración) | ✅ VERIFICADO | Test verifica que `result.expiresAt` conserva la fecha original de emisión de 7 días. |
| **S5 / RNF-REL-05** (Rollback transaccional real) | ✅ VERIFICADO | Test `rollback real: si ocurre un fallo al crear el pase, la transacción revierte y no deja pase parcial ni preview consumida`. |
| **S5 / RNF-SEC-04** (Anti-IDOR estricto) | ✅ VERIFICADO | Test `deniega con 403 Forbidden a StudentB que intenta confirmar la previsualización de StudentA`. |

---

## 5. Métricas de Pruebas

Conforme a la preferencia de workspace #451:

| Métrica | Valor |
|---|---|
| **Pruebas previas (CM-FIC-001 + CM-QRP-001 + CM-QRP-002 + CM-QRP-003)** | 88 |
| **Pruebas nuevas de esta tarea (CM-QRP-004)** | 11 (4 en contracts + 6 en service + 1 en controller) |
| **Total acumulado del bloque F5** | 99 |
| **Resultado de ejecución** | ✅ **99/99 PASARON (0 fallas)** |

---

## 6. Risk Assessment

`Risk: item 1 (data or irreversible effects: transacción interactiva que muta consumedAt en qr_pass_previews e inserta en qr_passes con unicidad de tokenHash y previewId)`
