import { Global, Module } from '@nestjs/common';
import { PrismaRagRepository } from '../../infrastructure/rag/prisma-rag.repository';
import { PgVectorRetriever } from './application/pgvector-retriever.service';
import { RAG_REPOSITORY_PORT, RAG_RETRIEVER_PORT } from './application/ports/rag.port';
import { RagIndexProcessor } from './application/rag-index.processor';

@Global()
@Module({
  providers: [
    PrismaRagRepository,
    {
      provide: RAG_REPOSITORY_PORT,
      useExisting: PrismaRagRepository,
    },
    PgVectorRetriever,
    {
      provide: RAG_RETRIEVER_PORT,
      useExisting: PgVectorRetriever,
    },
    RagIndexProcessor,
  ],
  exports: [RAG_REPOSITORY_PORT, RAG_RETRIEVER_PORT, PgVectorRetriever, RagIndexProcessor],
})
export class RagModule {}
