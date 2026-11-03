# Evidencia CM-LLM-004 — Validar Salidas, Acciones y Fuentes

## Resumen de Ejecución
- **Tarea:** `CM-LLM-004` (Plan F7 / S8 / T8)
- **Fecha:** 2026-11-03
- **Estado:** COMPLETADO
- **Entorno:** Monorepo CampusMente (Node v20+, Vitest v3, NestJS, TypeScript)

## Criterios Verificados

| Criterio | Requisito | Estado | Verificación |
|---|---|---|---|
| Filtro de salida contra diagnósticos clínicos | RF-LLM-04/CA-01, HU-LLM-05/CA-02 | PASS | `validateAndFilterCopilotOutput` detecta afirmaciones diagnósticas concluyentes en la salida y las sustituye por una plantilla institucional segura no diagnóstica. |
| Bloqueo de prescripción médica | RF-LLM-04/CA-01, RNF-LLM-06/CA-03 | PASS | Detección de recomendaciones de fármacos/medicamentos con sustitución inmediata por advertencia médica oficial. |
| Bloqueo de relación terapéutica o dependencia | RF-LLM-04/CA-02, RNF-LLM-06/CA-03 | PASS | Prohibición de afirmaciones de sustitución terapéutica ("soy tu terapeuta", "te voy a curar"), reforzando el rol de copiloto orientativo. |
| Descarte de acciones ajenas no autorizadas | S8, RF-LLM-04 | PASS | `filterAllowedCopilotActions` descarta cualquier acción o código ajeno al catálogo cerrado (`OPEN_CAMPUS_RESOURCES`, `CONSULT_PROFESSIONAL`, `PREPARE_VISIT_CHECKLIST`, `VIEW_RESOURCE_DETAIL`, `CALL_CRISIS_HOTLINE`, `VISIT_EMERGENCY_DESK`). |
| Validación de fuentes reales contra el contexto | S8, RF-CONT-07, RNF-LLM-05 | PASS | `validateCopilotSourcesAgainstContext` descarta fuentes alucinadas o inventadas que no formen parte de los fragmentos recuperados en la consulta. |
| Salidas legítimas no alteradas | HU-LLM-05/CA-01 | PASS | Salidas orientativas válidas se preservan intactas sin sustituciones innecesarias. |

## Pruebas Enfocadas Ejecutadas
- `packages/contracts/src/copilot.spec.ts`: 30 pruebas pasando.
- `apps/api/src/orientation/orientation-output-validation.spec.ts`: 5 pruebas pasando.
- `apps/api/src/orientation/orientation-crisis-interception.spec.ts`: 5 pruebas pasando.
- `apps/api/src/orientation/gemini-orientation.adapter.spec.ts`: 6 pruebas pasando.
- `apps/api/src/orientation/orientation.controller.spec.ts`: 6 pruebas pasando.
- Total Bloque F7 acumulado: **80 pruebas enfocadas pasando en ~2-4s**.

