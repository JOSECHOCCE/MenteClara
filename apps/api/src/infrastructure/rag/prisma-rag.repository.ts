import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  IndexedChunkInput,
  KnowledgeDocumentRecord,
  KnowledgeIndexStatusValue,
  RagRepositoryPort,
  RetrievedKnowledgeChunk,
  UpsertKnowledgeDocumentInput,
} from '../../modules/rag/application/ports/rag.port';
import { PrismaService } from '../database/prisma.service';

const EMBEDDING_DIMENSIONS = 768;

const SPANISH_STOPWORDS = new Set([
  'por',
  'para',
  'con',
  'sin',
  'ante',
  'antes',
  'despues',
  'después',
  'sobre',
  'entre',
  'del',
  'los',
  'las',
  'una',
  'uno',
  'unos',
  'unas',
  'que',
  'como',
  'cómo',
  'pero',
  'mas',
  'más',
  'este',
  'esta',
  'estos',
  'estas',
  'muy',
  'todo',
  'toda',
  'desde',
  'hasta',
  'cuando',
  'donde',
]);

interface RawRetrievedChunkRow {
  chunk_id: string;
  document_id: string;
  slug: string;
  title: string;
  dimension_tag: string;
  source_reference: string;
  chunk_index: number;
  content: string;
  score: number;
}

function formatVectorLiteral(embedding: readonly number[]): string {
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Se esperaban exactamente ${EMBEDDING_DIMENSIONS} dimensiones de embedding, recibido ${embedding.length}.`,
    );
  }
  const formatted: string[] = [];
  for (const value of embedding) {
    if (!Number.isFinite(value)) {
      throw new Error('Embedding inválido: contiene valores no finitos (NaN/Infinity).');
    }
    formatted.push(String(value));
  }
  return `[${formatted.join(',')}]`;
}

function buildSpanishOrTsQuery(query: string): string {
  const tokens = query.toLowerCase().match(/[a-z0-9áéíóúüñ]+/g);

  if (!tokens || tokens.length === 0) {
    return '';
  }

  const uniqueTerms: string[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    if (token.length < 3 || SPANISH_STOPWORDS.has(token) || seen.has(token)) {
      continue;
    }
    seen.add(token);
    uniqueTerms.push(token);
    if (uniqueTerms.length >= 12) {
      break;
    }
  }

  if (uniqueTerms.length === 0) {
    return tokens.slice(0, 4).join(' | ');
  }

  return uniqueTerms.join(' | ');
}

function normalizeTags(dimensionTags?: readonly string[]): string[] {
  return (dimensionTags ?? []).map((tag) => tag.trim()).filter((tag) => tag.length > 0);
}

@Injectable()
export class PrismaRagRepository implements RagRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async upsertDocument(input: UpsertKnowledgeDocumentInput): Promise<KnowledgeDocumentRecord> {
    const doc = await this.prisma.knowledgeDocument.upsert({
      where: { slug: input.slug },
      update: {
        title: input.title,
        dimensionTag: input.dimensionTag,
        sourceReference: input.sourceReference,
        contentMd: input.contentMd,
        checksumSha256: input.checksumSha256,
        indexStatus: input.indexStatus ?? 'PENDING',
      },
      create: {
        slug: input.slug,
        title: input.title,
        dimensionTag: input.dimensionTag,
        sourceReference: input.sourceReference,
        contentMd: input.contentMd,
        checksumSha256: input.checksumSha256,
        indexStatus: input.indexStatus ?? 'PENDING',
      },
    });

    return {
      id: doc.id,
      slug: doc.slug,
      title: doc.title,
      dimensionTag: doc.dimensionTag,
      sourceReference: doc.sourceReference,
      contentMd: doc.contentMd,
      checksumSha256: doc.checksumSha256,
      indexStatus: doc.indexStatus,
      updatedAt: doc.updatedAt,
    };
  }

  async findDocumentById(documentId: string): Promise<KnowledgeDocumentRecord | null> {
    const doc = await this.prisma.knowledgeDocument.findUnique({
      where: { id: documentId },
    });
    if (!doc) {
      return null;
    }
    return {
      id: doc.id,
      slug: doc.slug,
      title: doc.title,
      dimensionTag: doc.dimensionTag,
      sourceReference: doc.sourceReference,
      contentMd: doc.contentMd,
      checksumSha256: doc.checksumSha256,
      indexStatus: doc.indexStatus,
      updatedAt: doc.updatedAt,
    };
  }

  async markDocumentStatus(documentId: string, status: KnowledgeIndexStatusValue): Promise<void> {
    await this.prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: { indexStatus: status },
    });
  }

  async replaceDocumentChunks(
    documentId: string,
    chunks: readonly IndexedChunkInput[],
  ): Promise<number> {
    await this.prisma.$transaction(async (tx) => {
      await tx.knowledgeChunk.deleteMany({
        where: { documentId },
      });

      for (const chunk of chunks) {
        const metadataJson = JSON.stringify(chunk.metadata);
        if (chunk.embedding !== null) {
          const vectorLiteral = formatVectorLiteral(chunk.embedding);
          await tx.$executeRaw(Prisma.sql`
            INSERT INTO knowledge_chunks (
              id,
              document_id,
              chunk_index,
              content,
              token_count,
              embedding,
              metadata,
              created_at
            )
            VALUES (
              gen_random_uuid(),
              ${documentId}::uuid,
              ${chunk.chunkIndex}::smallint,
              ${chunk.content},
              ${chunk.tokenCount}::smallint,
              ${vectorLiteral}::vector(768),
              ${metadataJson}::jsonb,
              NOW()
            )
          `);
        } else {
          await tx.$executeRaw(Prisma.sql`
            INSERT INTO knowledge_chunks (
              id,
              document_id,
              chunk_index,
              content,
              token_count,
              embedding,
              metadata,
              created_at
            )
            VALUES (
              gen_random_uuid(),
              ${documentId}::uuid,
              ${chunk.chunkIndex}::smallint,
              ${chunk.content},
              ${chunk.tokenCount}::smallint,
              NULL,
              ${metadataJson}::jsonb,
              NOW()
            )
          `);
        }
      }

      await tx.knowledgeDocument.update({
        where: { id: documentId },
        data: { indexStatus: 'INDEXED' },
      });
    });

    return chunks.length;
  }

  async searchByCosineVector(
    embedding: readonly number[],
    topK: number,
    dimensionTags?: readonly string[],
  ): Promise<RetrievedKnowledgeChunk[]> {
    const safeTopK = Math.max(1, Math.min(20, Math.floor(topK)));
    const vectorLiteral = formatVectorLiteral(embedding);
    const filteredTags = normalizeTags(dimensionTags);

    const tagFilterSql =
      filteredTags.length > 0
        ? Prisma.sql`AND kd.dimension_tag = ANY(${filteredTags}::varchar[])`
        : Prisma.empty;

    const rows = await this.prisma.$queryRaw<RawRetrievedChunkRow[]>(Prisma.sql`
      SELECT
        kc.id::text AS chunk_id,
        kc.document_id::text AS document_id,
        kd.slug AS slug,
        kd.title AS title,
        kd.dimension_tag AS dimension_tag,
        kd.source_reference AS source_reference,
        kc.chunk_index AS chunk_index,
        kc.content AS content,
        (1 - (kc.embedding <=> ${vectorLiteral}::vector(768)))::float8 AS score
      FROM knowledge_chunks kc
      INNER JOIN knowledge_documents kd ON kd.id = kc.document_id
      WHERE kc.embedding IS NOT NULL
        AND kd.index_status = 'INDEXED'
        ${tagFilterSql}
      ORDER BY kc.embedding <=> ${vectorLiteral}::vector(768) ASC, kc.chunk_index ASC
      LIMIT ${safeTopK}
    `);

    return rows.map((row) => ({
      chunkId: row.chunk_id,
      documentId: row.document_id,
      slug: row.slug,
      title: row.title,
      dimensionTag: row.dimension_tag,
      sourceReference: row.source_reference,
      chunkIndex: Number(row.chunk_index),
      content: row.content,
      score: Number(row.score),
      retrievalMode: 'pgvector',
    }));
  }

  async searchBySpanishLexical(
    query: string,
    topK: number,
    dimensionTags?: readonly string[],
  ): Promise<RetrievedKnowledgeChunk[]> {
    const safeTopK = Math.max(1, Math.min(20, Math.floor(topK)));
    const tsQueryStr = buildSpanishOrTsQuery(query);
    if (tsQueryStr.length === 0) {
      return [];
    }

    const filteredTags = normalizeTags(dimensionTags);
    const tagFilterSql =
      filteredTags.length > 0
        ? Prisma.sql`AND kd.dimension_tag = ANY(${filteredTags}::varchar[])`
        : Prisma.empty;

    const rows = await this.prisma.$queryRaw<RawRetrievedChunkRow[]>(Prisma.sql`
      SELECT
        kc.id::text AS chunk_id,
        kc.document_id::text AS document_id,
        kd.slug AS slug,
        kd.title AS title,
        kd.dimension_tag AS dimension_tag,
        kd.source_reference AS source_reference,
        kc.chunk_index AS chunk_index,
        kc.content AS content,
        ts_rank_cd(
          to_tsvector('spanish', kd.title || ' ' || kc.content),
          to_tsquery('spanish', ${tsQueryStr})
        )::float8 AS score
      FROM knowledge_chunks kc
      INNER JOIN knowledge_documents kd ON kd.id = kc.document_id
      WHERE kd.index_status = 'INDEXED'
        AND to_tsvector('spanish', kd.title || ' ' || kc.content) @@ to_tsquery('spanish', ${tsQueryStr})
        ${tagFilterSql}
      ORDER BY score DESC, kc.chunk_index ASC
      LIMIT ${safeTopK}
    `);

    return rows.map((row) => ({
      chunkId: row.chunk_id,
      documentId: row.document_id,
      slug: row.slug,
      title: row.title,
      dimensionTag: row.dimension_tag,
      sourceReference: row.source_reference,
      chunkIndex: Number(row.chunk_index),
      content: row.content,
      score: Number(row.score),
      retrievalMode: 'lexical_tsvector',
    }));
  }
}
