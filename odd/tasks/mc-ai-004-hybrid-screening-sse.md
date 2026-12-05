# MC-AI-004 — Pipeline de Tamizaje Híbrido de Dos Velocidades (`< 100 ms` + Worker BullMQ + `SSE`)

- **Feature / Bloque:** Bloque 3 (`odd/tasks/v2-b3-compound-ai.md`)
- **Topic Engram:** `odd/mc-ai-004-hybrid-screening-sse/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b3-compound-ai` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-AI-004` según regla `3.4`)
- **Líneas autoradas reales:** `2732` (`14` archivos en commit `6466a71`: contratos Zod `screening.schemas.ts` en `@campusmente/contracts`, helper de dominio `screening-narrative.helper.ts`, puertos `SCREENING_REPOSITORY_PORT`/`SCREENING_EVENTS_PORT`, `PrismaScreeningRepository`, `RedisScreeningEventsAdapter`, `ScreeningService`, Worker BullMQ `AnalyzeScreeningProcessor`, controlador REST + `SSE` `ScreeningsController`, `ScreeningModule` en `AppModule` y suites unitaria + E2E real)

## Specs

- **S1 (`RF-EVA-01`, `RF-EVA-03`, `RF-EVA-04`, `RNF-PERF-01` — API REST síncrona `/api/v1/screenings*`):** Implementar contratos Zod (`CreateScreeningRequestSchema`, `ScreeningAiOutputSchema` exacto de `docs/05` §4.2, respuestas y paginación) y endpoints protegidos por `SessionGuard` + `ClinicalPrivacyGuard` (`403 CLINICAL_PRIVACY_VIOLATION` a `ADMIN`) + `RolesGuard` (`STUDENT`), más `CsrfGuard` y `RequireActiveConsentGuard` (`422 CONSENT_REQUIRED`) en `POST /api/v1/screenings`:
  - `POST /api/v1/screenings` (`201 Created`, `< 100 ms`): congela `schoolIdSnapshot` y `academicCycleSnapshot`, sanitiza `freeText` (`<= 600` chars), ejecuta `PsychometricEngine` + `CrisisFirewall`, cifra `freeTextEncrypted` con `AES-256-GCM`, persiste `screenings` + `25` `screening_answers` + `5` `screening_dimension_scores` + opcional `crisis_events` y, si no hay crisis, encola job `assessment.analyze` en BullMQ.
  - `GET /api/v1/screenings`: historial paginado propio ordenado por `completedAt DESC`.
  - `GET /api/v1/screenings/:id`: detalle propio con 5 dimensiones y vista segura del estudiante (sin exponer `psychologistBriefEncrypted`).
  - `POST /api/v1/screenings/:id/crisis-ack`: registra `acknowledged_resources_at` en `crisis_events` y traza en `audit_logs`.
- **S2 (`RF-AI-03` — Worker BullMQ `AnalyzeScreeningProcessor` en `assessment.analyze`):** Recuperar `top-4` fragmentos del `RAG_RETRIEVER_PORT`, aislar el relato libre descifrado en `<student_narrative_untrusted>`, invocar `AI_ROUTER_PORT.generateStructured` en tier `REASONING` validado con `ScreeningAiOutputSchema` y fallback determinista (`AI_FALLBACK`), cifrar `psychologist_brief_encrypted` con `AES-256-GCM`, guardar `ai_preclinical_reports` y actualizar `screenings.status` (`AI_COMPLETED` o `AI_FALLBACK`).
- **S3 (`RNF-PERF-04` — Canal reactivo `SSE` y reconexión en Redis):** Escribir el estado final en `mc:sse:state:{id}` y publicar en `mc:pubsub:screening:{id}`; exponer `GET /api/v1/screenings/:id/stream` (`text/event-stream`) verificando propiedad del estudiante, entregando `ai.completed` / `ai.fallback` en tiempo real o de inmediato al reconectar, limpiando suscripciones al cerrar la conexión.
- **S4 (Verificación real obligatoria E2E):** Prueba integral contra PostgreSQL 16 + Redis 7 + BullMQ + Gateway HTTP efímero: enviar tamizaje (`< 100 ms`, 5 dimensiones) -> recibir `ai.completed` vía `SSE` real emitido por el Worker -> verificar `psychologist_brief_encrypted` y `free_text_encrypted` cifrados en PostgreSQL (descifrables vía `CryptoPort`), reconexión `SSE`, flujo `CRISIS_LOCKED` + `crisis-ack`, flujo `AI_FALLBACK`, aislamiento `ADMIN` (`403`) y bloqueo sin consentimiento (`422`).

## Tasks

- [x] **MC-AI-004**: Implementar contratos `screening`, puertos, `PrismaScreeningRepository`, `RedisScreeningEventsAdapter`, `ScreeningService`, Worker BullMQ `AnalyzeScreeningProcessor`, `ScreeningsController` (`REST + SSE`), `ScreeningModule` y pruebas focalizadas unitaria + E2E real
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-AI-001`, `MC-AI-002`, `MC-AI-003`, `MC-IDN-002`, `MC-IDN-004`
  - **Route:** `inline + verified` (`Risk: item 1, 2, 3 & 4` — cifrado clínico `AES-256-GCM` y persistencia transaccional, guards de privacidad/consentimiento, contratos en `@campusmente/contracts` y concurrencia BullMQ + Redis Pub/Sub `SSE`)
  - **Evidencia `RED -> GREEN`:** `RED` observado (`2 failed (2)`); `GREEN` focalizado (`pnpm --filter @campusmente/contracts run build`, `prettier --check`, `contracts` + `api` `typecheck`, `eslint` sobre los 14 archivos de `MC-AI-004` y `vitest run src/modules/screening/domain/screening-narrative.helper.spec.ts test/integration/screening-pipeline.integration.spec.ts` → `2 passed (2)`, `7 passed (7)` con latencia HTTP síncrona `< 100 ms`). Verificador independiente (`053452a2`) detectó `B1` (fuga de listener/timer ante desconexión temprana durante `await` en `SSE`), corregido en `screenings.controller.ts` y endurecido en `redis-screening-events.adapter.ts`; re-verificación independiente: **`PASS`** en `S1–S4` (`0` bloqueadores, `7/7` en `1.78s`).
  - **Commit:** `6466a71`

## Log

- **L1 (2026-12-05):** `"adelante"` (confirmando `MC-AI-004`) — Documento ODD y espejo completo en Engram creados antes de iniciar el ciclo TDD (`RED -> GREEN -> REFACTOR`) focalizado exclusivamente en `MC-AI-004`.
- **L2 (Cierre `MC-AI-004` - 2026-12-05):** Commit `6466a71` (`14` archivos, `2732+`). Comprobaciones focalizadas de `MC-AI-004` (`contracts build`, `prettier`, `contracts/api typecheck`, `eslint`, `screening-narrative.helper.spec` `3/3`, `screening-pipeline.integration.spec` `4/4` con `POST /api/v1/screenings < 100 ms`) en verde + re-verificación independiente `PASS` en `S1–S4` tras corregir `B1` (`SSE` cleanup ante desconexión temprana). Compuerta global diferida al cierre del Bloque 3 (`5/5`, regla `3.5`). Pendiente confirmación explícita para `MC-AI-005`.
