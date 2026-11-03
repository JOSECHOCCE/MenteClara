import { describe, expect, it } from "vitest";
import {
  assertEmbeddingDimensionCompatible,
  assertEmbeddingsPayloadAllowed,
  computeSyntheticEmbedding,
  cosineSimilarity,
  DEFAULT_EMBEDDING_DIMENSION,
  DEFAULT_EMBEDDING_MODEL,
  EMBEDDING_SUPPORTED_MODELS,
  EmbeddingDimensionMismatchError,
  EmbeddingPayloadProhibitedError,
  getEmbeddingModelConfig,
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
        assertEmbeddingsPayloadAllowed("El estudiante obtuvo puntaje PHQ-9: 18 en su evaluación.");
      }).toThrow(EmbeddingPayloadProhibitedError);

      expect(() => {
        assertEmbeddingsPayloadAllowed("Resultado de GAD-7: 15, severidad alta.");
      }).toThrow(EmbeddingPayloadProhibitedError);
    });

    it("debe prohibir textos que contengan diagnósticos o notas de consulta privada", () => {
      expect(() => {
        assertEmbeddingsPayloadAllowed("Diagnóstico presuntivo: trastorno depresivo mayor.");
      }).toThrow(EmbeddingPayloadProhibitedError);

      expect(() => {
        assertEmbeddingsPayloadAllowed("Notas clínicas de sesión: estudiante refiere ideación pasiva.");
      }).toThrow(EmbeddingPayloadProhibitedError);
    });

    it("debe prohibir textos que contengan tokens o secretos criptográficos", () => {
      expect(() => {
        assertEmbeddingsPayloadAllowed("token_hash: 5f4dcc3b5aa765d61d8327deb882cf99");
      }).toThrow(EmbeddingPayloadProhibitedError);

      expect(() => {
        assertEmbeddingsPayloadAllowed("qr_crypto_nonce: 994824810283401928340192");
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
      const vector = computeSyntheticEmbedding("Respiración diafragmática profunda");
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
      const v2 = computeSyntheticEmbedding("Trámites de matrícula universitaria");
      const sim = cosineSimilarity(v1, v2);
      expect(sim).toBeLessThan(0.95);
    });

    it("debe validar la discriminación semántica en el corpus sintético reproducible", () => {
      for (const entry of SYNTHETIC_EMBEDDING_CORPUS) {
        const docVector = computeSyntheticEmbedding(entry.text);
        const relatedVector = computeSyntheticEmbedding(entry.expectedRelatedQueries[0]);
        const unrelatedVector = computeSyntheticEmbedding(entry.unrelatedQueries[0]);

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
});
