# Evidencia de Aceptación: CM-RAG-003 — Indexar únicamente contenido permitido

- **Tarea:** CM-RAG-003 (Bloque F7 — RAG y Seis Tareas del Copiloto)
- **Especificación vinculada:** S3 ("Borrador/APPROVED sin publicar/archivado no indexa; reindexación conserva fuente y no toca datos personales.")
- **Fecha:** 2026-11-03
- **Rama:** `feature/f7-copilot-rag-llm`

---

## 1. Criterios Comprobados

1. **Borrador / APPROVED sin publicar / archivado no indexa**:
   - Función [`canIndexVersion`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/embeddings.ts) y validación en [`RagService.processIndexJob`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/rag/rag.service.ts):
     * Versiones en estado `DRAFT`, `IN_REVIEW`, `APPROVED` (sin `publishedAt` o no publicadas) y `ARCHIVED` son explícitamente rechazadas con `BadRequestException`.
     * Solo versiones con `status === "PUBLISHED"`, fecha `publishedAt` no nula y `archivedAt === null` son autorizadas para indexación vectorial.
2. **Reindexación invalida fragmentos previos a STALE**:
   - Cuando se indexa una nueva versión de un recurso (`ContentResource`), `RagService.processIndexJob` transiciona atómicamente todos los chunks activos anteriores de ese recurso a estado `STALE`, garantizando que nunca se sirvan fragmentos obsoletos o desactualizados.
3. **Conservación de fuente interna y versión para auditoría**:
   - [`mapToRetrievedChunkDto`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/embeddings.ts) y [`RagService.getActivePublishedChunks`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/rag/rag.service.ts):
     * Cada fragmento recuperado (`RetrievedChunkDto`) preserva y transporta obligatoriamente: `sourceReference` (cita de la guía institucional), `versionNumber` (número de versión), `title` y `category`.
     * Cumple estrictamente con RF-LLM-03/CA-02, RF-CONT-07/CA-02 y RNF-LLM-05/CA-02.
4. **Cero contacto con datos personales de estudiantes**:
   - `assertEmbeddingsPayloadAllowed` intercepta cualquier texto con DNI, identificadores de alumnos, puntajes clínicos (PHQ-9/GAD-7) o notas de consulta privada arrojando `EmbeddingPayloadProhibitedError`. El motor RAG opera exclusivamente sobre contenido psicoeducativo general institucional.

---

## 2. Métricas de Pruebas Enfocadas (Preferencia #451)

- **Pruebas enfocadas anteriores (Línea base CM-RAG-002)**: 31 pruebas pasando (19 en `embeddings.spec.ts` + 12 en `rag.service.spec.ts`).
- **Nuevas pruebas añadidas en CM-RAG-003**: 6 pruebas (2 en `embeddings.spec.ts` + 4 en `rag.service.spec.ts`).
- **Total acumulado en el bloque F7**: **37 pruebas pasando** (21 en `embeddings.spec.ts` + 16 en `rag.service.spec.ts`).
- **Resultado pass/fail**: 37/37 pasando (100% éxito, 0 fallos).
- **Typecheck**: 100% limpio en contracts y api (`tsc --noEmit` exit code 0).
- **Límites arquitectónicos**: OK (`node scripts/check-boundaries.mjs`).

