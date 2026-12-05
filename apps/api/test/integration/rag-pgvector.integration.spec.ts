import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import { BULLMQ_QUEUE_OPTIONS } from '../../src/infrastructure/queue/bullmq-queue.adapter';
import { PgVectorRetriever } from '../../src/modules/rag/application/pgvector-retriever.service';
import { RagIndexProcessor } from '../../src/modules/rag/application/rag-index.processor';

const DEFAULT_DOCKER_DB_URL =
  'postgresql://menteclara:menteclara_dev_password@127.0.0.1:5433/menteclara_db?schema=public';
const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';

function assertSafeDockerDatabaseUrl(): void {
  const candidate = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
  const parsed = new URL(candidate);
  if (parsed.port === '5432' && process.env['ALLOW_NATIVE_5432_TESTS'] !== 'true') {
    throw new Error(
      'Seguridad: rag-pgvector.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
    );
  }
}

const SEMANTIC_CONCEPT_GROUPS: ReadonlyArray<{ dim: number; keywords: readonly string[] }> = [
  {
    dim: 0,
    keywords: [
      'insomnio',
      'sueno',
      'sueño',
      'dormir',
      'madrugada',
      'amanecida',
      'amanecidas',
      'descanso',
      'rem',
      'cafeina',
      'cafeína',
      'nocturna',
    ],
  },
  {
    dim: 1,
    keywords: [
      'parcial',
      'parciales',
      'examen',
      'examenes',
      'exámenes',
      'estudiar',
      'estudio',
      'ansiedad',
      'estres',
      'estrés',
      'exposiciones',
      'respiracion',
      'respiración',
    ],
  },
  {
    dim: 2,
    keywords: [
      'burnout',
      'agotamiento',
      'sobrecarga',
      'academica',
      'académica',
      'academico',
      'académico',
      'paralisis',
      'parálisis',
      'informe',
      'laboratorios',
      'micro',
    ],
  },
  {
    dim: 3,
    keywords: [
      'animo',
      'ánimo',
      'desanimo',
      'desánimo',
      'depresion',
      'depresión',
      'aislamiento',
      'activacion',
      'activación',
      'conductual',
      'motivacion',
      'motivación',
    ],
  },
  {
    dim: 4,
    keywords: [
      'crisis',
      'emergencia',
      '113',
      'samu',
      '106',
      'contencion',
      'contención',
      'presencial',
      'bienestar',
      'psicologia',
      'psicología',
    ],
  },
];

function computeSemanticEmbedding768(rawText: string): number[] {
  const vec = new Array<number>(768).fill(0);
  const normalized = rawText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const tokens = normalized.match(/[a-z0-9]+/g) ?? [];

  for (const token of tokens) {
    for (const group of SEMANTIC_CONCEPT_GROUPS) {
      if (
        group.keywords.some((kw) =>
          token.includes(kw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')),
        )
      ) {
        vec[group.dim] = (vec[group.dim] ?? 0) + 1.5;
      }
    }
    let hash = 0;
    for (let i = 0; i < token.length; i += 1) {
      hash = (hash * 31 + token.charCodeAt(i)) % 750;
    }
    const bucket = 10 + hash;
    vec[bucket] = (vec[bucket] ?? 0) + 0.15;
  }

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

class EphemeralEmbeddingGateway {
  private server: http.Server | null = null;
  baseUrl = '';

  async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      void this.handle(req, res);
    });
    await new Promise<void>((resolve) => {
      this.server?.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral embedding gateway');
    }
    this.baseUrl = `http://127.0.0.1:${addr.port}/v1/test/gw`;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => {
      this.server?.close(() => resolve());
    });
    this.server = null;
  }

  private async handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
    }
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      requests?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const embeddings = (payload.requests ?? []).map((item) => ({
      values: computeSemanticEmbedding768(item.content?.parts?.[0]?.text ?? ''),
    }));
    res.writeHead(200, { 'content-type': 'application/json', 'cf-aig-cache-status': 'MISS' });
    res.end(
      JSON.stringify({ embeddings, usageMetadata: { totalTokenCount: embeddings.length * 40 } }),
    );
  }
}

async function waitForAllDocumentsIndexed(
  prisma: PrismaService,
  docIds: string[],
  timeoutMs = 15_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const count = await prisma.knowledgeDocument.count({
      where: { id: { in: docIds }, indexStatus: 'INDEXED' },
    });
    if (count === docIds.length) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error('Timeout esperando a que BullMQ rag.index indexe los documentos en PostgreSQL.');
}

describe('MC-AI-002 Curated Corpus, BullMQ rag.index Worker & PgVector HNSW Retriever (real DB + Redis)', () => {
  let embeddingGateway: EphemeralEmbeddingGateway;
  let prisma: PrismaService;
  let redis: Redis;
  let processor: RagIndexProcessor;
  let retriever: PgVectorRetriever;
  let closeModule: (() => Promise<void>) | null = null;
  const testRunId = randomUUID().slice(0, 8);
  const queuePrefix = `mc:ragtest:${testRunId}`;
  const savedEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    assertSafeDockerDatabaseUrl();
    embeddingGateway = new EphemeralEmbeddingGateway();
    await embeddingGateway.start();

    for (const key of ['AI_ENABLED', 'AI_GATEWAY_BASE_URL', 'GEMINI_API_KEY', 'PROCESS_ROLE']) {
      savedEnv[key] = process.env[key];
    }

    process.env['DATABASE_URL'] = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
    process.env['REDIS_URL'] = REDIS_URL;
    process.env['AI_ENABLED'] = 'true';
    process.env['AI_GATEWAY_BASE_URL'] = embeddingGateway.baseUrl;
    process.env['GEMINI_API_KEY'] = 'test-rag-gemini-key';
    process.env['PROCESS_ROLE'] = 'all';

    redis = new Redis(REDIS_URL);
    await redis.ping();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(BULLMQ_QUEUE_OPTIONS)
      .useValue({
        redisUrl: REDIS_URL,
        prefix: queuePrefix,
        processRole: 'all',
      })
      .compile();

    await moduleRef.init();
    closeModule = () => moduleRef.close();

    prisma = moduleRef.get<PrismaService>(PrismaService);
    processor = moduleRef.get<RagIndexProcessor>(RagIndexProcessor);
    retriever = moduleRef.get<PgVectorRetriever>(PgVectorRetriever);
    await processor.startWorker();
  }, 20_000);

  afterAll(async () => {
    await closeModule?.();
    if (redis) {
      const testKeys = await redis.keys(`${queuePrefix}:*`);
      if (testKeys.length > 0) {
        await redis.unlink(...testKeys);
      }
      await redis.quit();
    }
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
    await embeddingGateway?.stop();
  });

  it('indexes curated UNSCH corpus via BullMQ rag.index into pgvector and retrieves SLEEP + academic stress in top-3', async () => {
    const syncedDocs = await processor.syncAndEnqueueCuratedCorpus();
    expect(syncedDocs.length).toBeGreaterThanOrEqual(5);

    await waitForAllDocumentsIndexed(
      prisma,
      syncedDocs.map((d) => d.id),
    );

    const chunkCount = await prisma.knowledgeChunk.count({
      where: { documentId: { in: syncedDocs.map((d) => d.id) } },
    });
    expect(chunkCount).toBeGreaterThanOrEqual(5);

    // Consulta obligatoria de verificación MC-AI-002: sueño + parciales/estrés académico en top-3 vía pgvector <=>
    const results = await retriever.retrieve({
      query: 'insomnio por estudiar de madrugada antes de parciales',
      topK: 3,
    });
    expect(results).toHaveLength(3);
    expect(results.every((r) => r.retrievalMode === 'pgvector')).toBe(true);

    const topTags = new Set(results.map((r) => r.dimensionTag));
    expect(topTags.has('SLEEP')).toBe(true);
    expect(topTags.has('ANXIETY') || topTags.has('ACADEMIC_BURNOUT')).toBe(true);

    // Filtrado opcional por dimensionTag
    const sleepOnly = await retriever.retrieve({
      query: 'insomnio por estudiar de madrugada antes de parciales',
      dimensionTags: ['SLEEP'],
      topK: 3,
    });
    expect(sleepOnly.length).toBeGreaterThanOrEqual(1);
    expect(sleepOnly.every((r) => r.dimensionTag === 'SLEEP')).toBe(true);
  }, 20_000);

  it('falls back cleanly to PostgreSQL Spanish tsvector search when embedding API is disabled', async () => {
    const prevAiEnabled = process.env['AI_ENABLED'];
    process.env['AI_ENABLED'] = 'false';
    try {
      const lexicalResults = await retriever.retrieve({
        query: 'insomnio por estudiar de madrugada antes de parciales',
        topK: 3,
      });
      expect(lexicalResults.length).toBeGreaterThanOrEqual(2);
      expect(lexicalResults.every((r) => r.retrievalMode === 'lexical_tsvector')).toBe(true);
      const tags = new Set(lexicalResults.map((r) => r.dimensionTag));
      expect(tags.has('SLEEP')).toBe(true);
      expect(tags.has('ANXIETY') || tags.has('ACADEMIC_BURNOUT')).toBe(true);
    } finally {
      process.env['AI_ENABLED'] = prevAiEnabled;
    }
  });
});
