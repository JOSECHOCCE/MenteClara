import { createHash } from "node:crypto";

/**
 * Catálogo de modelos de embeddings soportados (CM-RAG-001 / ADR-020).
 * Dimensión estándar fijada a 768 para compatibilidad con pgvector y balance óptimo costo/precisión.
 */
export const DEFAULT_EMBEDDING_MODEL = "text-embedding-004" as const;
export const DEFAULT_EMBEDDING_DIMENSION = 768 as const;
export const EMBEDDING_MAX_INPUT_TOKENS = 2048 as const;

export type EmbeddingModel = "text-embedding-004" | "synthetic-hash-768";

export interface EmbeddingModelMetadata {
  provider: "google" | "synthetic";
  dimension: number;
  isMock: boolean;
  maxInputTokens: number;
  description: string;
}

export const EMBEDDING_SUPPORTED_MODELS: Record<EmbeddingModel, EmbeddingModelMetadata> = {
  "text-embedding-004": {
    provider: "google",
    dimension: 768,
    isMock: false,
    maxInputTokens: 2048,
    description: "Modelo multilingüe de Google optimizado para recuperación semántica (RAG)",
  },
  "synthetic-hash-768": {
    provider: "synthetic",
    dimension: 768,
    isMock: true,
    maxInputTokens: 2048,
    description: "Generador sintético determinista de 768 dimensiones para pruebas y CI (MOCK_SYNTHETIC)",
  },
};

export class EmbeddingDimensionMismatchError extends Error {
  constructor(model: string, expected: number, received: number) {
    super(
      `[Embedding Error] Incompatibilidad de dimensiones para '${model}': esperado ${expected}, recibido ${received}`,
    );
    this.name = "EmbeddingDimensionMismatchError";
  }
}

export class EmbeddingPayloadProhibitedError extends Error {
  constructor(reason: string) {
    super(`[Embedding Privacy Violation] Carga prohibida para embeddings: ${reason}`);
    this.name = "EmbeddingPayloadProhibitedError";
  }
}

export function getEmbeddingModelConfig(model: string): EmbeddingModelMetadata {
  const config = EMBEDDING_SUPPORTED_MODELS[model as EmbeddingModel];
  if (!config) {
    throw new Error(`[Embedding Error] El modelo '${model}' no está soportado en CampusMente.`);
  }
  return config;
}

/**
 * Valida que la dimensión recibida o configurada en pgvector sea exactamente compatible con el modelo.
 */
export function assertEmbeddingDimensionCompatible(
  model: string,
  dimension: number,
): void {
  const config = getEmbeddingModelConfig(model);
  if (config.dimension !== dimension) {
    throw new EmbeddingDimensionMismatchError(model, config.dimension, dimension);
  }
}

/**
 * Patrones y marcadores de datos clínicos, personales o confidenciales prohibidos en embeddings.
 * Solo contenido psicoeducativo general institucional autorizado puede ser vectorizado.
 */
const PROHIBITED_PAYLOAD_PATTERNS: readonly RegExp[] = [
  /phq[-_\s]?9/i,
  /gad[-_\s]?7/i,
  /diagn[oó]stico/i,
  /notas?\s+cl[ií]nicas?/i,
  /notas?\s+de\s+consulta/i,
  /ideaci[oó]n/i,
  /token_hash/i,
  /qr_crypto/i,
  /ciphertext/i,
  /nonce/i,
  /dni[:\s]+\d{8}/i,
];

const PROHIBITED_METADATA_ENTITIES = new Set([
  "ASSESSMENT_RESULT",
  "ASSESSMENT_ANSWER",
  "STUDENT_DATA",
  "PREPARATION_SHEET",
  "QR_PASS",
  "CRISIS_EVENT",
]);

/**
 * Guardrail estricto de privacidad (CM-RAG-001 / DOC-11 §14):
 * Impide que texto clínico, notas privadas o datos de estudiantes sean vectorizados o enviados al proveedor.
 */
export function assertEmbeddingsPayloadAllowed(
  text: string,
  metadata?: Record<string, unknown>,
): void {
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new EmbeddingPayloadProhibitedError("El texto a vectorizar no puede estar vacío.");
  }

  for (const pattern of PROHIBITED_PAYLOAD_PATTERNS) {
    if (pattern.test(text)) {
      throw new EmbeddingPayloadProhibitedError(
        `El texto contiene contenido sensible o clínico prohibido para vectorización (${pattern.source}).`,
      );
    }
  }

  if (metadata) {
    if (metadata.studentId || metadata.userId) {
      throw new EmbeddingPayloadProhibitedError(
        "Está prohibido adjuntar identificadores personales de estudiantes a cargas de embeddings.",
      );
    }

    if (
      metadata.targetEntity &&
      typeof metadata.targetEntity === "string" &&
      PROHIBITED_METADATA_ENTITIES.has(metadata.targetEntity.toUpperCase())
    ) {
      throw new EmbeddingPayloadProhibitedError(
        `La entidad '${metadata.targetEntity}' es confidencial y no puede vectorizarse en RAG.`,
      );
    }
  }
}

/**
 * Genera un embedding sintético determinista de dimensión fija (768) normalizado en L2.
 * Usado exclusivamente en entornos de desarrollo local, pruebas y CI para garantizar reproducibilidad sin llamadas externas.
 */
export function computeSyntheticEmbedding(
  text: string,
  dimension: number = DEFAULT_EMBEDDING_DIMENSION,
): number[] {
  const vector: number[] = new Array(dimension);
  const normalizedText = text.trim().toLowerCase();

  // Generar componentes pseudo-aleatorios deterministas mediante SHA-256 encadenado
  let currentHash = createHash("sha256").update(normalizedText).digest();
  let byteIndex = 0;

  for (let i = 0; i < dimension; i++) {
    if (byteIndex + 4 > currentHash.length) {
      currentHash = createHash("sha256").update(currentHash).digest();
      byteIndex = 0;
    }
    const val = currentHash.readInt32LE(byteIndex);
    vector[i] = val / 2147483648; // [-1.0, 1.0]
    byteIndex += 4;
  }

  // Normalización L2 (magnitud unitaria para búsqueda por producto punto / coseno)
  let sumSq = 0;
  for (let i = 0; i < dimension; i++) {
    sumSq += vector[i] * vector[i];
  }
  const magnitude = Math.sqrt(sumSq) || 1.0;
  for (let i = 0; i < dimension; i++) {
    vector[i] = vector[i] / magnitude;
  }

  return vector;
}

/**
 * Calcula la similitud de coseno entre dos vectores normalizados o generales.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) {
    throw new Error("Los vectores deben tener la misma dimensión no nula para calcular similitud.");
  }
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) return 0;
  return dotProduct / denominator;
}

// ------------------------------------------------------------------------------
// DTOs e Interfaces de Validación (Dependency-Free)
// ------------------------------------------------------------------------------

export interface EmbeddingRequestDto {
  text: string;
  model?: EmbeddingModel;
  purpose?: "INDEX_CONTENT" | "QUERY_CONTEXT";
}

export interface EmbeddingResultDto {
  embedding: number[];
  model: string;
  dimension: number;
  tokenCount?: number;
  isMock: boolean;
}

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export function validateEmbeddingRequestDto(data: unknown): ValidationResult<EmbeddingRequestDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "La carga debe ser un objeto válido" };
  }
  const { text, model, purpose } = data as Record<string, unknown>;
  if (typeof text !== "string" || text.trim().length === 0) {
    return { success: false, error: "El texto no puede estar vacío" };
  }
  if (text.length > 8192) {
    return { success: false, error: "El texto excede la longitud máxima permitida (8192 caracteres)" };
  }

  const selectedModel = (model || DEFAULT_EMBEDDING_MODEL) as EmbeddingModel;
  if (!EMBEDDING_SUPPORTED_MODELS[selectedModel]) {
    return { success: false, error: `Modelo no soportado: '${model}'` };
  }

  const selectedPurpose = (purpose || "INDEX_CONTENT") as "INDEX_CONTENT" | "QUERY_CONTEXT";
  if (selectedPurpose !== "INDEX_CONTENT" && selectedPurpose !== "QUERY_CONTEXT") {
    return { success: false, error: `Propósito no soportado: '${purpose}'` };
  }

  return {
    success: true,
    data: {
      text,
      model: selectedModel,
      purpose: selectedPurpose,
    },
  };
}

export function validateEmbeddingResultDto(data: unknown): ValidationResult<EmbeddingResultDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "El resultado debe ser un objeto válido" };
  }
  const { embedding, model, dimension, tokenCount, isMock } = data as Record<string, unknown>;

  if (!Array.isArray(embedding) || embedding.length !== DEFAULT_EMBEDDING_DIMENSION) {
    return {
      success: false,
      error: `El vector de embedding debe contener exactamente ${DEFAULT_EMBEDDING_DIMENSION} dimensiones`,
    };
  }

  if (typeof model !== "string" || !model) {
    return { success: false, error: "El modelo es obligatorio" };
  }

  if (dimension !== DEFAULT_EMBEDDING_DIMENSION) {
    return {
      success: false,
      error: `La dimensión indicada (${dimension}) no coincide con la dimensión fijada (${DEFAULT_EMBEDDING_DIMENSION})`,
    };
  }

  if (typeof isMock !== "boolean") {
    return { success: false, error: "isMock debe ser booleano" };
  }

  return {
    success: true,
    data: {
      embedding: embedding as number[],
      model,
      dimension,
      tokenCount: typeof tokenCount === "number" ? tokenCount : undefined,
      isMock,
    },
  };
}
