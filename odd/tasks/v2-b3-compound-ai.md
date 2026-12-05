# Bloque 3 — Sistema de IA Compuesta, `RAG` Vectorial, Tamizaje de 5 Dimensiones y Crisis

Feature: Construir la pasarela IA `Cloudflare AI Gateway` + `ModelRouter` (`REASONING` / `FAST` / `EMBEDDING` + `AI_FALLBACK`), biblioteca psicoeducativa UNSCH con indexación vectorial BullMQ en `pgvector`, motor psicométrico determinista de 5 dimensiones + `CrisisFirewall`, pipeline de tamizaje híbrido en dos velocidades (`< 100 ms` + Worker BullMQ + `SSE`) y `EthicalOutputValidator` con suite *Red-Teaming*.
Branch: `feature/v2-b3-compound-ai` | Delivery strategy: `ask-on-risk` | Ecosystem: `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
Test runner: `vitest` (focalizado por tarea en curso según regla `3.4`; compuerta global al cierre del bloque según regla `3.5`) | Running authored lines: `6021` (`MC-AI-001` `1126` + `MC-AI-002` `1293` + `MC-AI-003` `870` + `MC-AI-004` `2732`)

## Specs

- S1 (`MC-AI-001`): Implementar `AiRouterPort` (`generateStructured`, `embedTexts`, `getMetricsSnapshot`), política de enrutamiento `ModelRouter` (`REASONING` `18s`, `FAST` `4.5s`, `EMBEDDING` `3s`) y adaptador HTTP real `CloudflareAiGatewayAdapter` con conmutación automática por timeout/`429`/`5xx`, telemetría (`latencyMs`, `gatewayCached`, `totalTokens`, `fallbackUsed`) y degradación limpia `AI_FALLBACK`.
- S2 (`MC-AI-002`): Implementar corpus psicoeducativo UNSCH, segmentador semántico, Worker BullMQ `RagIndexProcessor` (`rag.index`) y `PgVectorRetriever` sobre índice `HNSW` en PostgreSQL `pgvector`.
- S3 (`MC-AI-003`): Implementar `PsychometricEngine` determinista de 5 dimensiones (`GAD7`, `PHQ9`, `BURNOUT_UNSCH`, `SLEEP_BRIEF`, `SAFETY_CHECK`) y `CrisisFirewall` en `< 5 ms`.
- S4 (`MC-AI-004`): Implementar pipeline de tamizaje híbrido en dos velocidades (`/api/v1/screenings*`, Worker `AnalyzeScreeningProcessor`, cifrado `AES-256-GCM` y canal `SSE` en Redis Pub/Sub).
- S5 (`MC-AI-005`): Implementar `EthicalOutputValidator` (`Zod` + aislamiento `<student_narrative_untrusted>` + filtro clínico/farmacológico) y suite *Red-Teaming* de $\ge 20$ vectores adversariales con registro en `audit_logs`.

## Tasks

- [x] **MC-AI-001**: Conectar Cloudflare AI Gateway y `ModelRouter` (`REASONING` / `FAST` / `EMBEDDING` / `AI_FALLBACK`) (linked `S1`, doc `odd/tasks/mc-ai-001-gateway-model-router.md`, route `inline + verified`, `Risk: item 3 & 4`, commit `8675a79`)
- [x] **MC-AI-002**: Implementar biblioteca psicoeducativa e indexación vectorial asíncrona `RAG` en `pgvector` (linked `S2`, doc `odd/tasks/mc-ai-002-rag-pgvector.md`, route `inline + verified`, `Risk: item 1, 3 & 4`, commit `1c3dfca`)
- [x] **MC-AI-003**: Implementar motor psicométrico determinista de 5 dimensiones y `CrisisFirewall` (linked `S3`, doc `odd/tasks/mc-ai-003-psychometric-crisis.md`, route `inline + verified`, `Risk: item 6`, commit `3ff5c07`)
- [x] **MC-AI-004**: Implementar pipeline de tamizaje híbrido de dos velocidades (`< 100 ms` + Worker BullMQ + `SSE`) (linked `S4`, doc `odd/tasks/mc-ai-004-hybrid-screening-sse.md`, route `inline + verified`, `Risk: item 1, 2, 3 & 4`, commit `6466a71`)
- [ ] **MC-AI-005**: Implementar `EthicalOutputValidator` y suite *Red-Teaming* anti-inyección (linked `S5`, route `inline`, commit `pending`)

## Log

- **L1 (Inicio Bloque 3 - 2026-12-04):** `"adelante ahz la tarea 1"` — Creada rama `feature/v2-b3-compound-ai` desde `feature/v2-b2-identity-guide` (`d398304`, sin merge ni `push` pendientes de autorización); generados documentos ODD de Bloque 3 y `MC-AI-001` con espejos completos en Engram previo a iniciar ciclo TDD focalizado.
- **L2 (Cierre `MC-AI-001` - 2026-12-04):** Completada y verificada `MC-AI-001` (`8675a79`, `1126` líneas autoradas) con pruebas focalizadas exclusivas de la tarea (`model-router.policy` `2/2`, `ai-gateway-router.integration` `5/5`), `prettier`/`typecheck`/`eslint` limpios y dictamen `PASS` en `S1–S4` del verificador independiente. Pendiente confirmación explícita para iniciar `MC-AI-002`.
- **L3 (Inicio `MC-AI-002` - 2026-12-04):** `"si"` (confirmando `MC-AI-002`) — Creado documento ODD [mc-ai-002-rag-pgvector.md](odd/tasks/mc-ai-002-rag-pgvector.md) y su espejo en Engram previo a pruebas `RED -> GREEN` focalizadas exclusivamente en `MC-AI-002`.
- **L4 (Cierre `MC-AI-002` - 2026-12-04):** Completada y verificada `MC-AI-002` (`1c3dfca`, `1293` líneas autoradas) con pruebas focalizadas exclusivas de la tarea (`semantic-chunker.spec` `2/2`, `rag-pgvector.integration.spec` `2/2`), `prettier`/`typecheck`/`eslint` limpios y dictamen `PASS` en `S1–S4` del verificador independiente (`1fca6cfe`). Avance del Bloque 3: `2/5`. Pendiente confirmación explícita para iniciar `MC-AI-003`.
- **L5 (`MC-AI-003` - 2026-12-04):** `"si"` — Completada y verificada `MC-AI-003` (`3ff5c07`, `870` líneas) como dominio puro: `PsychometricEngine` de 5 dimensiones + `CrisisFirewall` léxico determinista. Pruebas focalizadas `107/107`, `prettier`/`typecheck`/`eslint` limpios y verificador independiente `PASS` en `S1–S4`. Avance del Bloque 3: `3/5`. Pendiente confirmación para `MC-AI-004`.
- **L6 (Inicio `MC-AI-004` - 2026-12-05):** `"adelante"` (confirmando `MC-AI-004`) — Creado documento ODD [mc-ai-004-hybrid-screening-sse.md](odd/tasks/mc-ai-004-hybrid-screening-sse.md) previo al ciclo TDD focalizado exclusivamente en `MC-AI-004`.
- **L7 (Cierre `MC-AI-004` - 2026-12-05):** Completada y verificada `MC-AI-004` (`6466a71`, `2732` líneas) con contratos Zod en `@campusmente/contracts`, REST `/api/v1/screenings*` (`< 100 ms`), cifrado `AES-256-GCM`, Worker BullMQ `AnalyzeScreeningProcessor` y `SSE` en Redis Pub/Sub + estado `mc:sse:state:{id}`. Pruebas focalizadas `7/7` y verificador independiente `PASS` en `S1–S4` tras corregir `B1`. Avance del Bloque 3: `4/5`. Pendiente confirmación para `MC-AI-005`.
