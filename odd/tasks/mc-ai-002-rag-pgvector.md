# MC-AI-002 — Biblioteca Psicoeducativa UNSCH e Indexación Vectorial Asíncrona `RAG` en `pgvector`

- **Feature / Bloque:** Bloque 3 (`odd/tasks/v2-b3-compound-ai.md`)
- **Topic Engram:** `odd/mc-ai-002-rag-pgvector/tasks` | **Ecosistema:** `Gentle AI (GEMINI.md) + .agents/rules/gentle-odd-workflow.md + Engram (campusmentev2) + .atl/skill-registry.md`
- **Rama:** `feature/v2-b3-compound-ai` | **Estrategia de entrega:** `ask-on-risk` | **Test runner:** `vitest` (focalizado exclusivamente en `MC-AI-002` según regla `3.4`)
- **Líneas autoradas reales:** `1293` (`10` archivos en commit `1c3dfca`: corpus psicoeducativo UNSCH + segmentador semántico puro, puertos `RagRepositoryPort`/`RagRetrieverPort`, `PrismaRagRepository` con SQL parametrizado `pgvector <=> HNSW` y `tsvector` español, Worker BullMQ `RagIndexProcessor`, servicio `PgVectorRetriever`, `@Global()` `RagModule` en `AppModule`, prueba unitaria `semantic-chunker.spec.ts` y prueba de integración real `rag-pgvector.integration.spec.ts`)

## Specs

- **S1 (`RF-AI-02` — Corpus curado UNSCH y segmentador semántico puro):** Definir el corpus psicoeducativo UNSCH en español cubriendo ansiedad ante exámenes (`ANXIETY`), desánimo/activación conductual (`MOOD`), burnout/sobrecarga académica (`ACADEMIC_BURNOUT`), higiene del sueño en amanecidas (`SLEEP`) y contención/apoyo presencial UNSCH (`GENERAL`), junto al segmentador semántico puro `chunkMarkdownSemantically` (respetando encabezados/párrafos/oraciones, estimando `tokenCount` y sin dependencias NestJS/infra).
- **S2 (`RF-AI-02` — Worker BullMQ `RagIndexProcessor` en cola `rag.index`):** Implementar `RagIndexProcessor` escuchando `QUEUE_NAMES.RAG_INDEX` (`rag.index`) con `QueuePort`, segmentando documentos de `knowledge_documents`, solicitando vectores de `768` dimensiones vía `AiRouterPort.embedTexts` e insertando `knowledge_chunks` en transacción PostgreSQL (`::vector(768)` o modo fallback léxico seguro si `embedTexts` degrada), actualizando `index_status = 'INDEXED'`.
- **S3 (`RF-AI-02 CA-01` — `PgVectorRetriever` con distancia coseno `<=>` `HNSW` y fallback `tsvector`):** Implementar `PgVectorRetriever` (`RAG_RETRIEVER_PORT`) ejecutando consulta parametrizada por distancia coseno `<=>` sobre `knowledge_chunks.embedding` (filtrable opcionalmente por `dimensionTags`) y conmutando automáticamente a búsqueda léxica PostgreSQL `to_tsvector('spanish', ...)` cuando el proveedor de embeddings no esté disponible (`05-especificacion-api-e-ia.md:187`).
- **S4 (Verificación real obligatoria en PostgreSQL `pgvector` + Redis BullMQ):** Indexar el corpus UNSCH vía cola real `rag.index` en Docker PostgreSQL 16 (`pgvector`) + Redis 7, verificando que la consulta `"insomnio por estudiar de madrugada antes de parciales"` recupere en el `top-3` los fragmentos de sueño (`SLEEP`) y estrés/ansiedad académica (`ACADEMIC_BURNOUT`/`ANXIETY`), tanto por distancia coseno `pgvector` como en fallback léxico `tsvector`, y validando filtrado por `dimensionTags`.

## Tasks

- [x] **MC-AI-002**: Implementar corpus UNSCH + segmentador puro, puertos RAG, `PrismaRagRepository` (`pgvector` + `tsvector`), Worker BullMQ `RagIndexProcessor`, `PgVectorRetriever`, `@Global()` `RagModule`, pruebas unitarias y suite de integración real focalizada en `MC-AI-002`
  - **Linked:** `S1`, `S2`, `S3`, `S4`
  - **Dependencias:** `MC-AI-001`, `MC-INF-002`
  - **Route:** `inline + verified` (`Risk: item 1, 3 & 4` — SQL nativo parametrizado sobre `knowledge_chunks`/`pgvector`, puerto `@Global()` `RAG_RETRIEVER_PORT` y procesamiento asíncrono BullMQ `rag.index`)
  - **Evidencia `RED -> GREEN`:** `RED` observado (`2 failed (2)` antes de implementar `semantic-chunker`/`PgVectorRetriever`); `GREEN` focalizado exclusivo de `MC-AI-002` (`prettier --check`, `pnpm --filter @campusmente/api run typecheck`, `eslint` sobre los 10 archivos de `MC-AI-002` y `vitest run src/modules/rag/domain/semantic-chunker.spec.ts test/integration/rag-pgvector.integration.spec.ts` → `2 passed (2)`, `4 passed (4)` en `6.73s`). Dictamen independiente (`MC-AI-002 Independent Verifier`, `1fca6cfe`): `PASS` en `S1`, `S2`, `S3`, `S4` con `0` bloqueadores (`4/4` en `6.16s`).
  - **Commit:** `1c3dfca`

## Log

- **L1 (2026-12-04):** `"si"` (confirmando `MC-AI-002`) — Documento ODD y espejo completo en Engram creados antes de iniciar el ciclo TDD (`RED -> GREEN -> REFACTOR`) focalizado exclusivamente en `MC-AI-002`.
- **L2 (Cierre `MC-AI-002` - 2026-12-04):** Commit `1c3dfca` (`10` archivos, `1293+`). Comprobaciones focalizadas de `MC-AI-002` (`prettier`, `api typecheck`, `eslint`, `semantic-chunker.spec` `2/2`, `rag-pgvector.integration.spec` `2/2`) en verde + dictamen `PASS` (`0` bloqueadores) en `S1–S4` del verificador independiente (`1fca6cfe`). Compuerta global diferida al cierre del Bloque 3 según regla `3.5`. Pendiente confirmación explícita para `MC-AI-003`.
