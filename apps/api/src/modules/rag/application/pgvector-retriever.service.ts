import { Inject, Injectable, Logger } from '@nestjs/common';
import { AI_ROUTER_PORT, AiRouterPort } from '../../../core/ports/ai-router.port';
import {
  RAG_REPOSITORY_PORT,
  RagRepositoryPort,
  RagRetrieverPort,
  RetrieveKnowledgeInput,
  RetrievedKnowledgeChunk,
} from './ports/rag.port';

const EMBEDDING_DIMENSIONS = 768;

@Injectable()
export class PgVectorRetriever implements RagRetrieverPort {
  private readonly logger = new Logger(PgVectorRetriever.name);

  constructor(
    @Inject(RAG_REPOSITORY_PORT) private readonly ragRepository: RagRepositoryPort,
    @Inject(AI_ROUTER_PORT) private readonly aiRouter: AiRouterPort,
  ) {}

  async retrieve(input: RetrieveKnowledgeInput): Promise<RetrievedKnowledgeChunk[]> {
    const normalizedQuery = input.query.trim();
    if (normalizedQuery.length === 0) {
      return [];
    }

    const topK = Math.max(1, Math.min(20, Math.floor(input.topK ?? 3)));
    const embedResult = await this.aiRouter.embedTexts({ texts: [normalizedQuery] });
    const queryVector = embedResult.vectors[0];

    const hasValidQueryVector =
      !embedResult.fallbackUsed &&
      Array.isArray(queryVector) &&
      queryVector.length === EMBEDDING_DIMENSIONS &&
      queryVector.every((value) => Number.isFinite(value));

    if (hasValidQueryVector) {
      const vectorMatches = await this.ragRepository.searchByCosineVector(
        queryVector,
        topK,
        input.dimensionTags,
      );
      if (vectorMatches.length > 0) {
        return vectorMatches;
      }
    }

    this.logger.warn(
      `RAG fallback léxico PostgreSQL tsvector activado (embedFallback=${String(embedResult.fallbackUsed)})`,
    );

    return this.ragRepository.searchBySpanishLexical(normalizedQuery, topK, input.dimensionTags);
  }
}
