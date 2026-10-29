# Evidencia de Implementación: CM-EVA-006 — Procesar envío completo con prioridad de crisis

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-EVA-006` |
| **Título** | Procesar envío completo con prioridad de crisis |
| **Bloque / Sub-bloque** | F3 — Evaluaciones e Instrumentos Clínicos / Procesamiento de Envío y Prioridad Ética |
| **Criterios Clave** | RF-EVAL-07, RF-RULE-04, RF-CRISIS-05, HU-EVAL-05, HU-CRISIS-01, S5, DEC-P02, RNF-SEC-04, Ley N° 30947 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el flujo de procesamiento final de evaluaciones psicométricas (`POST /assessments/drafts/:id/submit`), garantizando el cálculo determinista local, la prioridad ética infranqueable de crisis y el manejo de reintentos idempotentes:

1. **Contratos y DTOs (`packages/contracts/src/assessment.ts`):**
   - Interfaz `AssessmentResultItemDto`: Estructura tipada para resultados de cada instrumento (`instrumentCode`, `score`, `orientationLevel`, `ruleVersionApplied`, `explanationSnapshot`, `calculatedAt`).
   - Interfaz `AssessmentSubmissionResponseDto`: Contrato de respuesta 201 Created para evaluaciones procesadas con `status: PROCESSED`, resultados calculados, instrumentos fijados y disclaimer canónico.
   - Interfaz `CrisisRoutedSubmissionResponse`: Contrato de error 422 para derivaciones a crisis con `code: CRISIS_ROUTED`, `status: CRISIS_ROUTED` y `crisisGuidance: STATIC_HARD_FALLBACK_CRISIS_GUIDANCE`.

2. **Servicio de Evaluación (`apps/api/src/assessment/assessment.service.ts`):**
   - Método `submitDraft(userId, draftId)`:
     * **Salvaguarda Anti-IDOR (`RNF-SEC-04`):** Bloquea acceso con `403 Forbidden` si el usuario no es el dueño del borrador.
     * **Comprobación de Estado Descartado (`RF-EVAL-08`):** Rechaza con `409 Conflict` si el borrador fue descartado previamente.
     * **Idempotencia de Reintentos (`S5`):** Si la evaluación ya está en estado `PROCESSED`, retorna de forma determinista la respuesta previa sin duplicar registros en `assessment_results` ni alterar versiones fijadas. Si está en `CRISIS_ROUTED`, reitera el 422 con la guía de auxilio sin mutaciones.
     * **Validación de Integridad Obligatoria (`CM-EVA-005`, `RF-EVAL-06`, `S4`):** Si faltan respuestas requeridas, responde `422 Unprocessable Entity` (`ASSESSMENT_INCOMPLETE`) con el detalle de ítems faltantes.
     * **Prioridad Ética de Crisis Estructurada (`DEC-P02`, `RF-CRISIS-05`, `HU-CRISIS-01`, `S5`):** Evalúa si `phq9_9 > 0`. De detectarse señal crítica:
       - Transiciona la evaluación a `CRISIS_ROUTED`.
       - Registra auditoría inmutable (`CRITICAL_SIGNAL_DETECTED` y `ASSESSMENT_CRISIS_ROUTED`).
       - **Supresión de orientación diagnóstica ordinaria (`S5`):** Cero registros guardados en `assessment_results`.
       - Lanza `422 Unprocessable Entity` con `STATIC_HARD_FALLBACK_CRISIS_GUIDANCE` (canales de emergencia 113 Minsa, línea 100, Defensoría UNSCH).
     * **Cálculo Determinista Ordinario (`RF-EVAL-07`, `RF-RULE-04`):** Cuando no hay crisis y la evaluación está completa:
       - Calcula puntajes estructurados mediante funciones puras (`calculatePHQ9Score`, `calculateGAD7Score`).
       - Determina niveles de severidad y genera explicaciones con plantillas auditadas fijadas (`generateOrientationExplanation`).
       - Persiste los resultados vinculados a la evaluación y actualiza su estado a `PROCESSED`.
       - Retorna `201 Created`.

3. **Controlador API y Filtro Global de Excepciones:**
   - Endpoint `POST /assessments/drafts/:id/submit` en `AssessmentController` con `@HttpCode(HttpStatus.CREATED)` y validación CSRF.
   - Enriquecimiento canónico en `GlobalExceptionFilter` para exponer `crisisGuidance`, `status`, `assessmentId`, `missingRequiredItems` e `invalidItems` respetando la política estricta de seguridad sin exposición de trazas.

---

## 3. Matriz de Cumplimiento de Criterios

| Criterio | Exigencia | Implementación y Verificación |
| :--- | :--- | :--- |
| **RF-EVAL-07** | Procesamiento de evaluación completa y generación de orientación | Implementado en `submitDraft`, calculando PHQ-9 y GAD-7 con persistencia de `AssessmentResult`. |
| **RF-RULE-04** | Motor determinista de reglas por rangos sin IA diagnóstica | Cálculo con funciones deterministas puras y umbrales normativos vigentes sin llamadas externas a LLM. |
| **RF-CRISIS-05** | Prioridad de crisis y auxilio inmediato | Detección de `phq9_9 > 0` activa protocolo inmediato con teléfonos de auxilio 113 Minsa y UNSCH. |
| **HU-EVAL-05** | Envío final y visualización de resultados | Retorna 201 con desglose de instrumentos y niveles de orientación. |
| **HU-CRISIS-01** | Intercepción de crisis vital y derivación prioritaria | Responde 422 con contactos de emergencia inmediatos. |
| **S5** | Completo válido produce 201; crítico produce guía 422 y sin orientación ordinaria; retry no duplica ni altera versión | Verificado con pruebas API: flujo ordinario (201), crítico (422 + 0 resultados ordinarios), retry idempotente. |
| **DEC-P02** | Prioridad ética absoluta de crisis ante riesgo vital | El flujo interrumpe cualquier clasificación diagnóstica convencional ante ideación suicida. |
| **RNF-SEC-04** | Prevención Anti-IDOR | `403 Forbidden` al intentar enviar evaluaciones de otros usuarios. |

---

## 4. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas en F3** | **51** | 20 en contracts, 31 en API (`assessment-draft.api.spec.ts`) |
| **Pruebas nuevas (CM-EVA-006)** | **8** | Pruebas 32 a 39 en `assessment-draft.api.spec.ts` |
| **Total en F3 acumulado** | **59** | 20 en contracts, 39 en API integración |
| **Tasa de éxito** | **100%** | Todas las 39 pruebas de integración pasan limpiamente |

---

## 5. Archivos Modificados / Creados

- `packages/contracts/src/assessment.ts`: Definición de DTOs de envío, resultados y respuesta de crisis.
- `apps/api/src/assessment/assessment.service.ts`: Implementación de `submitDraft` con cálculo determinista y derivación de crisis.
- `apps/api/src/assessment/assessment.controller.ts`: Endpoint `POST /assessments/drafts/:id/submit`.
- `apps/api/src/common/filters/global-exception.filter.ts`: Propagación de metadatos canónicos de validación y crisis.
- `apps/api/test/assessment-draft.api.spec.ts`: 8 pruebas de integración para el procesamiento completo, rechazo de incompletos, prioridad de crisis y reintentos idempotentes.

---

## 6. Risk Assessment

`Risk: item 4 (concurrency and lifecycle state machine)` — El procesamiento de envíos muta el estado de `DRAFT` a `PROCESSED` o `CRISIS_ROUTED` e inserta resultados calculados. El riesgo de concurrencia y duplicidad en reintentos fue mitigado rigurosamente mediante verificación idempotente de estado previa, garantizando que reintentos concurrentes o repetidos no dupliquen filas en `assessment_results` ni alteren las versiones fijadas.
