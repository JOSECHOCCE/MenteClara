# Evidencia CM-RUL-004: Calcular GAD-7 localmente

| Campo               | Valor                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-RUL-004                                                                                                      |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Motor Clínico)     |
| **Fecha**           | 2026-10-28                                                                                                      |
| **Estado**          | VERIFICADO                                                                                                      |
| **Criterios Clave** | RF-RULE-02/CA-01..03, RNF-REL-01, HU-EVAL-05, Spitzer et al. (2006), Ley N° 30947, DOC-22 §5                     |

---

## 1. Contexto y Objetivos

Para la evaluación orientativa y determinista de sintomatología ansiosa generalizada en la comunidad universitaria de **CampusMente v2**, la tarea **CM-RUL-004** implementa el cálculo local del instrumento psicométrico estandarizado **GAD-7 (Generalized Anxiety Disorder-7)**:

1. **Cálculo Local Determinista (`RF-RULE-02/CA-01`, `RNF-REL-01`):**
   - Validación estricta y obligatoria de los 7 ítems de escala Likert (0 a 3: "Para nada", "Varios días", "Más de la mitad de los días", "Casi todos los días").
   - Cómputo local mediante suma directa y exacta: $\sum_{i=1}^{7} \text{item}_i$, con rango resultante exacto entre 0 y 21 puntos.
   - Rendimiento extremo: tiempo de cómputo inferior a 50 milisegundos para 100 evaluaciones continuas en memoria, sin cajas negras ni dependencias de red o LLMs para la puntuación.

2. **Aislamiento de Respuestas Complementarias (`RF-RULE-02/CA-02`):**
   - Soporte opcional para respuestas de contexto (ej. desencadenantes de estrés académico, estrategias de afrontamiento).
   - Inclusión de la opción "Prefiero no responder" (`PREFER_NOT_TO_ANSWER`).
   - Garantía de que las respuestas complementarias no modifican el puntaje psicométrico ni el umbral de severidad resultante.

3. **Clasificación Orientativa por Umbrales (`RF-RULE-02/CA-03`):**
   - Integración con umbrales canónicos estandarizados (`CANONICAL_GAD7_THRESHOLDS`: 0..4 Ansiedad Mínima, 5..9 Ansiedad Leve, 10..14 Ansiedad Moderada, 15..21 Ansiedad Severa / Crítica).
   - Soporte dinámico para configuraciones de reglas publicadas en base de datos (`RuleConfigurationService.getActiveByInstrument("GAD7")`) con fallback resiliente.
   - Inclusión obligatoria del descargo ético y legal no diagnóstico conforme a la Ley N° 30947 (`CLINICAL_EVALUATION_DISCLAIMER`).

---

## 2. Componentes Implementados

### 2.1 Contratos Puros (`packages/contracts/src/rules.ts`)
- Constantes: `GAD7_ITEM_CODES` (`gad7_1` a `gad7_7`).
- Tipos e Interfaces:
  - `GAD7ItemCode`
  - `GAD7EvaluationInput`: `{ responses: Record<string, number>, complementaryResponses?: Record<string, string | number> }`
  - `GAD7ItemBreakdown`: `{ itemCode: string, value: number }`
  - `GAD7EvaluationResult`: `{ instrumentCode, totalScore, maxScore, severityLevel, severityTitle, severityDescription, suggestedActions, thresholdApplied, itemBreakdown, hasComplementaryAnswers, disclaimer, ruleVersionNumber, computedAt }`
- Función pura:
  - `calculateGAD7Score(input, thresholds, ruleVersionNumber)`: Validador y motor de cómputo libre de efectos secundarios.

### 2.2 DTOs y Validación Zod (`apps/api/src/detection/dto/evaluation.dto.ts`)
- Esquema `gad7EvaluationDtoSchema`: Valida que `responses` contenga enteros 0..3 y que incluya los 7 ítems requeridos mediante refinamiento Zod (`GAD7_ITEM_CODES.every(...)`).

### 2.3 Servicio y Controlador NestJS (`apps/api/src/detection/`)
- `ClinicalEvaluationService`:
  - `evaluateGAD7(userId, dto, requestId)`: Obtiene la configuración vigente de GAD-7 y ejecuta `calculateGAD7Score`.
- `ClinicalEvaluationController`:
  - `POST /evaluations/gad7`: Endpoint seguro protegido con `CsrfGuard`, `CurrentUser` y validación tipada vía `ZodValidationPipe`.
- Re-exportación en `detection/index.ts`.

---

## 3. Métricas Canónicas de Verificación

| Métrica | Valor | Detalle |
| :--- | :--- | :--- |
| **(1) Previas** | 659 pruebas | 136 en `@campusmente/contracts`, 523 en `@campusmente/api` |
| **(2) Nuevas** | 17 pruebas | 8 en `rules.spec.ts` (cómputo puro GAD-7 y rendimiento), 9 en `gad7-evaluation.api.spec.ts` (API integración) |
| **(3) Total acumulado** | 676 pruebas | 144 en Contracts + 532 en API (+ 12 skipped en API) |
| **(4) Pass / Fail** | **100% PASS** | 0 fallos en Contracts y API |

---

## 4. Archivos Modificados / Creados

- `packages/contracts/src/rules.ts` (contratos y función pura `calculateGAD7Score`)
- `packages/contracts/src/rules.spec.ts` (8 pruebas unitarias de cómputo puro y desempeño RNF-REL-01)
- `apps/api/src/detection/dto/evaluation.dto.ts` (esquema Zod `gad7EvaluationDtoSchema`)
- `apps/api/src/detection/clinical-evaluation.service.ts` (método `evaluateGAD7`)
- `apps/api/src/detection/clinical-evaluation.controller.ts` (endpoint `POST /evaluations/gad7`)
- `apps/api/test/gad7-evaluation.api.spec.ts` (9 pruebas de integración HTTP end-to-end con CSRF, roles y fallback)

---

## 5. Conclusión y Siguiente Tarea

La tarea **CM-RUL-004** ha sido verificada de forma exhaustiva con pruebas unitarias y de integración API.

Siguiente tarea a implementar:
**CM-RUL-005: Clasificar y explicar con plantillas versionadas** (`RF-RULE-03`, `RF-RULE-04`, `HU-EVAL-05`), generando explicaciones pedagógicas claras, deterministas y empáticas sin lenguaje patologizante ni cajas negras.
