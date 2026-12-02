import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  DEFAULT_EMBEDDING_DIMENSION,
  DEFAULT_EMBEDDING_MODEL,
  DEFAULT_SIMILARITY_THRESHOLD,
  DEFAULT_TOP_K,
  RAG_INSUFFICIENT_CONTEXT_FALLBACK,
  assertEmbeddingDimensionCompatible,
  assertEmbeddingsPayloadAllowed,
  assertNoMixedEmbeddings,
  buildChunkDedupKey,
  buildJobDedupKey,
  canIndexVersion,
  computeSyntheticEmbedding,
  filterActivePublishedChunks,
  mapToRetrievedChunkDto,
  rankChunksBySimilarity,
  splitTextIntoChunks,
  type EmbeddingJobType,
  type RetrievalResultDto,
  type RetrievedChunkDto,
} from "@campusmente/contracts";

export interface EnqueueJobInput {
  contentVersionId: string;
  jobType: EmbeddingJobType;
  modelId?: string;
  dimension?: number;
}

@Injectable()
export class RagService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Encola un job de indexación o archivado en el outbox con clave de deduplicación.
   * Si ya existe un job PENDING o PROCESSING idéntico, lo reutiliza para evitar duplicación.
   */
  async enqueueJob(input: EnqueueJobInput) {
    const modelId = input.modelId || DEFAULT_EMBEDDING_MODEL;
    const dimension = input.dimension || DEFAULT_EMBEDDING_DIMENSION;

    assertEmbeddingDimensionCompatible(modelId, dimension);

    const dedupKey = buildJobDedupKey(
      input.contentVersionId,
      input.jobType,
      modelId,
    );

    const existing = await this.prisma.embeddingJob.findFirst({
      where: {
        dedupKey,
        status: { in: ["PENDING", "PROCESSING"] },
      },
    });

    if (existing) {
      return existing;
    }

    return this.prisma.embeddingJob.create({
      data: {
        contentVersionId: input.contentVersionId,
        jobType: input.jobType,
        modelId,
        dimension,
        status: "PENDING",
        retries: 0,
        maxRetries: 3,
        dedupKey,
      },
    });
  }

  /**
   * Procesa un job de indexación dividiendo el contenido en fragmentos vectorizados.
   * Criterio CM-RAG-002: "Crash/retry no duplica chunks" mediante clave única dedupKey.
   */
  async processIndexJob(jobId: string): Promise<{ chunksIndexed: number }> {
    const job = await this.prisma.embeddingJob.findUnique({
      where: { id: jobId },
      include: {
        version: {
          include: { resource: true },
        },
      },
    });

    if (!job) {
      throw new NotFoundException(`Job de embedding '${jobId}' no encontrado.`);
    }

    if (!job.version) {
      throw new NotFoundException(
        `Versión de contenido asociada al job '${jobId}' no encontrada.`,
      );
    }

    // Guardrail CM-RAG-003: Solo contenido formalmente PUBLISHED vigente puede indexarse
    // Borradores, revisiones, APPROVED sin publicar o ARCHIVED no indexan
    if (
      !canIndexVersion(
        job.version.status,
        job.version.publishedAt,
        job.version.archivedAt,
      )
    ) {
      throw new BadRequestException(
        `Solo versiones formalmente en estado PUBLISHED con fecha de publicación y no archivadas pueden indexarse. Estado actual: ${job.version.status}`,
      );
    }

    // Guardrail de privacidad: Prohibido vectorizar datos clínicos o privados
    assertEmbeddingsPayloadAllowed(job.version.bodyMarkdown, {
      title: job.version.title,
    });

    assertEmbeddingDimensionCompatible(job.modelId, job.dimension);

    // Marcar job como PROCESSING
    await this.prisma.embeddingJob.update({
      where: { id: job.id },
      data: { status: "PROCESSING" },
    });

    try {
      // 1. Fragmentación semántica del texto Markdown
      const chunkTexts = splitTextIntoChunks(job.version.bodyMarkdown, {
        maxChunkChars: 800,
      });

      // 2. Transacción atómica de persistencia de chunks con dedupKey
      await this.prisma.$transaction(async (tx) => {
        // En caso de reindexación (REPLACE o nueva versión), marcar chunks previos de este recurso como STALE
        await tx.contentChunk.updateMany({
          where: {
            contentResourceId: job.version.contentResourceId,
            status: "ACTIVE",
          },
          data: { status: "STALE" },
        });

        // Upsert de cada fragmento asegurando idempotencia ante reintentos
        for (let i = 0; i < chunkTexts.length; i++) {
          const text = chunkTexts[i]!;
          const dedupKey = buildChunkDedupKey(job.version.id, job.modelId, i);

          // Generación de embedding determinista o externo según proveedor configurado
          const vector = computeSyntheticEmbedding(text, job.dimension);

          await tx.contentChunk.upsert({
            where: { dedupKey },
            update: {
              text,
              embeddingJson: vector,
              status: "ACTIVE",
              chunkIndex: i,
            },
            create: {
              contentVersionId: job.version.id,
              contentResourceId: job.version.contentResourceId,
              chunkIndex: i,
              modelId: job.modelId,
              dimension: job.dimension,
              text,
              embeddingJson: vector,
              status: "ACTIVE",
              dedupKey,
            },
          });
        }

        // 3. Marcar job como COMPLETED
        await tx.embeddingJob.update({
          where: { id: job.id },
          data: {
            status: "COMPLETED",
            completedAt: new Date(),
            errorMessage: null,
          },
        });
      });

      return { chunksIndexed: chunkTexts.length };
    } catch (err: unknown) {
      await this.handleJobFailure(job.id, err as Error);
      throw err;
    }
  }

  /**
   * Procesa el archivado de chunks asociados a una versión retirada.
   */
  async processArchiveJob(jobId: string): Promise<{ chunksArchived: number }> {
    const job = await this.prisma.embeddingJob.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new NotFoundException(`Job '${jobId}' no encontrado.`);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.contentChunk.updateMany({
        where: {
          contentVersionId: job.contentVersionId,
          status: "ACTIVE",
        },
        data: { status: "ARCHIVED" },
      });

      await tx.embeddingJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
        },
      });

      return updated.count;
    });

    return { chunksArchived: result };
  }

  /**
   * Manejo reintentable de fallos de jobs: limita reintentos y registra el error.
   */
  async handleJobFailure(jobId: string, error: Error) {
    const job = await this.prisma.embeddingJob.findUnique({
      where: { id: jobId },
    });

    if (!job) return null;

    const nextRetries = job.retries + 1;
    const isExhausted = nextRetries >= job.maxRetries;

    return this.prisma.embeddingJob.update({
      where: { id: jobId },
      data: {
        retries: nextRetries,
        status: isExhausted ? "FAILED" : "PENDING",
        errorMessage: error.message || String(error),
      },
    });
  }

  /**
   * Recupera fragmentos activos aplicando la regla estricta de índice atrasado.
   * Criterio CM-RAG-002: "No mezclar embeddings; estado archivado sigue excluido durante atraso".
   */
  async getActivePublishedChunks(query: {
    modelId?: string;
    dimension?: number;
    category?: string;
  }): Promise<RetrievedChunkDto[]> {
    const modelId = query.modelId || DEFAULT_EMBEDDING_MODEL;
    const dimension = query.dimension || DEFAULT_EMBEDDING_DIMENSION;

    assertEmbeddingDimensionCompatible(modelId, dimension);

    const rawChunks = await this.prisma.contentChunk.findMany({
      where: {
        status: "ACTIVE",
        modelId,
        dimension,
        ...(query.category ? { resource: { category: query.category } } : {}),
      },
      include: {
        version: {
          include: { resource: true },
        },
      },
    });

    for (const chunk of rawChunks) {
      assertNoMixedEmbeddings(
        modelId,
        chunk.modelId,
        dimension,
        chunk.dimension,
      );
    }

    // Mapear y aplicar filtro en tiempo de servicio para excluir versiones archivadas o no publicadas
    const mapped = rawChunks.map((chunk) => ({
      chunk,
      status: chunk.status,
      versionStatus: chunk.version.status,
      validFrom: chunk.version.validFrom,
      validTo: chunk.version.validTo,
      archivedAt: chunk.version.archivedAt,
    }));

    const validItems = filterActivePublishedChunks(mapped);
    return validItems.map((item) => mapToRetrievedChunkDto(item.chunk));
  }

  /**
   * Realiza la búsqueda semántica calibrada en base a los fragmentos activos publicados.
   * Criterio CM-RAG-004:
   * 1. Valida privacidad de la consulta (assertEmbeddingsPayloadAllowed).
   * 2. Genera vector de la consulta.
   * 3. Recupera chunks candidatos asegurando que versiones archivadas o no publicadas queden excluidas.
   * 4. Ordena por similitud y filtra por umbral calibrado (DEFAULT_SIMILARITY_THRESHOLD = 0.65).
   * 5. Si no hay fragmentos suficientes que superen el umbral, activa fallback seguro sin inventar información clínica.
   */
  async retrieveContext(query: {
    text: string;
    category?: string;
    topK?: number;
    threshold?: number;
    modelId?: string;
    dimension?: number;
  }): Promise<RetrievalResultDto> {
    assertEmbeddingsPayloadAllowed(query.text);

    const modelId = query.modelId || DEFAULT_EMBEDDING_MODEL;
    const dimension = query.dimension || DEFAULT_EMBEDDING_DIMENSION;
    assertEmbeddingDimensionCompatible(modelId, dimension);

    // 1. Obtener chunks físicos con sus embeddings
    const rawChunks = await this.prisma.contentChunk.findMany({
      where: {
        status: "ACTIVE",
        modelId,
        dimension,
        ...(query.category ? { resource: { category: query.category } } : {}),
      },
      include: {
        version: {
          include: { resource: true },
        },
      },
    });

    for (const chunk of rawChunks) {
      assertNoMixedEmbeddings(
        modelId,
        chunk.modelId,
        dimension,
        chunk.dimension,
      );
    }

    // 2. Filtro estricto en tiempo de servicio (excluye archivados, no publicados o fuera de vigencia)
    const mapped = rawChunks.map((chunk) => ({
      chunk,
      status: chunk.status,
      versionStatus: chunk.version.status,
      validFrom: chunk.version.validFrom,
      validTo: chunk.version.validTo,
      archivedAt: chunk.version.archivedAt,
    }));

    const validItems = filterActivePublishedChunks(mapped);

    if (validItems.length === 0) {
      return {
        hasSufficientContext: false,
        chunks: [],
        fallbackNotice: RAG_INSUFFICIENT_CONTEXT_FALLBACK.fallbackNotice,
        suggestedActions: RAG_INSUFFICIENT_CONTEXT_FALLBACK.suggestedActions,
        topScore: 0,
      };
    }

    // 3. Generar vector de la consulta
    const queryVector = computeSyntheticEmbedding(query.text, dimension);

    // 4. Preparar candidatos con su vector
    const candidates = validItems.map((item) => {
      const dto = mapToRetrievedChunkDto(item.chunk);
      const embedding = Array.isArray(item.chunk.embeddingJson)
        ? (item.chunk.embeddingJson as number[])
        : [];
      return {
        ...dto,
        embedding,
      };
    });

    // 5. Ranking y calibración
    return rankChunksBySimilarity(queryVector, candidates, {
      threshold: query.threshold ?? DEFAULT_SIMILARITY_THRESHOLD,
      topK: query.topK ?? DEFAULT_TOP_K,
    });
  }
}
