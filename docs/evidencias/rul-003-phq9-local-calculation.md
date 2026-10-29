# Evidencia CM-RUL-003: Calcular PHQ-9 localmente

| Campo               | Valor                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-RUL-003                                                                                                      |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Motor Clínico)     |
| **Fecha**           | 2026-10-28                                                                                                      |
| **Estado**          | VERIFICADO                                                                                                      |
| **Criterios Clave** | RF-RULE-01/CA-01..03, RF-EVAL-02/CA-03, RNF-REL-01, HU-EVAL-05, Ley N° 30947, DOC-22 §5                         |

---

## 1. Contexto y Objetivos

Para garantizar el determinismo estricto, la reproducibilidad matemática y la seguridad ética del estudiante universitario en **CampusMente v2**, la tarea **CM-RUL-003** implementa el cálculo local del instrumento psicométrico **PHQ-9 (Patient Health Questionnaire-9)** sin dependencias de red ni heurísticas de caja negra:

1. **Cálculo Local Determinista (`RF-RULE-01/CA-01`, `RNF-REL-01`):**
   - Validación estricta y obligatoria de los 9 ítems de escala Likert (0 a 3: "Para nada", "Varios días", "Más de la mitad de los días", "Casi todos los días").
   - Cómputo local mediante suma directa y exacta: $\sum_{i=1}^{9} \text{item}_i$, con rango resultante exacto entre 0 y 27 puntos.
   - Rendimiento extremo: tiempo de cómputo inferior a 50 milisegundos para 100 evaluaciones continuas en memoria, garantizando alta disponibilidad sin requerir llamadas externas a LLMs o APIs terceras para la puntuación.

2. **Aislamiento de Respuestas Complementarias (`RF-RULE-01/CA-02`):**
   - Recepción estructurada de respuestas contextuales de bienestar y adaptación universitaria (por ejemplo, dificultad académica autopercibida, red de apoyo).
   - Inclusión de la opción "Prefiero no responder" (`PREFER_NOT_TO_ANSWER`).
   - Garantía matemática de que las respuestas complementarias no modifican ni ponderan el puntaje psicométrico PHQ-9 ni el umbral de severidad resultante.

3. **Detección Incondicional de Señal Crítica en Ítem 9 (`RF-RULE-01/CA-03`, `RF-EVAL-02/CA-03`):**
   - Detección inmediata y determinista si el ítem 9 (`phq9_9`: pensamientos de muerte o autolesión) tiene un valor mayor a cero ($> 0$).
   - Encendido incondicional de la bandera `criticalSignalDetected: true` y reporte de `criticalItemScore` independientemente de si la puntuación total se encuentra en rango bajo (por ejemplo, puntaje total 1 proveniente únicamente del ítem 9).
   - Registro auditable protegido mediante `AuditService` (`CRITICAL_SIGNAL_DETECTED`) con actor, trazabilidad y redacción de datos sensibles para derivación ética prioritaria al protocolo de crisis.

4. **Integración con Motor de Umbrales Vigentes y Fallback de Alta Disponibilidad:**
   - Consulta dinámica de la configuración de reglas publicada para PHQ-9 (`RuleConfigurationService.getActiveByInstrument`).
   - Si no existe configuración personalizada activa en la base de datos, aplica de forma transparente e inmediata el fallback de umbrales canónicos estandarizados (`CANONICAL_PHQ9_THRESHOLDS`: 0..4 Mínimo, 5..9 Leve, 10..14 Moderado, 15..19 Moderadamente Severo, 20..27 Severo).
   - Inclusión obligatoria del descargo ético y legal no patologizante conforme a la Ley N° 30947 (`CLINICAL_EVALUATION_DISCLAIMER`).

---

## 2. Componentes Implementados

### 2.1 Contratos Puros (`packages/contracts/src/rules.ts`)
- Constantes: `PHQ9_ITEM_CODES` (`phq9_1` a `phq9_9`), `CLINICAL_EVALUATION_DISCLAIMER`.
- Tipos e Interfaces:
  - `PHQ9ItemCode`
  - `PHQ9EvaluationInput`: `{ responses: Record<string, number>, complementaryResponses?: Record<string, string | number> }`
  - `PHQ9ItemBreakdown`: `{ itemCode: string, value: number, isCritical: boolean }`
  - `PHQ9EvaluationResult`: `{ instrumentCode, totalScore, maxScore, severityLevel, severityTitle, severityDescription, criticalSignalDetected, criticalItemScore, suggestedActions, thresholdApplied, itemBreakdown, hasComplementaryAnswers, disclaimer, ruleVersionNumber, computedAt }`
- Función pura:
  - `calculatePHQ9Score(input, thresholds, ruleVersionNumber)`: Validador y motor de cómputo libre de efectos secundarios.

### 2.2 DTOs y Validación Zod (`apps/api/src/detection/dto/evaluation.dto.ts`)
- Esquema `phq9EvaluationDtoSchema`: Valida que `responses` contenga enteros 0..3 y que incluya los 9 ítems requeridos mediante refinamiento Zod (`PHQ9_ITEM_CODES.every(...)`).

### 2.3 Servicio y Controlador NestJS (`apps/api/src/detection/`)
- `ClinicalEvaluationService`:
  - `evaluatePHQ9(userId, dto, requestId)`: Obtiene la configuración vigente, ejecuta `calculatePHQ9Score` y emite evento seguro a `AuditService` si `criticalSignalDetected` es verdadero.
- `ClinicalEvaluationController`:
  - `POST /evaluations/phq9`: Endpoint seguro protegido con `CsrfGuard`, `CurrentUser` y validación tipada vía `ZodValidationPipe`.
- Registro en `DetectionModule` y re-exportación en `detection/index.ts`.

---

## 3. Métricas Canónicas de Verificación

| Métrica | Valor | Detalle |
| :--- | :--- | :--- |
| **(1) Previas** | 641 pruebas | 127 en `@campusmente/contracts`, 514 en `@campusmente/api` |
| **(2) Nuevas** | 18 pruebas | 9 en `rules.spec.ts` (cómputo puro PHQ-9), 9 en `phq9-evaluation.api.spec.ts` (API integración) |
| **(3) Total acumulado** | 659 pruebas | 136 en Contracts + 523 en API (+ 12 skipped en API) |
| **(4) Pass / Fail** | **100% PASS** | 0 fallos en Contracts y API |

---

## 4. Archivos Modificados / Creados

- `packages/contracts/src/rules.ts` (contratos y función pura `calculatePHQ9Score`)
- `packages/contracts/src/rules.spec.ts` (9 pruebas unitarias de cómputo puro y desempeño RNF-REL-01)
- `apps/api/src/detection/dto/evaluation.dto.ts` (nuevo DTO Zod)
- `apps/api/src/detection/clinical-evaluation.service.ts` (nuevo servicio con auditoría)
- `apps/api/src/detection/clinical-evaluation.controller.ts` (nuevo controlador `POST /evaluations/phq9`)
- `apps/api/src/detection/detection.module.ts` (registro de servicio y controlador)
- `apps/api/src/detection/index.ts` (exportaciones canónicas)
- `apps/api/test/phq9-evaluation.api.spec.ts` (9 pruebas de integración HTTP end-to-end con CSRF, roles y auditoría)

---

## 5. Conclusión y Siguiente Tarea

La tarea **CM-RUL-003** cumple íntegramente con los requisitos de determinismo, validación de escala, aislamiento de respuestas complementarias, detección incondicional de señal crítica y desempeño local (< 50ms).

Siguiente tarea a implementar:
**CM-RUL-004: Calcular GAD-7 localmente** (`RF-RULE-02`, `RNF-REL-01`, `HU-EVAL-05`), replicando el motor determinista local para los 7 ítems de ansiedad estandarizada (escala 0..21).
