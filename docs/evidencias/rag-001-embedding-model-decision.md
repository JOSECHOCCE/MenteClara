# Evidencia de Aceptación: CM-RAG-001 — Elegir y registrar modelo de embeddings

- **Tarea:** CM-RAG-001 (Bloque F7 — RAG y Seis Tareas del Copiloto)
- **Especificación vinculada:** S1 ("Comparación reproducible y decisión explícita; mock etiquetado no cierra tarea; modelo configurado con dimensión compatible.")
- **Decisión formal:** [ADR-020 — Modelo y Configuración de Embeddings para RAG](../decisiones/ADR-020-embeddings.md)
- **Fecha:** 2026-11-03
- **Rama:** `feature/f7-copilot-rag-llm`

---

## 1. Criterios Comprobados

1. **Comparación reproducible y decisión explícita**:
   - Se evaluaron cuatro alternativas: Google `text-embedding-004`, OpenAI `text-embedding-3-small`, modelos locales en contenedor (`bge-m3`/`e5-small`) y adaptador sintético determinista `synthetic-hash-768`.
   - Se adoptó Google `text-embedding-004` con dimensión fija de **768** por calidad semántica en español, bajo costo en la infraestructura existente de Gemini y balance óptimo de memoria en `pgvector`.
2. **Mock etiquetado no cierra tarea**:
   - `synthetic-hash-768` está explícitamente etiquetado como `isMock: true` y proveedor `synthetic`. No reemplaza la integración real de producción pero asegura determinismo y reproducibilidad al 100% en entornos CI/CD sin credenciales externas.
3. **Dimensión compatible y validada**:
   - Función `assertEmbeddingDimensionCompatible` valida que el modelo seleccionado y la dimensión configurada coincidan exactamente en 768. Si difiere (ej. 1536 o 512), arroja `EmbeddingDimensionMismatchError`.
   - `packages/config` valida la dimensión en `ApiEnvSchema.superRefine`, rechazando configuraciones incompatibles.
4. **Guardrail estricto de privacidad**:
   - Función `assertEmbeddingsPayloadAllowed` intercepta y rechaza cualquier texto con marcadores clínicos (PHQ-9, GAD-7, diagnósticos, notas de consulta privada) o metadatos con identificadores personales de estudiantes (`studentId`, `userId`, `targetEntity: ASSESSMENT_RESULT`). Solo se permite contenido psicoeducativo general aprobado.
5. **Corpus sintético de calibración**:
   - Creado en `tests/fixtures/embedding-corpus.fixture.ts` con 5 categorías temáticas (ansiedad, estrés, sueño, primera visita, recursos de bienestar) y consultas esperadas vs no relacionadas.

---

## 2. Métricas de Pruebas

- **Pruebas anteriores (Línea base Monorepo)**: 986 pruebas pasando.
- **Nuevas pruebas añadidas en CM-RAG-001**: 16 pruebas (14 en `@campusmente/contracts` + 2 en `@campusmente/config`).
- **Total acumulado en el monorepo**: **1002 pruebas pasando** (0 fallos).
- **Resultado pass/fail**: 1002/1002 pasando (100% éxito).
- **Typecheck**: 100% limpio en `@campusmente/contracts` y `@campusmente/config`.
- **Límites arquitectónicos**: OK (`node scripts/check-boundaries.mjs`).

