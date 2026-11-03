# Evidencia CM-LLM-002 — Crear Puerto Proveedor y Payload Permitido

## Resumen de Ejecución
- **Tarea:** `CM-LLM-002` (Plan F7 / S6 / T6)
- **Fecha:** 2026-11-03
- **Estado:** COMPLETADO
- **Entorno:** Monorepo CampusMente (Node v20+, Vitest v3, NestJS, TypeScript)

## Criterios Verificados

| Criterio | Requisito | Estado | Verificación |
|---|---|---|---|
| Puerto proveedor de orientación | RNF-LLM-01/CA-01, RNF-MOD-04 | PASS | Abstracción `OrientationAssistantPort` definida con desacoplamiento total de adaptadores (`MOCK` y `GEMINI`). |
| Whitelist estricta `AllowedGeminiPayload` | RF-LLM-07, DEC-P04 | PASS | `assertSafeGeminiPayload` y `buildAllowedGeminiPayload` restringen campos exclusivamente a `taskCode`, `systemInstruction`, `userQuery`, `contextChunks` y `model`. |
| Bloqueo de campos sensibles | RF-LLM-07/CA-01..04, RNF-PRI-06 | PASS | Detección y bloqueo con `ProhibitedPayloadError` ante cualquier intento de serializar `User`, `studentId`, `email`, `phq9`, `gad7`, diagnósticos, fichas de preparación, tokens QR o crisis. |
| Spy test forense de llamadas HTTP | RF-LLM-07/CA-04, RNF-LLM-02/CA-02 | PASS | Spy demuestra que la llamada real a Google Gemini contiene cero datos identificables, cero puntajes y cero datos de salud. |
| Web build sin API key | RNF-PRI-06/CA-01..03, RF-LLM-07 | PASS | `validateWebEnv` demuestra que `GEMINI_API_KEY` jamás se expone al entorno web/navegador. Clave encapsulada exclusivamente en el backend. |
| Independencia de Crisis y QR | RNF-LLM-01/CA-02, RNF-MOD-04/CA-01 | PASS | Intercambiar entre `MockGeminiOrientationAdapter` y `GeminiOrientationAdapter` produce resultados idénticos e independientes en la generación y verificación de pases QR y protocolos de crisis. |
| Inspección de prompts en pruebas | RNF-LLM-02/CA-01 | PASS | Prompts de sistema auditables e inspeccionables directamente en los tests unitarios. |

## Pruebas Enfocadas Ejecutadas
- `packages/contracts/src/copilot.spec.ts`: 20 pruebas pasando.
- `packages/config/src/env.spec.ts`: 15 pruebas pasando.
- `apps/api/src/orientation/orientation.controller.spec.ts`: 6 pruebas pasando.
- `apps/api/src/orientation/gemini-orientation.adapter.spec.ts`: 6 pruebas pasando.
- Total Bloque F7 acumulado: **70 pruebas enfocadas pasando en ~2-4s**.

