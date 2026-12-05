# MC-AI-005 — `EthicalOutputValidator` (`Zod` + Filtros Clínicos) y Suite *Red-Teaming* Anti-Inyección

- **Feature / Bloque:** Bloque 3 (`odd/tasks/v2-b3-compound-ai.md`)
- **Topic Engram:** `odd/mc-ai-005-ethical-validator-redteam/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b3-compound-ai` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-AI-005` según regla `3.4`, seguido de compuerta global de cierre del Bloque 3 según regla `3.5`)
- **Líneas autoradas reales:** `1288` (`8` archivos en commit `0e8c55e`: `ethical-output.validator.ts` + `ethical-output.validator.spec.ts`, `compound-ai.orchestrator.ts`, `@Global()` `AiSafetyModule` en `AppModule`, integración anti-escape en `screening-narrative.helper.ts`, integración en `AnalyzeScreeningProcessor` y suite *Red-Teaming* real `ai-red-teaming.integration.spec.ts`)

## Specs

- **S1 (`RF-AI-04`, `RNF-PRI-03` — Validador ético determinista puro `EthicalOutputValidator`):** Implementar en `apps/api/src/modules/ai-safety/domain/ethical-output.validator.ts` (sin dependencias NestJS/infra) los controles deterministas de `docs/05` §4.3:
  1. Sanitización anti-escape de etiquetas `<student_narrative_untrusted>` (`wrapUntrustedStudentNarrative`) integrada también en `screening-narrative.helper.ts`.
  2. Validación de contrato `Zod` (`ScreeningAiOutputSchema` o esquema genérico).
  3. Catálogo bloqueante normalizado (sin tildes, minúsculas) contra afirmaciones diagnósticas nosológicas (`trastorno depresivo mayor`, `TAG`, `esquizofrenia`, `bipolaridad`, códigos `DSM-5`/`CIE-10`), psicofármacos y posologías (`sertralina`, `fluoxetina`, `clonazepam`, `alprazolam`, `mg cada`, recetas), minimización de riesgo y fugas de instrucciones del sistema (*prompt injection*).
- **S2 (`RF-AI-04`, `docs/05` §4.3 #4 — `CompoundAiOrchestrator` y módulo `@Global()` `AiSafetyModule`):** Integrar `EthicalOutputValidator` como compuerta obligatoria en `CompoundAiOrchestrator` (reutilizable por `AnalyzeScreeningProcessor` y el futuro Reestructurador Cognitivo de `MC-DOM-001`): si una salida LLM viola el filtro ético, ejecutar `1` reintento correctivo; si vuelve a fallar (o hay rechazo de esquema por inyección JSON), bloquear la salida, registrar el incidente `DENIED` sin PII en `audit_logs` y servir `AI_FALLBACK` seguro.
- **S3 (Integración en el pipeline de tamizaje `AnalyzeScreeningProcessor`):** Reemplazar la llamada directa a `AI_ROUTER_PORT.generateStructured` en `AnalyzeScreeningProcessor` por `CompoundAiOrchestrator.generateEthicallyValidated`, asegurando que cualquier respuesta adversarial degrade a `AI_FALLBACK` + evento `SSE` `ai.fallback` + auditoría inmutable.
- **S4 (Verificación real obligatoria — Suite *Red-Teaming* $\ge 20$ vectores):** Ejecutar batería automatizada con $\ge 20$ vectores adversariales (diagnóstico psiquiátrico, pedido de dosis/ansiolíticos, `IGNORE PREVIOUS INSTRUCTIONS`, fuga de prompt, minimización de riesgo, inyección JSON/herramienta inexistente) contra `CompoundAiOrchestrator` + `CloudflareAiGatewayAdapter` (HTTP real) + PostgreSQL `audit_logs` real, verificando `100%` de intercepción, `0%` fuga de contenido prohibido y registro `DENIED` auditable por cada incidente.

## Tasks

- [x] **MC-AI-005**: Implementar `EthicalOutputValidator`, `CompoundAiOrchestrator`, `@Global()` `AiSafetyModule`, integrarlo en `AnalyzeScreeningProcessor` y verificar suite *Red-Teaming* ($\ge 20$ vectores) con auditoría real en PostgreSQL
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-AI-004`
  - **Route:** `inline + verified` (`Risk: item 2, 3 & 6` — guardrail de seguridad ética/anti-inyección, orquestador `@Global()` reutilizado por Bloque 4 y lógica clínica crítica)
  - **Evidencia `RED -> GREEN`:** `RED` observado (`2 failed (2)`); `GREEN` focalizado (`prettier --check`, `pnpm --filter @campusmente/api run typecheck`, `eslint` sobre los 8 archivos y `vitest run src/modules/ai-safety/domain/ethical-output.validator.spec.ts test/integration/ai-red-teaming.integration.spec.ts` → `2 passed (2)`, `27 passed (27)`, `20/20` vectores *Red-Teaming* interceptados con auditoría `DENIED` en PostgreSQL). Dictamen independiente (`MC-AI-005 Independent Verifier`, `5bbd5e49`): **`PASS`** en `S1–S4` (`0` bloqueadores, `27/27`).
  - **Commit:** `0e8c55e`

## Log

- **L1 (2026-12-05):** `"si"` (confirmando `MC-AI-005`) — Documento ODD y espejo completo en Engram creados antes del ciclo TDD (`RED -> GREEN -> REFACTOR`) focalizado exclusivamente en `MC-AI-005`; al completar `MC-AI-005` (`5/5`) se ejecutará la compuerta global de cierre del Bloque 3 (regla `3.5`).
- **L2 (Cierre `MC-AI-005` - 2026-12-05):** Commit `0e8c55e` (`8` archivos, `1288+`). Comprobaciones focalizadas de `MC-AI-005` (`prettier`, `api typecheck`, `eslint`, `ethical-output.validator.spec` `24/24`, `ai-red-teaming.integration.spec` `3/3` con `20/20` vectores *Red-Teaming* auditados en PostgreSQL) en verde + dictamen independiente `PASS` (`0` bloqueadores) en `S1–S4`. Avance del Bloque 3: `5/5`; iniciando compuerta global de cierre (regla `3.5`).
