import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AI_ROUTER_PORT, AiRouterPort } from '../../../core/ports/ai-router.port';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import { QUEUE_NAMES, QUEUE_PORT, QueuePort } from '../../../core/ports/queue.port';
import { chunkMarkdownSemantically } from '../domain/semantic-chunker';
import { UNSCH_PSYCHOEDUCATIONAL_CORPUS } from '../domain/unsch-psychoeducational.corpus';
import {
  IndexedChunkInput,
  KnowledgeDocumentRecord,
  RAG_REPOSITORY_PORT,
  RagRepositoryPort,
} from './ports/rag.port';

const EMBEDDING_DIMENSIONS = 768;

export interface RagIndexJobPayload {
  documentId: string;
  slug: string;
  reason: 'corpus_sync' | 'manual_reindex';
}

export interface RagIndexResult {
  documentId: string;
  chunksIndexed: number;
  mode: 'pgvector' | 'lexical_only';
}

@Injectable()
export class RagIndexProcessor implements OnModuleInit {
  private readonly logger = new Logger(RagIndexProcessor.name);
  private workerStarted = false;

  constructor(
    @Inject(RAG_REPOSITORY_PORT) private readonly ragRepository: RagRepositoryPort,
    @Inject(AI_ROUTER_PORT) private readonly aiRouter: AiRouterPort,
    @Inject(QUEUE_PORT) private readonly queuePort: QueuePort,
    @Inject(CRYPTO_PORT) private readonly cryptoPort: CryptoPort,
  ) {}

  async onModuleInit(): Promise<void> {
    if (process.env['ENABLE_QUEUE_WORKERS'] === 'true') {
      await this.startWorker();
    }
  }

  async startWorker(): Promise<void> {
    if (this.workerStarted) {
      return;
    }
    this.workerStarted = true;

    await this.queuePort.registerWorker<RagIndexJobPayload>(QUEUE_NAMES.RAG_INDEX, async (job) => {
      return this.indexDocument(job.data.documentId);
    });
  }

  /**
   * Sincroniza el corpus psicoeducativo curado UNSCH en `knowledge_documents` (en estado `PENDING`)
   * y encola la indexación vectorial asíncrona en BullMQ `rag.index`.
   */
  async syncAndEnqueueCuratedCorpus(): Promise<KnowledgeDocumentRecord[]> {
    const syncedDocs: KnowledgeDocumentRecord[] = [];
    const batchStamp = Date.now();

    for (const doc of UNSCH_PSYCHOEDUCATIONAL_CORPUS) {
      const checksumSha256 = this.cryptoPort.sha256Hex(doc.contentMd);
      const record = await this.ragRepository.upsertDocument({
        slug: doc.slug,
        title: doc.title,
        dimensionTag: doc.dimensionTag,
        sourceReference: doc.sourceReference,
        contentMd: doc.contentMd,
        checksumSha256,
        indexStatus: 'PENDING',
      });

      await this.queuePort.enqueue<RagIndexJobPayload>(
        QUEUE_NAMES.RAG_INDEX,
        {
          documentId: record.id,
          slug: record.slug,
          reason: 'corpus_sync',
        },
        {
          jobId: `rag-index-${record.id}-${batchStamp}`,
        },
      );

      syncedDocs.push(record);
    }

    return syncedDocs;
  }

  async enqueueDocumentIndex(documentId: string, slug: string): Promise<{ jobId: string }> {
    await this.ragRepository.markDocumentStatus(documentId, 'PENDING');
    return this.queuePort.enqueue<RagIndexJobPayload>(
      QUEUE_NAMES.RAG_INDEX,
      {
        documentId,
        slug,
        reason: 'manual_reindex',
      },
      {
        jobId: `rag-index-${documentId}-${Date.now()}`,
      },
    );
  }

  async indexDocument(documentId: string): Promise<RagIndexResult> {
    const doc = await this.ragRepository.findDocumentById(documentId);
    if (!doc) {
      throw new Error(`KnowledgeDocument ${documentId} no encontrado para indexación RAG.`);
    }

    try {
      const chunks = chunkMarkdownSemantically(doc.contentMd, {
        maxChars: 500,
        overlapChars: 60,
      });

      if (chunks.length === 0) {
        await this.ragRepository.replaceDocumentChunks(doc.id, []);
        return { documentId: doc.id, chunksIndexed: 0, mode: 'lexical_only' };
      }

      const embedInputs = chunks.map((chunk) => `${doc.title}\n${chunk.content}`);
      const embedResult = await this.aiRouter.embedTexts({ texts: embedInputs });

      const hasValidVectors =
        !embedResult.fallbackUsed &&
        embedResult.vectors.length === chunks.length &&
        embedResult.vectors.every(
          (vec) =>
            vec.length === EMBEDDING_DIMENSIONS && vec.every((value) => Number.isFinite(value)),
        );

      const indexedChunks: IndexedChunkInput[] = chunks.map((chunk, idx) => ({
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        tokenCount: chunk.tokenCount,
        embedding: hasValidVectors ? embedResult.vectors[idx]! : null,
        metadata: {
          slug: doc.slug,
          dimensionTag: doc.dimensionTag,
          sourceReference: doc.sourceReference,
          embeddingModel: embedResult.modelUsed,
          vectorIndexed: hasValidVectors,
        },
      }));

      const chunksIndexed = await this.ragRepository.replaceDocumentChunks(doc.id, indexedChunks);
      return {
        documentId: doc.id,
        chunksIndexed,
        mode: hasValidVectors ? 'pgvector' : 'lexical_only',
      };
    } catch (error) {
      await this.ragRepository.markDocumentStatus(doc.id, 'FAILED');
      this.logger.error(
        `Error indexando KnowledgeDocument slug=${doc.slug}: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      throw error;
    }
  }
}
