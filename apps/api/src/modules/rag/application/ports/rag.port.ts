/** Token de inyección hexagonal para la persistencia de conocimiento y consultas vectoriales/léxicas. */
export const RAG_REPOSITORY_PORT = Symbol('RAG_REPOSITORY_PORT');

/** Token de inyección hexagonal para la recuperación psicoeducativa RAG (`pgvector` + fallback léxico). */
export const RAG_RETRIEVER_PORT = Symbol('RAG_RETRIEVER_PORT');

export type KnowledgeIndexStatusValue = 'PENDING' | 'INDEXED' | 'FAILED';

export type KnowledgeRetrievalMode = 'pgvector' | 'lexical_tsvector';

export interface KnowledgeDocumentRecord {
  id: string;
  slug: string;
  title: string;
  dimensionTag: string;
  sourceReference: string;
  contentMd: string;
  checksumSha256: string;
  indexStatus: KnowledgeIndexStatusValue;
  updatedAt: Date;
}

export interface UpsertKnowledgeDocumentInput {
  slug: string;
  title: string;
  dimensionTag: string;
  sourceReference: string;
  contentMd: string;
  checksumSha256: string;
  indexStatus?: KnowledgeIndexStatusValue;
}

export interface IndexedChunkInput {
  chunkIndex: number;
  content: string;
  tokenCount: number;
  embedding: readonly number[] | null;
  metadata: Record<string, unknown>;
}

export interface RetrievedKnowledgeChunk {
  chunkId: string;
  documentId: string;
  slug: string;
  title: string;
  dimensionTag: string;
  sourceReference: string;
  chunkIndex: number;
  content: string;
  score: number;
  retrievalMode: KnowledgeRetrievalMode;
}

export interface RetrieveKnowledgeInput {
  query: string;
  topK?: number;
  dimensionTags?: readonly string[];
}

export interface RagRepositoryPort {
  upsertDocument(input: UpsertKnowledgeDocumentInput): Promise<KnowledgeDocumentRecord>;
  findDocumentById(documentId: string): Promise<KnowledgeDocumentRecord | null>;
  markDocumentStatus(documentId: string, status: KnowledgeIndexStatusValue): Promise<void>;
  replaceDocumentChunks(documentId: string, chunks: readonly IndexedChunkInput[]): Promise<number>;
  searchByCosineVector(
    embedding: readonly number[],
    topK: number,
    dimensionTags?: readonly string[],
  ): Promise<RetrievedKnowledgeChunk[]>;
  searchBySpanishLexical(
    query: string,
    topK: number,
    dimensionTags?: readonly string[],
  ): Promise<RetrievedKnowledgeChunk[]>;
}

export interface RagRetrieverPort {
  retrieve(input: RetrieveKnowledgeInput): Promise<RetrievedKnowledgeChunk[]>;
}
