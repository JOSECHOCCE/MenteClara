# Evidencia CM-LLM-001 — Fijar Seis Tareas y Prompts Versionados

## Resumen de Ejecución
- **Tarea:** `CM-LLM-001` (Plan F7 / S5 / T5)
- **Fecha:** 2026-11-03
- **Estado:** COMPLETADO
- **Entorno:** Monorepo CampusMente (Node v20+, Vitest v3, NestJS, TypeScript)

## Criterios Verificados

| Criterio | Requisito | Estado | Verificación |
|---|---|---|---|
| Catálogo único de 6 códigos | RF-LLM-02, DEC-P04 | PASS | `UNDERSTAND_ORIENTATION`, `KNOW_VISIT_PROCESS`, `PREPARE_VISIT`, `ORGANIZE_QUESTIONS`, `EXPLORE_RESOURCE`, `GUIDED_BASIC_EXERCISE`. |
| Prohibición de alias `ASK_ABOUT_PROCESS` | CM-LLM-001, RF-LLM-02 | PASS | `ForbiddenCopilotAliasError` rechaza explícitamente el alias con 400 y orienta a `KNOW_VISIT_PROCESS`. |
| Rechazo de tareas desconocidas y chat libre | RF-LLM-02/CA-02, HU-LLM-02/CA-02 | PASS | `UnknownCopilotTaskError` y 400 BadRequest ante cualquier código fuera del catálogo o intentos de chat abierto (`FREE_CHAT`, etc.). |
| Menú seguro para cliente sin fuga | RF-LLM-02/CA-01, RF-LLM-04/CA-03 | PASS | `GET /orientation/tasks` retorna metadatos públicos (título, descripción, propósito, ejemplos) con cero fuga de plantillas o secretos. |
| Gobernanza y versionado de prompts | RNF-LLM-04, RNF-LLM-12 | PASS | Cada una de las 6 tareas cuenta con prompt versionado activo (v1.0.0), responsable y fecha de revisión. |
| Prohibición estricta en prompts | RF-LLM-04/CA-01, RNF-LLM-04/CA-02 | PASS | Instrucciones de prompts prohíben explícitamente diagnóstico, prescripción, terapia autónoma y manejo de crisis. |
| DTOs y validación segura de solicitudes | DEC-P04, RF-LLM-07 | PASS | `SafeOrientationRequest` valida longitud (máx 500 caracteres) y bloquea inyección de datos clínicos/puntajes (PHQ-9/GAD-7). |
| Sanitización de respuesta al cliente | RF-LLM-04/CA-03 | PASS | `sanitizeCopilotResponseForClient` asegura que solo se retornen campos del contrato seguro y el disclaimer obligatorio. |

## Pruebas Enfocadas Ejecutadas
- `packages/contracts/src/copilot.spec.ts`: 14 pruebas pasando.
- `apps/api/src/orientation/orientation.controller.spec.ts`: 6 pruebas pasando.
- Total Bloque F7 acumulado: 64 pruebas enfocadas pasando en ~2-3s.

