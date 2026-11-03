# Evidencia de Aceptación: CM-RAG-002 — Modelar chunks y jobs reintentables

- **Tarea:** CM-RAG-002 (Bloque F7 — RAG y Seis Tareas del Copiloto)
- **Especificación vinculada:** S2 ("No mezclar embeddings; crash/retry no duplica chunks; estado archivado sigue excluido durante atraso.")
- **Fecha:** 2026-11-03
- **Rama:** `feature/f7-copilot-rag-llm`

---

## 1. Criterios Comprobados

1. **No mezclar embeddings**:
   - [`assertNoMixedEmbeddings`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/embeddings.ts) y [`assertEmbeddingDimensionCompatible`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/embeddings.ts): verifican que el modelo y la dimensión consultada coincidan estrictamente con el modelo indexado. Si se intenta consultar con un modelo o dimensión distinta (ej. 1536 o `synthetic-hash-768` frente a `text-embedding-004`), se arroja `EmbeddingDimensionMismatchError`.
2. **Crash / retry no duplica chunks (Idempotencia estricta)**:
   - Los modelos Prisma `ContentChunk` y `EmbeddingJob` incorporan claves deterministas únicas (`dedupKey = buildChunkDedupKey(contentVersionId, modelId, chunkIndex)` y `dedupKey = buildJobDedupKey(contentVersionId, jobType, modelId)`).
   - `RagService.processIndexJob` ejecuta un `upsert` transaccional sobre cada fragmento. Si un job falla a mitad de camino o se reejecuta tras un crash, la reejecución actualiza los registros existentes sin duplicar filas en la tabla `content_chunks`.
3. **Estado archivado sigue excluido durante atraso**:
   - `RagService.getActivePublishedChunks` aplica [`filterActivePublishedChunks`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/embeddings.ts).
   - Si una versión de contenido pasa a estado `ARCHIVED` (o tiene `archivedAt` no nulo), incluso si el job asíncrono de archivado aún no se ha procesado y el chunk físico sigue con `status: "ACTIVE"`, la consulta en tiempo de servicio lo excluye de manera estricta e inmediata.
4. **Resiliencia y reintentos acotados (Outbox)**:
   - `RagService.handleJobFailure` registra el mensaje de error e incrementa `retries`. Si supera `maxRetries` (por defecto 3), transiciona el job a `status: "FAILED"`. Si es menor, lo mantiene en `PENDING` para su reintento seguro.
5. **Guardrails de privacidad mantenidos**:
   - Antes de iniciar la fragmentación o generación vectorial, `processIndexJob` ejecuta `assertEmbeddingsPayloadAllowed`, impidiendo que textos con puntajes clínicos (PHQ-9/GAD-7) o datos privados de alumnos sean vectorizados.

---

## 2. Métricas de Pruebas

- **Pruebas anteriores (Línea base CM-RAG-001)**: 1002 pruebas pasando.
- **Nuevas pruebas añadidas en CM-RAG-002**: 18 pruebas (5 en `@campusmente/contracts` + 12 en `@campusmente/api/src/rag` + 1 en `prisma-schema-mapping`).
- **Total acumulado en el monorepo**: **1020 pruebas pasando** (suite global total: 1357 pruebas pasando, 0 fallos).
- **Resultado pass/fail**: 100% éxito (0 fallos).
- **Typecheck**: 100% limpio en todo el monorepo (`tsc --noEmit` exit code 0).
- **Límites arquitectónicos**: OK (`node scripts/check-boundaries.mjs`).

