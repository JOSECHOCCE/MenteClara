import { createHash } from "node:crypto";

/**
 * Catálogo de modelos de embeddings soportados (CM-RAG-001 / ADR-020).
 * Dimensión estándar fijada a 768 para compatibilidad con pgvector y balance óptimo costo/precisión.
 */
export const DEFAULT_EMBEDDING_MODEL = "text-embedding-004" as const;
export const DEFAULT_EMBEDDING_DIMENSION = 768 as const;
export const EMBEDDING_MAX_INPUT_TOKENS = 2048 as const;

export type EmbeddingModel = "text-embedding-004" | "synthetic-hash-768";

export type ChunkStatus = "ACTIVE" | "STALE" | "ARCHIVED";
export type EmbeddingJobType = "INDEX" | "REPLACE" | "ARCHIVE";
export type EmbeddingJobStatus =
  "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

export interface EmbeddingModelMetadata {
  provider: "google" | "synthetic";
  dimension: number;
  isMock: boolean;
  maxInputTokens: number;
  description: string;
}

export const EMBEDDING_SUPPORTED_MODELS: Record<
  EmbeddingModel,
  EmbeddingModelMetadata
> = {
  "text-embedding-004": {
    provider: "google",
    dimension: 768,
    isMock: false,
    maxInputTokens: 2048,
    description:
      "Modelo multilingüe de Google optimizado para recuperación semántica (RAG)",
  },
  "synthetic-hash-768": {
    provider: "synthetic",
    dimension: 768,
    isMock: true,
    maxInputTokens: 2048,
    description:
      "Generador sintético determinista de 768 dimensiones para pruebas y CI (MOCK_SYNTHETIC)",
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
    super(
      `[Embedding Privacy Violation] Carga prohibida para embeddings: ${reason}`,
    );
    this.name = "EmbeddingPayloadProhibitedError";
  }
}

export function getEmbeddingModelConfig(model: string): EmbeddingModelMetadata {
  const config = EMBEDDING_SUPPORTED_MODELS[model as EmbeddingModel];
  if (!config) {
    throw new Error(
      `[Embedding Error] El modelo '${model}' no está soportado en CampusMente.`,
    );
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
    throw new EmbeddingDimensionMismatchError(
      model,
      config.dimension,
      dimension,
    );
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
    throw new EmbeddingPayloadProhibitedError(
      "El texto a vectorizar no puede estar vacío.",
    );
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
    const val = vector[i] ?? 0;
    sumSq += val * val;
  }
  const magnitude = Math.sqrt(sumSq) || 1.0;
  for (let i = 0; i < dimension; i++) {
    const val = vector[i] ?? 0;
    vector[i] = val / magnitude;
  }

  return vector;
}

/**
 * Calcula la similitud de coseno entre dos vectores normalizados o generales.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) {
    throw new Error(
      "Los vectores deben tener la misma dimensión no nula para calcular similitud.",
    );
  }
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const valA = a[i] ?? 0;
    const valB = b[i] ?? 0;
    dotProduct += valA * valB;
    normA += valA * valA;
    normB += valB * valB;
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

export function validateEmbeddingRequestDto(
  data: unknown,
): ValidationResult<EmbeddingRequestDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "La carga debe ser un objeto válido" };
  }
  const { text, model, purpose } = data as Record<string, unknown>;
  if (typeof text !== "string" || text.trim().length === 0) {
    return { success: false, error: "El texto no puede estar vacío" };
  }
  if (text.length > 8192) {
    return {
      success: false,
      error: "El texto excede la longitud máxima permitida (8192 caracteres)",
    };
  }

  const selectedModel = (model || DEFAULT_EMBEDDING_MODEL) as EmbeddingModel;
  if (!EMBEDDING_SUPPORTED_MODELS[selectedModel]) {
    return { success: false, error: `Modelo no soportado: '${model}'` };
  }

  const selectedPurpose = (purpose || "INDEX_CONTENT") as
    "INDEX_CONTENT" | "QUERY_CONTEXT";
  if (
    selectedPurpose !== "INDEX_CONTENT" &&
    selectedPurpose !== "QUERY_CONTEXT"
  ) {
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

export function validateEmbeddingResultDto(
  data: unknown,
): ValidationResult<EmbeddingResultDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "El resultado debe ser un objeto válido" };
  }
  const { embedding, model, dimension, tokenCount, isMock } = data as Record<
    string,
    unknown
  >;

  if (
    !Array.isArray(embedding) ||
    embedding.length !== DEFAULT_EMBEDDING_DIMENSION
  ) {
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

// ------------------------------------------------------------------------------
// Fragmentación, Deduplicación y Filtros de Estado (CM-RAG-002 / S2)
// ------------------------------------------------------------------------------

/**
 * Genera una clave determinista única para cada chunk en base a la versión del contenido,
 * el modelo utilizado y el índice secuencial. Previene duplicados ante retry o crash de jobs.
 */
export function buildChunkDedupKey(
  contentVersionId: string,
  modelId: string,
  chunkIndex: number,
): string {
  return `${contentVersionId}:${modelId}:${chunkIndex}`;
}

/**
 * Genera la clave de deduplicación para la cola de jobs de indexación (outbox).
 */
export function buildJobDedupKey(
  contentVersionId: string,
  jobType: EmbeddingJobType,
  modelId: string,
): string {
  return `${contentVersionId}:${jobType}:${modelId}`;
}

/**
 * Fragmenta un texto largo (generalmente Markdown) respetando límites de párrafos y oraciones.
 * Evita cortar a mitad de palabras o ideas.
 */
export function splitTextIntoChunks(
  text: string,
  options?: { maxChunkChars?: number; overlapChars?: number },
): string[] {
  const maxChars = options?.maxChunkChars ?? 800;
  const normalized = text.trim();
  if (normalized.length === 0) return [];

  if (normalized.length <= maxChars) {
    return [normalized];
  }

  const rawParagraphs = normalized.split(/\n\s*\n+/);
  const chunks: string[] = [];
  let currentChunk = "";

  for (const para of rawParagraphs) {
    const trimmedPara = para.trim();
    if (!trimmedPara) continue;

    if (trimmedPara.length > maxChars) {
      // Si el párrafo individual es más largo que maxChars, fragmentar por oraciones
      const sentences = trimmedPara.split(/(?<=[.!?])\s+/);
      for (const sentence of sentences) {
        const trimmedSentence = sentence.trim();
        if (!trimmedSentence) continue;

        if (currentChunk.length + trimmedSentence.length + 1 <= maxChars) {
          currentChunk = currentChunk
            ? `${currentChunk} ${trimmedSentence}`
            : trimmedSentence;
        } else {
          if (currentChunk) chunks.push(currentChunk);
          currentChunk = trimmedSentence;
        }
      }
    } else {
      if (currentChunk.length + trimmedPara.length + 2 <= maxChars) {
        currentChunk = currentChunk
          ? `${currentChunk}\n\n${trimmedPara}`
          : trimmedPara;
      } else {
        if (currentChunk) chunks.push(currentChunk);
        currentChunk = trimmedPara;
      }
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks.length > 0 ? chunks : [normalized];
}

/**
 * Valida que no se mezclen modelos o dimensiones incompatibles en la búsqueda vectorial.
 * Criterio de aceptación CM-RAG-002: "No mezclar embeddings".
 */
export function assertNoMixedEmbeddings(
  queryModel: string,
  chunkModel: string,
  queryDim: number,
  chunkDim: number,
): void {
  if (queryModel !== chunkModel) {
    throw new EmbeddingDimensionMismatchError(
      `Modelo incompatible: consulta usa '${queryModel}' pero chunk indexado usa '${chunkModel}'`,
      queryDim,
      chunkDim,
    );
  }
  if (queryDim !== chunkDim) {
    throw new EmbeddingDimensionMismatchError(queryModel, queryDim, chunkDim);
  }
}

/**
 * Filtro estricto en el momento de servir / consulta:
 * Criterio de aceptación CM-RAG-002: "estado archivado sigue excluido durante atraso".
 * Aunque exista un atraso en el job de reindexación y el chunk siga con status ACTIVE,
 * si la versión está ARCHIVED, no está PUBLISHED, o está fuera de vigencia, se excluye.
 */
export function filterActivePublishedChunks<
  T extends {
    status: string;
    versionStatus: string;
    validFrom?: Date | string | null;
    validTo?: Date | string | null;
    archivedAt?: Date | string | null;
  },
>(chunks: readonly T[], now: Date = new Date()): T[] {
  return chunks.filter((chunk) => {
    // 1. El chunk físico debe estar ACTIVE
    if (chunk.status !== "ACTIVE") return false;

    // 2. La versión asociada debe estar formalmente en estado PUBLISHED
    if (chunk.versionStatus !== "PUBLISHED") return false;

    // 3. Si la versión fue archivada, se excluye inmediatamente aunque el chunk no se haya actualizado
    if (chunk.archivedAt != null) return false;

    // 4. Vigencia temporal
    if (chunk.validFrom) {
      const from = new Date(chunk.validFrom);
      if (from > now) return false;
    }
    if (chunk.validTo) {
      const to = new Date(chunk.validTo);
      if (to < now) return false;
    }

    return true;
  });
}

// ------------------------------------------------------------------------------
// Criterios de Aceptación CM-RAG-003: Control de Estados de Indexación y Trazabilidad
// ------------------------------------------------------------------------------

/**
 * Determina si una versión de contenido es elegible para indexación RAG.
 * Criterio CM-RAG-003: "Borrador/APPROVED sin publicar/archivado no indexa".
 * Solo versiones formalmente en estado PUBLISHED y con fecha de publicación registrada son elegibles.
 */
export function canIndexVersion(
  status: string,
  publishedAt?: Date | string | null,
  archivedAt?: Date | string | null,
): boolean {
  if (status !== "PUBLISHED") return false;
  if (!publishedAt) return false;
  if (archivedAt != null) return false;
  return true;
}

export interface RetrievedChunkDto {
  chunkId: string;
  contentResourceId: string;
  contentVersionId: string;
  chunkIndex: number;
  text: string;
  title: string;
  versionNumber: number;
  sourceReference: string;
  category: string;
  modelId: string;
  dimension: number;
  similarity?: number;
}

/**
 * Mapea un fragmento físico a su DTO de recuperación enriquecido con metadatos de procedencia.
 * Criterios RF-LLM-03/CA-02, RF-CONT-07/CA-02 y RNF-LLM-05/CA-02:
 * "Cada fragmento recuperado está asociado a versión y fuente interna (sourceReference)".
 */
export function mapToRetrievedChunkDto(
  chunk: {
    id: string;
    contentResourceId: string;
    contentVersionId: string;
    chunkIndex: number;
    text: string;
    modelId: string;
    dimension: number;
    version: {
      title: string;
      versionNumber: number;
      sourceReference: string;
      resource?: {
        category: string;
      };
    };
  },
  similarity?: number,
): RetrievedChunkDto {
  return {
    chunkId: chunk.id,
    contentResourceId: chunk.contentResourceId,
    contentVersionId: chunk.contentVersionId,
    chunkIndex: chunk.chunkIndex,
    text: chunk.text,
    title: chunk.version.title,
    versionNumber: chunk.version.versionNumber,
    sourceReference: chunk.version.sourceReference,
    category: chunk.version.resource?.category || "GENERAL",
    modelId: chunk.modelId,
    dimension: chunk.dimension,
    similarity,
  };
}

// ------------------------------------------------------------------------------
// Criterios de Aceptación CM-RAG-004: Retrieval Semántico Calibrado y Fallback
// ------------------------------------------------------------------------------

export const DEFAULT_SIMILARITY_THRESHOLD = 0.65 as const;
export const DEFAULT_TOP_K = 4 as const;

export const RAG_INSUFFICIENT_CONTEXT_FALLBACK = {
  hasSufficientContext: false,
  fallbackNotice:
    "No encontramos información institucional suficiente en la biblioteca aprobada para responder a esta consulta con certeza. Te sugerimos revisar los recursos generales de bienestar o acudir a la Unidad de Bienestar Universitario para orientación personalizada.",
  suggestedActions: ["OPEN_CAMPUS_RESOURCES", "CONSULT_PROFESSIONAL"] as const,
} as const;

export interface RetrievalResultDto {
  hasSufficientContext: boolean;
  chunks: RetrievedChunkDto[];
  fallbackNotice: string | null;
  suggestedActions: readonly string[];
  topScore?: number;
}

/**
 * Ordena y filtra fragmentos candidatos calculando su similitud de coseno contra el vector de la consulta.
 * Si ningún fragmento supera el umbral calibrado (DEFAULT_SIMILARITY_THRESHOLD = 0.65),
 * activa automáticamente el límite seguro de insuficiencia de contexto sin inventar información clínica.
 */
export function rankChunksBySimilarity(
  queryVector: number[],
  candidates: Array<RetrievedChunkDto & { embedding: number[] }>,
  options?: { threshold?: number; topK?: number },
): RetrievalResultDto {
  const threshold = options?.threshold ?? DEFAULT_SIMILARITY_THRESHOLD;
  const topK = options?.topK ?? DEFAULT_TOP_K;

  if (candidates.length === 0) {
    return {
      hasSufficientContext: false,
      chunks: [],
      fallbackNotice: RAG_INSUFFICIENT_CONTEXT_FALLBACK.fallbackNotice,
      suggestedActions: RAG_INSUFFICIENT_CONTEXT_FALLBACK.suggestedActions,
      topScore: 0,
    };
  }

  // Calcular similitudes
  const scored = candidates.map((cand) => {
    const similarity = cosineSimilarity(queryVector, cand.embedding);
    return {
      ...cand,
      similarity,
    };
  });

  // Ordenar descendente por similitud
  scored.sort((a, b) => b.similarity - a.similarity);

  const topScore = scored[0]?.similarity ?? 0;

  // Filtrar aquellos que superan el umbral calibrado
  const qualified = scored.filter((item) => item.similarity >= threshold);

  if (qualified.length === 0) {
    return {
      hasSufficientContext: false,
      chunks: [],
      fallbackNotice: RAG_INSUFFICIENT_CONTEXT_FALLBACK.fallbackNotice,
      suggestedActions: RAG_INSUFFICIENT_CONTEXT_FALLBACK.suggestedActions,
      topScore,
    };
  }

  const selectedChunks = qualified.slice(0, topK).map((item) => {
    const { embedding: _, ...rest } = item;
    return rest;
  });

  return {
    hasSufficientContext: true,
    chunks: selectedChunks,
    fallbackNotice: null,
    suggestedActions: [],
    topScore,
  };
}
