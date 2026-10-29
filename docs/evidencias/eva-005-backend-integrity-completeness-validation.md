# Evidencia de Implementación: CM-EVA-005 — Validar integridad y completitud en backend

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-EVA-005` |
| **Título** | Validar integridad y completitud en backend |
| **Bloque / Sub-bloque** | F3 — Evaluaciones e Instrumentos Clínicos / Validación de Integridad y Completitud |
| **Criterios Clave** | RF-EVAL-06/CA-01..03, HU-EVAL-02, S4, RNF-SEC-04, Ley N° 30947 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el motor de validación de integridad y completitud multi-instrumento en backend para evaluaciones psicométricas estructuradas:

1. **Contratos Puros de Integridad y Completitud (`packages/contracts/src/assessment.ts`):**
   - Interfaz `InstrumentCompletenessStatusDto`: Desglose estructurado por instrumento (`instrumentCode`, `totalRequired`, `answeredCount`, `missingItemCodes`, `isComplete`, `optOutCount`).
   - Interfaz `AssessmentIntegrityValidationResultDto`: Resultado consolidado con `isComplete`, `canSubmit`, desglose de instrumentos, `missingRequiredItems`, `invalidItems`, bandera `hasComplementaryOptOut` y mensaje institucional explicativo.
   - Función pura `validateAssessmentDraftIntegrity`:
     * Evalúa completitud de cada instrumento fijado en el borrador.
     * Identifica ítems faltantes obligatorios en instrumentos estándar como PHQ-9 (9 ítems) y GAD-7 (7 ítems) (`RF-EVAL-06/CA-01`).
     * Realiza verificación matemática estricta de rangos Likert continuos [0..3] y tipos enteros (`RF-EVAL-06/CA-03`). Respuestas fuera de rango o decimales se registran en `invalidItems` e invalidan `canSubmit`.
     * **Tratamiento de preguntas complementarias (`S4`, `HU-EVAL-02`):** Permite que ítems complementarios marcados como "Prefiero no responder" (`isPreferNotToAnswer: true`) o no respondidos no bloqueen `canSubmit` ni la completitud general de la evaluación.

2. **Lógica de Servicio en NestJS (`apps/api/src/assessment/assessment.service.ts`):**
   - Método `validateDraftIntegrity(userId, draftId)`:
     * **Salvaguarda Anti-IDOR (`RNF-SEC-04`):** Valida que el borrador pertenezca al usuario solicitante (`403 Forbidden` si no coincide, `404 Not Found` si no existe).
     * Mapea respuestas actuales y resuelve los ítems requeridos de cada instrumento vinculado (`PHQ9`, `GAD7`, `COMPLEMENTARY`) a partir de las definiciones canónicas formales.
     * Ejecuta `validateAssessmentDraftIntegrity` y retorna el diagnóstico completo del borrador.

3. **Endpoint API (`apps/api/src/assessment/assessment.controller.ts`):**
   - `GET /assessments/drafts/:id/validation`: Endpoint de solo lectura, autenticado y protegido contra accesos indebidos, que expone el estado de validación en tiempo real.

---

## 3. Matriz de Cumplimiento de Criterios

| Criterio | Exigencia | Implementación y Verificación |
| :--- | :--- | :--- |
| **RF-EVAL-06/CA-01** | No calcular si faltan respuestas obligatorias | `validateAssessmentDraftIntegrity` marca `isComplete: false` y `canSubmit: false`, listando cada ítem faltante. |
| **RF-EVAL-06/CA-02** | Validación de completitud a nivel de backend | Endpoint `GET /assessments/drafts/:id/validation` evalúa la totalidad del borrador antes del envío final. |
| **RF-EVAL-06/CA-03** | No permitir valores fuera de rango | Respuestas numéricas con valores fuera de [0..3] o decimales invalidan `canSubmit` e identifican el error exacto. |
| **HU-EVAL-02** | Opción voluntaria de "Prefiero no responder" sin bloqueo | Ítems marcados con `isPreferNotToAnswer: true` en preguntas complementarias no bloquean la evaluación. |
| **S4** | Rangos y obligatoriedad respetados; opt-out complementario no bloquea | Verificado exhaustivamente con pruebas unitarias y de integración API. |
| **RNF-SEC-04** | Protección Anti-IDOR en endpoint de validación | Consultas sin sesión retornan 401 y consultas de usuario ajeno retornan 403 Forbidden. |

---

## 4. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas en F3** | **41** | 16 en contracts (`assessment.spec.ts`), 25 en API (`assessment-draft.api.spec.ts`) |
| **Pruebas nuevas (CM-EVA-005)** | **10** | 4 en contracts (`assessment.spec.ts`), 6 en API (`assessment-draft.api.spec.ts`) |
| **Total en F3 acumulado** | **51** | 20 en contracts, 31 en API integración |
| **Total Monorepo activo** | **817** | 203 en contracts + 614 en API (+12 skipped en API = 829 total) |
| **Resultado** | **100% PASS** | 0 fallos, 0 errores en suites focalizadas y typecheck limpio |

---

## 5. Archivos Creados / Modificados

- `packages/contracts/src/assessment.ts`: Interfaces `InstrumentCompletenessStatusDto`, `AssessmentIntegrityValidationResultDto` y validador puro `validateAssessmentDraftIntegrity`.
- `packages/contracts/src/assessment.spec.ts`: 4 nuevas pruebas unitarias para validación de completitud obligatoria, detección de valores fuera de rango, y tratamiento de *prefer-not-to-answer*.
- `apps/api/src/assessment/assessment.service.ts`: Método `validateDraftIntegrity` con mapeo de instrumentos canónicos y Anti-IDOR.
- `apps/api/src/assessment/assessment.controller.ts`: Endpoint `GET /assessments/drafts/:id/validation`.
- `apps/api/test/assessment-draft.api.spec.ts`: 6 pruebas de integración API cubriendo 401 sin sesión, 404 inexistente, 403 Anti-IDOR, diagnóstico de borrador incompleto, completitud total y opt-out en preguntas complementarias.
- `docs/evidencias/eva-005-backend-integrity-completeness-validation.md`: Este documento de evidencia.

---

## 6. Risk Assessment

`Risk: none` — La adición del motor de validación y endpoint `GET /assessments/drafts/:id/validation` es estrictamente aditiva, no modifica contratos previos ni esquemas de persistencia, y aplica lógica puramente determinista sin efectos secundarios en base de datos.
