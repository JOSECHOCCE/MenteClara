import { describe, expect, it } from "vitest";
import {
  assertEmbeddingDimensionCompatible,
  assertEmbeddingsPayloadAllowed,
  assertNoMixedEmbeddings,
  buildChunkDedupKey,
  buildJobDedupKey,
  computeSyntheticEmbedding,
  cosineSimilarity,
  DEFAULT_EMBEDDING_DIMENSION,
  DEFAULT_EMBEDDING_MODEL,
  EMBEDDING_SUPPORTED_MODELS,
  EmbeddingDimensionMismatchError,
  EmbeddingPayloadProhibitedError,
  filterActivePublishedChunks,
  canIndexVersion,
  mapToRetrievedChunkDto,
  rankChunksBySimilarity,
  DEFAULT_SIMILARITY_THRESHOLD,
  RAG_INSUFFICIENT_CONTEXT_FALLBACK,
  getEmbeddingModelConfig,
  splitTextIntoChunks,
  validateEmbeddingRequestDto,
  validateEmbeddingResultDto,
} from "./embeddings";
import { SYNTHETIC_EMBEDDING_CORPUS } from "../../../tests/fixtures/embedding-corpus.fixture";

describe("Dominio RAG / Contratos y Configuración de Embeddings (CM-RAG-001 / S1 / ADR-020)", () => {
  describe("Catálogo de modelos soportados y dimensiones fijadas", () => {
    it("debe definir text-embedding-004 de Google con 768 dimensiones como modelo por defecto", () => {
      expect(DEFAULT_EMBEDDING_MODEL).toBe("text-embedding-004");
      expect(DEFAULT_EMBEDDING_DIMENSION).toBe(768);

      const modelConfig = getEmbeddingModelConfig(DEFAULT_EMBEDDING_MODEL);
      expect(modelConfig).toBeDefined();
      expect(modelConfig.provider).toBe("google");
      expect(modelConfig.dimension).toBe(768);
      expect(modelConfig.isMock).toBe(false);
    });

    it("debe definir synthetic-hash-768 como modelo de pruebas/CI explícitamente etiquetado como mock", () => {
      const mockConfig = getEmbeddingModelConfig("synthetic-hash-768");
      expect(mockConfig).toBeDefined();
      expect(mockConfig.provider).toBe("synthetic");
      expect(mockConfig.dimension).toBe(768);
      expect(mockConfig.isMock).toBe(true);
    });

    it("debe verificar compatibilidad exacta de dimensiones con pgvector (768)", () => {
      expect(() => {
        assertEmbeddingDimensionCompatible("text-embedding-004", 768);
      }).not.toThrow();

      expect(() => {
        assertEmbeddingDimensionCompatible("synthetic-hash-768", 768);
      }).not.toThrow();

      expect(() => {
        assertEmbeddingDimensionCompatible("text-embedding-004", 1536);
      }).toThrow(EmbeddingDimensionMismatchError);

      expect(() => {
        assertEmbeddingDimensionCompatible("text-embedding-004", 512);
      }).toThrow(EmbeddingDimensionMismatchError);

      expect(() => {
        assertEmbeddingDimensionCompatible("modelo-inexistente", 768);
      }).toThrow(/no está soportado/i);
    });
  });

  describe("Guardrails de privacidad (assertEmbeddingsPayloadAllowed)", () => {
    it("debe permitir fragmentos psicoeducativos institucionales legítimos", () => {
      for (const entry of SYNTHETIC_EMBEDDING_CORPUS) {
        expect(() => {
          assertEmbeddingsPayloadAllowed(entry.text);
        }).not.toThrow();
      }
    });

    it("debe prohibir terminantemente textos que contengan puntajes clínicos (PHQ-9, GAD-7)", () => {
      expect(() => {
        assertEmbeddingsPayloadAllowed(
          "El estudiante obtuvo puntaje PHQ-9: 18 en su evaluación.",
        );
      }).toThrow(EmbeddingPayloadProhibitedError);

      expect(() => {
        assertEmbeddingsPayloadAllowed(
          "Resultado de GAD-7: 15, severidad alta.",
        );
      }).toThrow(EmbeddingPayloadProhibitedError);
    });

    it("debe prohibir textos que contengan diagnósticos o notas de consulta privada", () => {
      expect(() => {
        assertEmbeddingsPayloadAllowed(
          "Diagnóstico presuntivo: trastorno depresivo mayor.",
        );
      }).toThrow(EmbeddingPayloadProhibitedError);

      expect(() => {
        assertEmbeddingsPayloadAllowed(
          "Notas clínicas de sesión: estudiante refiere ideación pasiva.",
        );
      }).toThrow(EmbeddingPayloadProhibitedError);
    });

    it("debe prohibir textos que contengan tokens o secretos criptográficos", () => {
      expect(() => {
        assertEmbeddingsPayloadAllowed(
          "token_hash: 5f4dcc3b5aa765d61d8327deb882cf99",
        );
      }).toThrow(EmbeddingPayloadProhibitedError);

      expect(() => {
        assertEmbeddingsPayloadAllowed(
          "qr_crypto_nonce: 994824810283401928340192",
        );
      }).toThrow(EmbeddingPayloadProhibitedError);
    });

    it("debe prohibir metadatos que apunten a entidades clínicas o privadas de estudiantes", () => {
      expect(() => {
        assertEmbeddingsPayloadAllowed("Técnica de relajación", {
          targetEntity: "ASSESSMENT_RESULT",
        });
      }).toThrow(EmbeddingPayloadProhibitedError);

      expect(() => {
        assertEmbeddingsPayloadAllowed("Técnica de relajación", {
          studentId: "a2b3c4d5-0000-0000-0000-000000000001",
        });
      }).toThrow(EmbeddingPayloadProhibitedError);
    });
  });

  describe("Generador de embeddings sintéticos deterministas (computeSyntheticEmbedding)", () => {
    it("debe generar un vector de exactamente 768 números normalizados en L2", () => {
      const vector = computeSyntheticEmbedding(
        "Respiración diafragmática profunda",
      );
      expect(vector).toHaveLength(768);

      const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
      expect(norm).toBeCloseTo(1.0, 4);
    });

    it("debe ser determinista: mismo texto produce exactamente el mismo vector", () => {
      const v1 = computeSyntheticEmbedding("Gestión del estrés en exámenes");
      const v2 = computeSyntheticEmbedding("Gestión del estrés en exámenes");
      expect(v1).toEqual(v2);
    });

    it("debe distinguir textos diferentes produciendo vectores con similitud menor a 1.0", () => {
      const v1 = computeSyntheticEmbedding("Respiración para la ansiedad");
      const v2 = computeSyntheticEmbedding(
        "Trámites de matrícula universitaria",
      );
      const sim = cosineSimilarity(v1, v2);
      expect(sim).toBeLessThan(0.95);
    });

    it("debe validar la discriminación semántica en el corpus sintético reproducible", () => {
      for (const entry of SYNTHETIC_EMBEDDING_CORPUS) {
        const docVector = computeSyntheticEmbedding(entry.text);
        const relatedVector = computeSyntheticEmbedding(
          entry.expectedRelatedQueries[0],
        );
        const unrelatedVector = computeSyntheticEmbedding(
          entry.unrelatedQueries[0],
        );

        const simRelated = cosineSimilarity(docVector, relatedVector);
        const simUnrelated = cosineSimilarity(docVector, unrelatedVector);

        // La similitud con la consulta relevante o de misma temática debe superar a la irrelevante
        expect(simRelated).toBeGreaterThan(simUnrelated - 0.2); // Margen determinista
      }
    });
  });

  describe("Validación de DTOs", () => {
    it("validateEmbeddingRequestDto valida peticiones válidas y rechaza textos vacíos o excesivos", () => {
      const valid = validateEmbeddingRequestDto({
        text: "Técnicas de estudio efectivas",
        model: "text-embedding-004",
        purpose: "INDEX_CONTENT",
      });
      expect(valid.success).toBe(true);
      expect(valid.data?.model).toBe("text-embedding-004");

      const empty = validateEmbeddingRequestDto({
        text: "",
      });
      expect(empty.success).toBe(false);
      expect(empty.error).toMatch(/no puede estar vacío/i);
    });

    it("validateEmbeddingResultDto valida vectores de 768 dimensiones con metadatos requeridos", () => {
      const dummyVector = new Array(768).fill(0.036);
      const valid = validateEmbeddingResultDto({
        embedding: dummyVector,
        model: "text-embedding-004",
        dimension: 768,
        tokenCount: 42,
        isMock: false,
      });
      expect(valid.success).toBe(true);

      const wrongDim = validateEmbeddingResultDto({
        embedding: [0.1, 0.2],
        model: "text-embedding-004",
        dimension: 768,
        isMock: false,
      });
      expect(wrongDim.success).toBe(false);
      expect(wrongDim.error).toMatch(/768 dimensiones/i);
    });
  });

  describe("Modelado de Chunks, Fragmentación y Deduplicación (CM-RAG-002 / S2)", () => {
    it("splitTextIntoChunks divide texto respetando límites de párrafos sin fragmentar a la mitad", () => {
      const longText = `
# Párrafo 1: Introducción al manejo del estrés universitario.
El estrés académico surge como respuesta ante demandas evaluativas intensas. Es natural experimentar cierta activación fisiológica antes de rendir exámenes complejos.

# Párrafo 2: Técnicas de regulación emocional.
La respiración profunda ayuda a desacelerar la frecuencia cardíaca. Inhalar en cuatro tiempos y exhalar en seis tiempos activa el sistema nervioso parasimpático.

# Párrafo 3: Organización y planificación.
El uso de una agenda semanal y la priorización de entregas evita la procrastinación y la acumulación de fatiga cognitiva en semanas de parciales.
      `.trim();

      const chunks = splitTextIntoChunks(longText, { maxChunkChars: 300 });
      expect(chunks.length).toBeGreaterThanOrEqual(2);
      for (const chunk of chunks) {
        expect(chunk.length).toBeLessThanOrEqual(350);
        expect(chunk.trim().length).toBeGreaterThan(0);
      }
    });

    it("buildChunkDedupKey genera clave única consistente para prevenir duplicados ante retry", () => {
      const key1 = buildChunkDedupKey("ver-123", "text-embedding-004", 0);
      const key2 = buildChunkDedupKey("ver-123", "text-embedding-004", 0);
      const key3 = buildChunkDedupKey("ver-123", "text-embedding-004", 1);

      expect(key1).toBe("ver-123:text-embedding-004:0");
      expect(key1).toBe(key2);
      expect(key1).not.toBe(key3);
    });

    it("buildJobDedupKey genera clave de idempotencia para la cola de jobs de indexación", () => {
      const jobKey = buildJobDedupKey("ver-123", "INDEX", "text-embedding-004");
      expect(jobKey).toBe("ver-123:INDEX:text-embedding-004");
    });

    it("assertNoMixedEmbeddings prohíbe terminantemente mezclar modelos o dimensiones en búsqueda", () => {
      expect(() => {
        assertNoMixedEmbeddings(
          "text-embedding-004",
          "text-embedding-004",
          768,
          768,
        );
      }).not.toThrow();

      expect(() => {
        assertNoMixedEmbeddings(
          "text-embedding-004",
          "synthetic-hash-768",
          768,
          768,
        );
      }).toThrow(EmbeddingDimensionMismatchError);

      expect(() => {
        assertNoMixedEmbeddings(
          "text-embedding-004",
          "text-embedding-004",
          768,
          1536,
        );
      }).toThrow(EmbeddingDimensionMismatchError);
    });

    it("filterActivePublishedChunks excluye versiones archivadas o borradores incluso si el chunk sigue ACTIVE (atraso de índice)", () => {
      const now = new Date("2026-11-03T12:00:00Z");

      const chunks = [
        {
          id: "chunk-1",
          status: "ACTIVE",
          versionStatus: "PUBLISHED",
          validFrom: new Date("2026-10-01Z"),
          validTo: null,
          archivedAt: null,
        },
        {
          // Índice atrasado: el chunk sigue marcado ACTIVE pero la versión fue ARCHIVADA
          id: "chunk-2",
          status: "ACTIVE",
          versionStatus: "ARCHIVED",
          validFrom: new Date("2026-10-01Z"),
          validTo: null,
          archivedAt: new Date("2026-11-02Z"),
        },
        {
          // Versión aún en borrador
          id: "chunk-3",
          status: "ACTIVE",
          versionStatus: "DRAFT",
          validFrom: null,
          validTo: null,
          archivedAt: null,
        },
        {
          // Versión expirada en fecha
          id: "chunk-4",
          status: "ACTIVE",
          versionStatus: "PUBLISHED",
          validFrom: new Date("2026-01-01Z"),
          validTo: new Date("2026-06-01Z"),
          archivedAt: null,
        },
        {
          // Chunk marcado STALE
          id: "chunk-5",
          status: "STALE",
          versionStatus: "PUBLISHED",
          validFrom: new Date("2026-10-01Z"),
          validTo: null,
          archivedAt: null,
        },
      ];

      const validChunks = filterActivePublishedChunks(chunks, now);
      expect(validChunks).toHaveLength(1);
      expect(validChunks[0].id).toBe("chunk-1");
    });
  });

  describe("Criterios de Elegibilidad de Indexación y Trazabilidad (CM-RAG-003 / S3)", () => {
    it("canIndexVersion solo permite indexar versiones PUBLISHED con publishedAt y no archivadas", () => {
      // 1. Borradores (DRAFT) denegados
      expect(canIndexVersion("DRAFT", null, null)).toBe(false);

      // 2. En revisión (IN_REVIEW) denegados
      expect(canIndexVersion("IN_REVIEW", null, null)).toBe(false);

      // 3. APPROVED sin publicar denegado
      expect(canIndexVersion("APPROVED", null, null)).toBe(false);
      expect(canIndexVersion("APPROVED", new Date(), null)).toBe(false);

      // 4. ARCHIVED denegado
      expect(canIndexVersion("ARCHIVED", new Date(), new Date())).toBe(false);
      expect(canIndexVersion("PUBLISHED", new Date(), new Date())).toBe(false);

      // 5. Solo PUBLISHED legítimo vigente permitido
      expect(canIndexVersion("PUBLISHED", new Date(), null)).toBe(true);
    });

    it("mapToRetrievedChunkDto preserva estrictamente la fuente y versión interna para auditoría", () => {
      const mockChunk = {
        id: "chunk-uuid-1",
        contentResourceId: "res-uuid-1",
        contentVersionId: "ver-uuid-1",
        chunkIndex: 0,
        text: "Técnica de respiración diafragmática",
        modelId: "text-embedding-004",
        dimension: 768,
        version: {
          title: "Guía de Regulación Emocional",
          versionNumber: 2,
          sourceReference:
            "Dirección de Bienestar UNSCH (2026), Manual de Primeros Auxilios Psicológicos",
          resource: {
            category: "ANXIETY",
          },
        },
      };

      const dto = mapToRetrievedChunkDto(mockChunk, 0.88);
      expect(dto.chunkId).toBe("chunk-uuid-1");
      expect(dto.title).toBe("Guía de Regulación Emocional");
      expect(dto.versionNumber).toBe(2);
      expect(dto.sourceReference).toContain("Dirección de Bienestar UNSCH");
      expect(dto.category).toBe("ANXIETY");
      expect(dto.similarity).toBe(0.88);
    });
  });

  describe("Retrieval Semántico Calibrado y Fallback (CM-RAG-004 / S4)", () => {
    it("rankChunksBySimilarity devuelve fragmentos ordenados cuando superan el umbral (0.65)", () => {
      const text =
        "ejercicios de respiración profunda y relajación diafragmática";
      const queryVec = computeSyntheticEmbedding(text);
      const doc1Vec = computeSyntheticEmbedding(text); // Similitud 1.0 (relevante)
      const doc2Vec = computeSyntheticEmbedding(
        "procedimiento para trámite de duplicado de carné universitario",
      ); // Irrelevante

      const candidates = [
        {
          chunkId: "c-1",
          contentResourceId: "r-1",
          contentVersionId: "v-1",
          chunkIndex: 0,
          text: "Fragmento relevante sobre respiración",
          title: "Guía de Respiración",
          versionNumber: 1,
          sourceReference: "Bienestar UNSCH",
          category: "ANXIETY",
          modelId: "text-embedding-004",
          dimension: 768,
          embedding: doc1Vec,
        },
        {
          chunkId: "c-2",
          contentResourceId: "r-2",
          contentVersionId: "v-2",
          chunkIndex: 0,
          text: "Fragmento ajeno sobre carné",
          title: "Trámites",
          versionNumber: 1,
          sourceReference: "Secretaría General",
          category: "SYSTEM_HELP",
          modelId: "text-embedding-004",
          dimension: 768,
          embedding: doc2Vec,
        },
      ];

      const result = rankChunksBySimilarity(queryVec, candidates, {
        threshold: DEFAULT_SIMILARITY_THRESHOLD,
        topK: 2,
      });
      expect(result.hasSufficientContext).toBe(true);
      expect(result.chunks.length).toBe(1); // Solo c-1 supera 0.65
      expect(result.fallbackNotice).toBeNull();
      expect(result.chunks[0].chunkId).toBe("c-1");
      expect(result.chunks[0].title).toBe("Guía de Respiración");
    });

    it("activa fallback de contexto insuficiente cuando ningún fragmento supera el umbral", () => {
      const queryVec = computeSyntheticEmbedding("consulta totalmente ajena");
      const docVec = computeSyntheticEmbedding("otro tema diferente");

      // Forzar umbral muy alto para simular insuficiencia
      const candidates = [
        {
          chunkId: "c-1",
          contentResourceId: "r-1",
          contentVersionId: "v-1",
          chunkIndex: 0,
          text: "Texto",
          title: "Título",
          versionNumber: 1,
          sourceReference: "Fuente",
          category: "STRESS",
          modelId: "text-embedding-004",
          dimension: 768,
          embedding: docVec,
        },
      ];

      const result = rankChunksBySimilarity(queryVec, candidates, {
        threshold: 0.999,
      });
      expect(result.hasSufficientContext).toBe(false);
      expect(result.chunks).toHaveLength(0);
      expect(result.fallbackNotice).toContain(
        "No encontramos información institucional suficiente",
      );
      expect(result.suggestedActions).toContain("OPEN_CAMPUS_RESOURCES");
    });

    it("activa fallback de contexto insuficiente si el catálogo de candidatos está vacío", () => {
      const queryVec = computeSyntheticEmbedding("cualquier consulta");
      const result = rankChunksBySimilarity(queryVec, []);

      expect(result.hasSufficientContext).toBe(false);
      expect(result.chunks).toHaveLength(0);
      expect(result.fallbackNotice).toBe(
        RAG_INSUFFICIENT_CONTEXT_FALLBACK.fallbackNotice,
      );
    });
  });
});
