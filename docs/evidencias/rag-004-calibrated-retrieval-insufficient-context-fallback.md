# Evidencia de Aceptación: CM-RAG-004 — Implementar retrieval y calibración

- **Tarea:** CM-RAG-004 (Bloque F7 — RAG y Seis Tareas del Copiloto)
- **Especificación vinculada:** S4 ("Pruebas calibradas documentan relevancia; fuente retirada no llega aunque índice atrasado; insuficiencia fallback.")
- **Fecha:** 2026-11-03
- **Rama:** `feature/f7-copilot-rag-llm`

---

## 1. Criterios Comprobados

1. **Búsqueda Semántica Calibrada por Similitud de Coseno**:
   - [`RagService.retrieveContext`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/rag/rag.service.ts#L295-L380) y [`rankChunksBySimilarity`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/embeddings.ts#L525-L585):
     * Genera el embedding de la consulta y obtiene fragmentos activos publicados.
     * Calcula similitud de coseno, ordena de forma descendente y aplica el umbral calibrado `DEFAULT_SIMILARITY_THRESHOLD = 0.65` con límite `DEFAULT_TOP_K = 4`.
     * Cada fragmento recuperado (`RetrievedChunkDto`) transporta `sourceReference` (fuente institucional), `versionNumber`, `title`, `category` y `similarity` (RF-LLM-03/CA-01, RF-LLM-03/CA-02).
2. **Fallback Seguro de Insuficiencia de Contexto**:
   - Si ningún fragmento alcanza el umbral de relevancia (0.65) o no existe contenido en la biblioteca institucional aplicable a la consulta:
     * El sistema retorna `hasSufficientContext: false` y activa [`RAG_INSUFFICIENT_CONTEXT_FALLBACK`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/embeddings.ts#L508-L515).
     * Entrega mensaje institucional seguro: *"No encontramos información institucional suficiente en la biblioteca aprobada para responder a esta consulta con certeza..."* y acciones sugeridas `["OPEN_CAMPUS_RESOURCES", "CONSULT_PROFESSIONAL"]`.
     * **No inventa respuestas clínicas** ni alucina contenido fuera de la biblioteca (RF-LLM-03/CA-03, RNF-LLM-05/CA-03, HU-LLM-04/CA-02).
3. **Exclusión Estricta de Fuentes Retiradas (Índice Atrasado)**:
   - Si una guía es archivada pero el job físico de base de datos sufre retraso, `retrieveContext` valida `version.status === "PUBLISHED"` y `version.archivedAt == null`, excluyendo de inmediato cualquier fragmento de la versión retirada.
4. **Calibración y Validación con Corpus Sintético**:
   - Probado contra el corpus de referencia [embedding-corpus.fixture.ts](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/tests/fixtures/embedding-corpus.fixture.ts) demostrando discriminación semántica efectiva entre consultas legítimas de bienestar vs consultas administrativas o ajenas.
5. **Guardrails de Privacidad en Búsqueda**:
   - `retrieveContext` intercepta cualquier texto de consulta que contenga marcadores clínicos (PHQ-9, GAD-7, diagnósticos) o datos personales con `assertEmbeddingsPayloadAllowed`, previniendo fugas al vectorizador.

---

## 2. Métricas de Pruebas Enfocadas (Preferencia #451 — Cadencia Rápida)

- **Pruebas enfocadas anteriores (Línea base CM-RAG-003)**: 37 pruebas pasando (21 en `embeddings.spec.ts` + 16 en `rag.service.spec.ts`).
- **Nuevas pruebas añadidas en CM-RAG-004**: 7 pruebas (3 en `embeddings.spec.ts` + 4 en `rag.service.spec.ts`).
- **Total acumulado en el Bloque F7**: **44 pruebas pasando** (24 en contracts + 20 en api/rag) ejecutadas en **~3.1 segundos**.
- **Resultado pass/fail**: 44/44 pasando (100% éxito, 0 fallos).
- **Typecheck**: 100% limpio en contracts y api (`tsc --noEmit` exit code 0).
- **Límites arquitectónicos**: OK (`node scripts/check-boundaries.mjs`).

