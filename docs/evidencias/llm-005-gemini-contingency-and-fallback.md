# Evidencia CM-LLM-005 — Gestionar Fallos, Timeout y Fallback Útil

## Resumen de Ejecución
- **Tarea:** `CM-LLM-005` (Plan F7 / S9 / T9)
- **Fecha:** 2026-11-03
- **Estado:** COMPLETADO
- **Entorno:** Monorepo CampusMente (Node v20+, Vitest v3, NestJS, TypeScript)

## Criterios Verificados

| Criterio | Requisito | Estado | Verificación |
|---|---|---|---|
| Manejo de Timeout (<= 10s demo) | RNF-PERF-07/CA-01, S9 | PASS | `GeminiOrientationAdapter` aborta mediante `AbortController` al exceder el timeout (10s) y retorna respuesta determinista `outcome: "FALLBACK"`, `reasonCode: "PROVIDER_TIMEOUT"`. |
| Manejo de Rate Limit 429 | RF-LLM-08, HU-LLM-06/CA-01 | PASS | Ante código HTTP 429, retorna `reasonCode: "PROVIDER_RATE_LIMIT"` y ofrece acceso a recursos aprobados y preparación de visita. |
| Manejo de errores 5xx / caída de proveedor | RNF-DISP-03, RNF-DISP-04 | PASS | Ante errores 500/503 del proveedor o fallas de red, retorna `reasonCode: "PROVIDER_UNAVAILABLE"` sin filtrar detalles técnicos ni URLs internas. |
| Estado FALLBACK/MOCK explícito | S9, DEC-P04 | PASS | Toda contingencia se etiqueta explícitamente como `mode: "FALLBACK"`, evitando atribuir falsamente textos predeterminados a Gemini. |
| Independencia absoluta de módulos no IA | RNF-DISP-02/CA-01, HU-LLM-06/CA-02 | PASS | Pruebas demuestran que durante una caída total de Gemini, el cálculo de evaluaciones (PHQ-9/GAD-7), la intercepción de crisis, la generación de pases QR y el simulador permanecen 100% operativos. |
| Alternativas manuales útiles | RNF-LLM-08/CA-02 | PASS | Todas las respuestas de contingencia incluyen las acciones `OPEN_CAMPUS_RESOURCES`, `CONSULT_PROFESSIONAL` y `PREPARE_VISIT_CHECKLIST`. |

## Pruebas Enfocadas Ejecutadas
- `packages/contracts/src/copilot.spec.ts`: 32 pruebas pasando.
- `apps/api/src/orientation/orientation-contingency-fallback.spec.ts`: 5 pruebas pasando.
- `apps/api/src/orientation/orientation-output-validation.spec.ts`: 5 pruebas pasando.
- `apps/api/src/orientation/orientation-crisis-interception.spec.ts`: 5 pruebas pasando.
- `apps/api/src/orientation/gemini-orientation.adapter.spec.ts`: 6 pruebas pasando.
- `apps/api/src/orientation/orientation.controller.spec.ts`: 6 pruebas pasando.
- Total Bloque F7 acumulado: **85 pruebas enfocadas pasando en ~2-4s**.
