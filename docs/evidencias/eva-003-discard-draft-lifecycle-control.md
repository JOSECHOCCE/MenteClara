# Evidencia de Implementación: CM-EVA-003 — Descartar borrador y control de ciclo de vida

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-EVA-003` |
| **Título** | Descartar borrador y control de ciclo de vida |
| **Bloque / Sub-bloque** | F3 — Evaluaciones e Instrumentos Clínicos / Descarte y Ciclo de Vida |
| **Criterios Clave** | RF-EVAL-08, HU-EVAL-04, S3, RNF-SEC-04, RNF-AUD-01, Ley N° 30947 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el ciclo de vida de descarte de borradores de evaluación con control de estados, salvaguardas Anti-IDOR y auditoría inmutable:

1. **Contratos Puros de Ciclo de Vida (`packages/contracts/src/assessment.ts`):**
   - Interfaz `DiscardAssessmentResponseDto`: Payload de respuesta conteniendo `id`, `status: AssessmentStatus.DISCARDED`, `discardedAt` y mensaje confirmatorio.
   - Propiedad `discardedAt?: Date | string` en `AssessmentDraftDto`.
   - Función pura `canDiscardAssessment(currentStatus)`: Valida exhaustivamente si la evaluación puede descartarse (`RF-EVAL-08`, `S3`).
     * Permite descarte únicamente si `status === DRAFT`.
     * Retorna error formal si ya fue descartada previamente (`DISCARDED`).
     * Bloquea el descarte de evaluaciones ya procesadas (`PROCESSED`), enviadas (`SUBMITTED`) o derivadas a crisis (`CRISIS_ROUTED`), citando la regla canónica `S3`.

2. **Lógica de Servicio en NestJS (`apps/api/src/assessment/assessment.service.ts`):**
   - Método `discardDraft(userId, draftId)`:
     * **Búsqueda y Anti-IDOR (`RNF-SEC-04`, `HU-EVAL-04`):** Retorna `404 Not Found` si el borrador no existe o `403 Forbidden` (`OWNERSHIP_VIOLATION_IDOR`) si el estudiante solicitante no es el dueño de la evaluación.
     * **Validación de estado (`S3`):** Lanza `409 Conflict` (`INVALID_ASSESSMENT_STATUS`) si la evaluación está en estado `PROCESSED`, `SUBMITTED`, `CRISIS_ROUTED` o ya `DISCARDED`.
     * **Actualización en persistencia:** Transiciona `status` a `DISCARDED` y registra `discardedAt: now` en `Assessment`.
     * **Auditoría inmutable (`RNF-AUD-01`):** Registra evento `ASSESSMENT_DRAFT_DISCARDED` con `previousStatus`, `discardedAt` y `revision`.
     * **Inmutabilidad y no aplicación de umbrales silenciosos (`S3`):** La evaluación descartada preserva sus instrumentos y versiones fijadas intactas en `AssessmentInstrument`, y bloquea futuros intentos de actualización de respuestas (`PATCH /assessments/drafts/:id` retorna `409 Conflict` por estado no `DRAFT`).
   - Ajuste en `getDraftById` y `saveDraft` para exponer `discardedAt`.

3. **Endpoint API (`apps/api/src/assessment/assessment.controller.ts`):**
   - `DELETE /assessments/drafts/:id`: Protegido por sesión, verificación CSRF y contexto de usuario autenticado (`@CurrentUser()`). Retorna HTTP 200 OK con el DTO `DiscardAssessmentResponseDto`.

---

## 3. Matriz de Cumplimiento de Criterios

| Criterio | Exigencia | Implementación y Verificación |
| :--- | :--- | :--- |
| **RF-EVAL-08** | Estudiante puede descartar borrador en progreso | Transición a `status: DISCARDED` y registro de timestamp `discardedAt`. |
| **HU-EVAL-04** | Solo el estudiante propietario puede descartar su borrador | Salvaguarda Anti-IDOR valida `assessment.userId === userId` (403 Forbidden para terceros). |
| **S3** | DELETE procesado falla; dueño borra draft; retirada no altera reglas | `canDiscardAssessment` rechaza con `409 Conflict` evaluaciones `PROCESSED`/`SUBMITTED`/`CRISIS_ROUTED`; `AssessmentInstrument` conserva inmutabilidad de versiones fijadas. |
| **RNF-SEC-04** | Restricción de acceso y control de propiedad | Pruebas de integración verifican 401 sin sesión y 403 ante usuario no propietario. |
| **RNF-AUD-01** | Trazabilidad inmutable de descarte | `AuditService` registra `ASSESSMENT_DRAFT_DISCARDED` con metadatos de auditoría institucional. |

---

## 4. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas en F3** | **30** | 13 en contracts (`assessment.spec.ts`), 17 en API (`assessment-draft.api.spec.ts`) |
| **Pruebas nuevas (CM-EVA-003)** | **11** | 3 en contracts (`assessment.spec.ts`), 8 en API (`assessment-draft.api.spec.ts`) |
| **Total en F3 acumulado** | **41** | 16 en contracts, 25 en API integración |
| **Total Monorepo activo** | **807** | 199 en contracts + 608 en API (+12 skipped en API = 819 total) |
| **Resultado** | **100% PASS** | 0 fallos, 0 errores en suites focalizadas y typecheck limpio |

---

## 5. Archivos Creados / Modificados

- `packages/contracts/src/assessment.ts`: Interfaz `DiscardAssessmentResponseDto`, campo `discardedAt` en `AssessmentDraftDto` y validador `canDiscardAssessment`.
- `packages/contracts/src/assessment.spec.ts`: 3 pruebas unitarias para `canDiscardAssessment` cubriendo descarte válido, descarte previo repetido y rechazo estricto de evaluaciones `PROCESSED`/`SUBMITTED`/`CRISIS_ROUTED`.
- `apps/api/src/assessment/assessment.service.ts`: Método `discardDraft`, exposición de `discardedAt` y registro de auditoría.
- `apps/api/src/assessment/assessment.controller.ts`: Endpoint `DELETE /assessments/drafts/:id`.
- `apps/api/test/assessment-draft.api.spec.ts`: 8 pruebas de integración API cubriendo 401 sin sesión, 404 inexistente, 403 Anti-IDOR, 409 procesado, 200 descarte exitoso, 409 descarte repetido, 409 intento de PATCH posterior y consulta de borrador descartado.
- `docs/evidencias/eva-003-discard-draft-lifecycle-control.md`: Este documento de evidencia.

---

## 6. Risk Assessment

`Risk: item 1 (Data or irreversible effects)` — Se implementó la operación de descarte (`DELETE /assessments/drafts/:id`). El diseño optó por soft-delete clínico (`status = DISCARDED` con timestamp `discardedAt`), preservando la integridad referencial y la trazabilidad de auditoría de salud mental requerida por la Ley N° 30947, al tiempo que impide mutaciones o cálculos clínicos posteriores sobre borradores retirados.
