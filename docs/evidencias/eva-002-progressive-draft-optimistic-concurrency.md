# Evidencia de Implementación: CM-EVA-002 — Guardar borrador progresivo y concurrencia optimista

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-EVA-002` |
| **Título** | Guardar borrador progresivo y concurrencia optimista |
| **Bloque / Sub-bloque** | F3 — Evaluaciones e Instrumentos Clínicos / Persistencia Progresiva y Concurrencia Optimista |
| **Criterios Clave** | RF-EVAL-01/CA-03, RF-EVAL-05/CA-01..03, RF-CRISIS-01/CA-01, HU-EVAL-03/CA-01..02, S2, DEC-P02, Ley N° 30947 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el flujo progresivo de guardado y reanudación de borradores de evaluación con control estricto de concurrencia optimista y detección temprana de señales críticas:

1. **Contratos Puros y Concurrencia Optimista (`packages/contracts/src/assessment.ts`):**
   - Interfaz `AssessmentAnswerInputDto`: Especifica el formato de entrada de una respuesta parcial (`instrumentCode`, `itemCode`, `numericValue`, `textValue`, `isPreferNotToAnswer`).
   - Interfaz `SaveAssessmentDraftDto`: Payload para la actualización de borrador conteniendo `expectedRevision` y la lista de respuestas parciales `answers`.
   - Propiedad `criticalSignalDetected?: boolean` en `AssessmentDraftDto` para alertar al cliente sin interrumpir el borrador ni emitir diagnósticos clínicos no autorizados.
   - Función pura `validateOptimisticRevision`: Compara la versión actual con la esperada; en caso de desajuste retorna error formal referenciando `RF-EVAL-05/CA-02`.

2. **Validación de Entrada (`apps/api/src/assessment/dto/assessment.dto.ts`):**
   - Esquemas Zod `saveAssessmentAnswerItemSchema` y `saveAssessmentDraftDtoSchema`:
     * Obliga a que `expectedRevision >= 1`.
     * Valida que cada respuesta incluya una opción válida (rango entero Likert `[0..3]`, texto no vacío o marca explícita `isPreferNotToAnswer`).
     * Exige array de respuestas no vacío (`min(1)`).

3. **Lógica de Negocio y Control de Ciclo de Vida (`apps/api/src/assessment/assessment.service.ts`):**
   - Método `saveDraft(userId, draftId, dto)`:
     * **Verificación de existencia y Anti-IDOR (`RNF-SEC-04`):** Retorna `404 Not Found` si no existe o `403 Forbidden` (`OWNERSHIP_VIOLATION_IDOR`) si el borrador pertenece a otro usuario.
     * **Validación de estado:** Exige `status === AssessmentStatus.DRAFT` (409 Conflict si la evaluación ya no es un borrador).
     * **Concurrencia optimista (`RF-EVAL-05/CA-02`, `S2`):** Si `assessment.revision !== dto.expectedRevision`, responde con `409 Conflict` (`OPTIMISTIC_CONCURRENCY_CONFLICT`), protegiendo contra sobreescrituras en sesiones concurrentes o pestañas desactualizadas.
     * **Persistencia progresiva acumulativa:** Ejecuta `upsert` en `AssessmentAnswer` por `(assessmentId, itemCode)`. Conserva intactas las respuestas previas no enviadas en el parche actual (`HU-EVAL-03`).
     * **Incremento atómico de versión:** Incrementa `revision` (`revision = draft.revision + 1`).
     * **Inmutabilidad de versiones fijadas:** Mantiene intactos los vínculos `AssessmentInstrument` fijados al inicio (`RF-RULE-07`).
     * **Aislamiento clínico de borrador (`RF-EVAL-01/CA-03`):** No genera registros en `AssessmentResult`, ni puntuaciones definitivas ni pases QR.
     * **Detección temprana de señal crítica (`DEC-P02`, `RF-CRISIS-01/CA-01`):** Evalúa determinísticamente las respuestas estructuradas (ítem `phq9_9 > 0`) mediante `detectStructuredCriticalSignal(..., true)`. Si se detecta, emite evento de auditoría `CRITICAL_SIGNAL_DETECTED` con `isPartialDraft: true` y marca `criticalSignalDetected: true` en el DTO sin bloquear el guardado ni emitir score patologizante prematuro.
     * **Auditoría:** Registra `ASSESSMENT_DRAFT_UPDATED` con número de ítems modificados y revisión previa/nueva.

4. **Endpoint API (`apps/api/src/assessment/assessment.controller.ts`):**
   - `PATCH /assessments/drafts/:id`: Endpoint autenticado y validado mediante `ZodValidationPipe`, devolviendo HTTP 200 OK con el `AssessmentDraftDto` actualizado.

---

## 3. Matriz de Cumplimiento de Criterios

| Criterio | Exigencia | Implementación y Verificación |
| :--- | :--- | :--- |
| **RF-EVAL-01/CA-03** | Abandono y reanudación sin procesar resultado prematuro | Las respuestas parciales se acumulan en `AssessmentAnswer`; el borrador permanece en `DRAFT` sin resultados finales. |
| **RF-EVAL-05/CA-01** | Guardado progresivo automático o manual de respuestas | `PATCH /assessments/drafts/:id` realiza upsert de ítems sin alterar respuestas no modificadas. |
| **RF-EVAL-05/CA-02** | Concurrencia optimista: rechazar si revisión enviada no coincide | `validateOptimisticRevision` lanza `409 Conflict` (`OPTIMISTIC_CONCURRENCY_CONFLICT`) si `expectedRevision !== revision`. |
| **RF-EVAL-05/CA-03** | Preservar respuestas previas y versiones fijadas al retomar | Comprobado en prueba de integración (las respuestas anteriores se preservan al actualizar otros ítems). |
| **RF-CRISIS-01/CA-01** | Detección determinista estructurada de señal crítica en borrador | Ítem `phq9_9 > 0` activa `CRITICAL_SIGNAL_DETECTED` y alerta temprana sin calcular puntaje final. |
| **HU-EVAL-03/CA-01..02** | Estudiante puede pausar y retomar conservando sus avances | `GET /assessments/drafts/:id` y `PATCH` devuelven el estado acumulado y la revisión vigente. |
| **RNF-SEC-04** | Protección Anti-IDOR en guardado de borradores | Intento de `PATCH` por usuario ajeno retorna `403 Forbidden`. |

---

## 4. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas en F3** | **19** | 11 en contracts (`assessment.spec.ts`), 8 en API (`assessment-draft.api.spec.ts`) |
| **Pruebas nuevas (CM-EVA-002)** | **11** | 2 en contracts (`assessment.spec.ts`), 9 en API (`assessment-draft.api.spec.ts`) |
| **Total en F3 acumulado** | **30** | 13 en contracts, 17 en API integración |
| **Total Monorepo activo** | **796** | 196 en contracts + 600 en API (+12 skipped en API = 808 total) |
| **Resultado** | **100% PASS** | 0 fallos, 0 errores en suites focalizadas y typecheck limpio |

---

## 5. Archivos Creados / Modificados

- `packages/contracts/src/assessment.ts`: Interfaces `AssessmentAnswerInputDto`, `SaveAssessmentDraftDto`, campo `criticalSignalDetected` en `AssessmentDraftDto`, y función `validateOptimisticRevision`.
- `packages/contracts/src/assessment.spec.ts`: Pruebas unitarias de concurrencia optimista y mensajes de error 409.
- `packages/contracts/src/crisis.ts`: Ajuste de seguridad de tipos para acceso indizado de contactos en array.
- `apps/api/src/assessment/dto/assessment.dto.ts`: Esquemas Zod `saveAssessmentAnswerItemSchema` y `saveAssessmentDraftDtoSchema`.
- `apps/api/src/assessment/assessment.service.ts`: Implementación de `saveDraft` con control de concurrencia optimista, upsert de respuestas, auditoría y detección de señal crítica.
- `apps/api/src/assessment/assessment.controller.ts`: Endpoint `PATCH /assessments/drafts/:id`.
- `apps/api/test/assessment-draft.api.spec.ts`: 9 nuevas pruebas de integración API cubriendo autenticación, Anti-IDOR, guardado progresivo, preservación de ítems, detección de señal crítica y conflicto 409.
- `apps/api/src/crisis/crisis-protocol.service.ts`: Limpieza preventiva de parámetros no utilizados.
- `apps/api/src/crisis/crisis-interception.service.ts`: Limpieza preventiva de importación no utilizada.
- `docs/evidencias/eva-002-progressive-draft-optimistic-concurrency.md`: Este documento de evidencia.

---

## 6. Risk Assessment

`Risk: item 4 (Concurrency: locks, races, async ordering)` — Se implementó el control de concurrencia optimista mediante el campo `revision` en `Assessment`. El mecanismo compara `expectedRevision` frente a la versión en base de datos antes de aplicar el lote de cambios y aborta atómicamente con `409 Conflict` ante cualquier colisión, previniendo sobrescrituras accidentales causadas por múltiples dispositivos o retrasos de red.
