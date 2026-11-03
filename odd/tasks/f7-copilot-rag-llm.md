# Bloque F7 — RAG y Seis Tareas del Copiloto
Feature: Motor RAG sobre contenido aprobado, configuración y compatibilidad de embeddings, contratos y guardrails del copiloto LLM, intercepción de crisis y resiliencia (Backend).
Branch: `feature/f7-copilot-rag-llm`

## Specs

- S1: "Comparación reproducible y decisión explícita; mock etiquetado no cierra tarea; modelo configurado con dimensión compatible (CM-RAG-001)."
- S2: "No mezclar embeddings; crash/retry no duplica chunks; estado archivado sigue excluido durante atraso (CM-RAG-002)."
- S3: "Borrador/APPROVED sin publicar/archivado no indexa; reindexación conserva fuente y no toca datos personales (CM-RAG-003)."
- S4: "Pruebas calibradas documentan relevancia; fuente retirada no llega aunque índice atrasado; insuficiencia fallback (CM-RAG-004)."
- S5: "Menú y DTO comparten códigos; tarea desconocida denegada; texto de prompts no expuesto ni secreto en instrucción (CM-LLM-001)."
- S6: "Spy demuestra campos sensibles ausentes; web build sin key; cambiar adapter no cambia crisis/QR (CM-LLM-002)."
- S7: "Entradas críticas/sensibles no llaman proveedor; canarios en payload=0; FP/FN/paráfrasis documentadas (CM-LLM-003)."
- S8: "Mocks prohibidos reemplazados; action ajena descartada; fuente inexistente no presentada como validada (CM-LLM-004)."
- S9: "Fallas simuladas mantienen flujos no IA; estado FALLBACK/MOCK explícito, sin respuesta falsamente atribuida a Gemini (CM-LLM-005)."
- S10: "Bloqueo temprano se registra sin FK inexistente; logs/DB no contienen entradas/salidas completas (CM-LLM-006)."
- S11: "Contrato integración por cada decisión de entrada/salida; crisis cero Gemini y no respuestas normales previas (CM-LLM-007)."
- S12: "Cada tarea tiene recorrido útil; sin consent no invoca API; pérdida proveedor permite recursos/ficha (CM-LLM-008)."
- S13: "Cancelar no escribe; editar conserva source correcto; proveedor no ve ficha completada (CM-LLM-009)."
- S14: "Reporte con cada ID/modelo/prompts/fuentes/called; 100% aplica solo corpus ejecutado; fallos P0 bloquean integración real (CM-LLM-010)."
- S15: "Evidencia real de modelo y retrieval; credencial ausente= BLOQUEADO, no PASS ni resultado inventado (CM-LLM-011)."

## Tasks

- [x] **CM-RAG-001**: Elegir y registrar modelo de embeddings (linked `S1`, route `inline`, commit `3184635`, evidence: `docs/evidencias/rag-001-embedding-model-decision.md`)
- [x] **CM-RAG-002**: Indexar recursos de psicoeducación con pgvector (linked `S2`, route `inline`, commit `e7f4bca`, evidence: `docs/evidencias/rag-002-chunks-pgvector-idempotent-jobs.md`)
- [x] **CM-RAG-003**: Excluir borradores y recursos no aprobados del índice (linked `S3`, route `inline`, commit `c04ecc8`, evidence: `docs/evidencias/rag-003-published-only-source-provenance.md`)
- [x] **CM-RAG-004**: Búsqueda semántica calibrada y fallback de contexto (linked `S4`, route `inline`, commit `6ff7dd5`, evidence: `docs/evidencias/rag-004-calibrated-retrieval-insufficient-context-fallback.md`)
- [x] **CM-LLM-001**: Definir tareas permitidas del copiloto y DTOs de orientación (linked `S5`, route `inline`, commit `b2d8ddc`, evidence: `docs/evidencias/llm-001-six-tasks-and-orientation-dtos.md`)
- [x] **CM-LLM-002**: Configurar cliente Gemini con API key protegida y sin fugas (linked `S6`, route `inline`, commit `4dd719d`, evidence: `docs/evidencias/llm-002-gemini-provider-port-and-allowed-payload.md`)
- [ ] **CM-LLM-003**: Interceptar crisis en el copiloto con derivación inmediata (linked `S7`, route `inline`, commit pending)
- [ ] **CM-LLM-004**: Implementar adapter de Gemini para tareas autorizadas (linked `S8`, route `inline`, commit pending)
- [ ] **CM-LLM-005**: Manejar fallos de Gemini con respuestas de contingencia (linked `S9`, route `inline`, commit pending)
- [ ] **CM-LLM-006**: Auditar interacciones del copiloto sin almacenar datos clínicos (linked `S10`, route `inline`, commit pending)
- [ ] **CM-LLM-007**: Contratos de orientación y validación de prompts (linked `S11`, route `inline`, commit pending)
- [ ] **CM-LLM-008**: Consentimiento de IA y fallback sin consentimiento (linked `S12`, route `inline`, commit pending)
- [ ] **CM-LLM-009**: Aislamiento de fichas y edición sin fuga de datos (linked `S13`, route `inline`, commit pending)
- [ ] **CM-LLM-010**: Reporte de evaluación y corpus de pruebas de mitigación (linked `S14`, route `inline`, commit pending)
- [ ] **CM-LLM-011**: Verificación con credenciales reales y manejo de entorno bloqueado (linked `S15`, route `inline`, commit pending)

## Log

- **L1 (Original):** "continuemos con el bloque 7" -> Autorización explícita para iniciar el bloque F7 (RAG y Seis Tareas del Copiloto — Backend) con ejecución estricta tarea por tarea bajo TDD.
- **L2 (CM-RAG-001):** Decisión y registro formal de ADR-020 para modelo de embeddings. Adoptado Google text-embedding-004 (768 dimensiones fijas) como modelo primario de producción y el adaptador sintético determinista synthetic-hash-768 (etiquetado isMock: true) para pruebas y CI sin llamadas externas. Implementado catálogo de modelos, compatibilidad exacta de dimensiones (assertEmbeddingDimensionCompatible), guardrails estrictos de privacidad (assertEmbeddingsPayloadAllowed que bloquea con EmbeddingPayloadProhibitedError cualquier texto o metadata con evaluaciones PHQ-9/GAD-7, diagnósticos, notas de consulta y datos personales de estudiantes), corpus sintético de calibración reproducible en tests/fixtures/embedding-corpus.fixture.ts, y validación estricta de variables de entorno en packages/config. 16 nuevas pruebas pasando (14 en contracts + 2 en config), 1002 pruebas acumuladas monorepo-wide.
- **L3 (CM-RAG-002):** Modelado e implementación de fragmentación semántica y jobs reintentables de embeddings con pgvector (ContentChunk y EmbeddingJob). Idempotencia estricta mediante dedupKey determinista tanto en jobs como en chunks individuales, garantizando que crash o retry no duplique registros. Control de outbox con retries acotados (maxRetries=3) y estado FAILED ante fallos recurrentes. Aislamiento estricto de embeddings que prohíbe mezclar modelos o dimensiones (assertNoMixedEmbeddings), y filtro en tiempo de servicio (filterActivePublishedChunks) que excluye de inmediato versiones retiradas o archivadas incluso con atraso en el job de procesamiento. 18 nuevas pruebas pasando (5 en contracts + 12 en api/rag + 1 en prisma-schema-mapping), acumulando 1020 pruebas en el monorepo (1357 en la suite global total).
- **L4 (CM-RAG-003):** Implementada restricción estricta de indexación (canIndexVersion) que prohíbe indexar borradores (DRAFT), en revisión (IN_REVIEW), APPROVED sin publicar y archivados (ARCHIVED), autorizando únicamente versiones formalmente PUBLISHED vigentes. Al reindexar una nueva versión de un recurso, los fragmentos anteriores de ese recurso pasan atómicamente a STALE. La recuperación de fragmentos (RetrievedChunkDto / mapToRetrievedChunkDto) preserva obligatoriamente la referencia interna a la fuente (sourceReference), número de versión y título para auditoría (RF-LLM-03/CA-02, RF-CONT-07/CA-02). Se ratifica la prohibición total de tocar o indexar datos personales de estudiantes o puntajes clínicos. 6 nuevas pruebas pasando (2 en contracts + 4 en api/rag), acumulando 37 pruebas enfocadas en el Bloque F7.
- **L5 (CM-RAG-004):** Implementado motor de búsqueda semántica calibrada (RagService.retrieveContext) con similitud de coseno, umbral calibrado (DEFAULT_SIMILARITY_THRESHOLD = 0.65) y límite de fragmentos (DEFAULT_TOP_K = 4). Preservación obligatoria de la referencia a la fuente institucional (sourceReference), versión y categoría en cada fragmento recuperado (RetrievedChunkDto). Implementado fallback seguro ante insuficiencia de contexto (RAG_INSUFFICIENT_CONTEXT_FALLBACK) que evita alucinaciones o invención clínica si no hay fuentes que superen el umbral. Exclusión estricta de fuentes archivadas ante índice atrasado y protección de privacidad ante consultas con datos clínicos. 7 nuevas pruebas pasando (3 en contracts + 4 en api/rag), acumulando 44 pruebas enfocadas en el Bloque F7 ejecutadas en ~3.1s.
- **L6 (CM-LLM-001):** Definido el catálogo único y cerrado de seis tareas de orientación (UNDERSTAND_ORIENTATION, KNOW_VISIT_PROCESS, PREPARE_VISIT, ORGANIZE_QUESTIONS, EXPLORE_RESOURCE, GUIDED_BASIC_EXERCISE), prohibiendo explícitamente el alias heredado ASK_ABOUT_PROCESS y cualquier intento de chat libre o terapia autónoma. Implementado el menú seguro para clientes sin filtración de instrucciones de prompt de sistema ni credenciales. Definido el catálogo de prompts versionados (v1.0.0) con gobernanza, responsable, fecha de revisión y prohibición explícita de diagnósticos y prescripciones. Creado el endpoint y servicio de orientación en apps/api/src/orientation/ con validación estricta de DTOs (SafeOrientationRequest, límite de 500 caracteres, bloqueo de inyección clínica) y sanitización de respuesta (SafeOrientationResponse). 20 nuevas pruebas pasando (14 en contracts + 6 en api/orientation), acumulando 64 pruebas enfocadas en el Bloque F7. Commit b2d8ddc.
- **L7 (CM-LLM-002):** Creado el puerto de abstracción OrientationAssistantPort y los adaptadores MockGeminiOrientationAdapter (modo MOCK sintético determinista para tests/CI) y GeminiOrientationAdapter (modo GEMINI para llamadas reales con GEMINI_API_KEY). Implementada la whitelist estricta AllowedGeminiPayload y la función assertSafeGeminiPayload que detecta y bloquea con ProhibitedPayloadError cualquier intento de serializar User, studentId, email, evaluaciones PHQ-9/GAD-7, diagnósticos, fichas de preparación, tokens QR o crisis. Prueba forense Spy demuestra que el payload enviado por HTTP contiene cero datos sensibles o identificables. Verificado que el web build carece de API key (validateWebEnv) y que intercambiar adaptadores no altera el motor de crisis ni los pases QR. 13 nuevas pruebas pasando (6 contracts + 1 config + 6 api/orientation), acumulando 70 pruebas enfocadas en el Bloque F7. Commit 4dd719d.



