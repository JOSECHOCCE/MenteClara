import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { afterAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { QUEUE_NAMES, QUEUE_PORT, QueuePort } from '../../src/core/ports/queue.port';
import { BullMqQueueAdapter } from '../../src/infrastructure/queue/bullmq-queue.adapter';

const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';

async function waitUntil(predicate: () => Promise<boolean>, timeoutMs = 6000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  throw new Error(`Condition not met within ${timeoutMs}ms`);
}

describe('MC-INF-002 BullMqQueueAdapter (QueuePort integration against real Redis 7)', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterAll(async () => {
    for (const cleanup of cleanups.reverse()) {
      await cleanup();
    }
  });

  function createIsolatedAdapter(processRole: 'all' | 'api' | 'worker', prefix: string) {
    const adapter = new BullMqQueueAdapter({
      redisUrl: REDIS_URL,
      prefix,
      processRole,
    });
    cleanups.push(async () => {
      await adapter.obliterateAllForTest();
      await adapter.onModuleDestroy();
    });
    return adapter;
  }

  it('enqueues and processes jobs in assessment.analyze reporting real queue health', async () => {
    const prefix = `mctest-${randomUUID().slice(0, 8)}`;
    const queue = createIsolatedAdapter('all', prefix);
    const processed: Array<{ screeningId: string; id: string }> = [];

    await queue.registerWorker<{ screeningId: string }>(
      QUEUE_NAMES.ASSESSMENT_ANALYZE,
      async (job) => {
        processed.push({ id: job.id, screeningId: job.data.screeningId });
      },
    );

    const enqueued = await queue.enqueue(
      QUEUE_NAMES.ASSESSMENT_ANALYZE,
      { screeningId: 'scr-101' },
      { jobId: 'analyze:scr-101' },
    );
    expect(enqueued.jobId).toBe('analyze-scr-101');

    await waitUntil(async () => processed.length === 1);
    expect(processed[0]).toEqual({ id: 'analyze-scr-101', screeningId: 'scr-101' });

    const health = await queue.getQueuesHealth();
    expect(health.processRole).toBe('all');
    expect(health.workersActive).toBe(true);
    expect(health.queues.map((q) => q.queueName)).toEqual([
      QUEUE_NAMES.ASSESSMENT_ANALYZE,
      QUEUE_NAMES.RAG_INDEX,
      QUEUE_NAMES.OPS_BACKUP,
    ]);
    const analyzeStats = health.queues.find((q) => q.queueName === QUEUE_NAMES.ASSESSMENT_ANALYZE);
    expect(analyzeStats?.completed).toBeGreaterThanOrEqual(1);
    expect(analyzeStats?.dlqCount).toBe(0);
  }, 15_000);

  it('retries failed jobs with exponential backoff and recovers without moving to DLQ', async () => {
    const prefix = `mctest-${randomUUID().slice(0, 8)}`;
    const queue = createIsolatedAdapter('all', prefix);
    let invocations = 0;
    let succeededAttempt = 0;

    await queue.registerWorker<{ screeningId: string }>(
      QUEUE_NAMES.ASSESSMENT_ANALYZE,
      async (job) => {
        invocations += 1;
        if (invocations === 1) {
          throw new Error('Transient AI Gateway 429');
        }
        succeededAttempt = job.attemptsMade + 1;
      },
    );

    await queue.enqueue(
      QUEUE_NAMES.ASSESSMENT_ANALYZE,
      { screeningId: 'scr-retry' },
      { attempts: 3, backoffDelayMs: 60 },
    );

    await waitUntil(async () => succeededAttempt > 0);
    expect(invocations).toBe(2);
    expect(succeededAttempt).toBe(2);

    const dlq = await queue.getDlqJobs(QUEUE_NAMES.ASSESSMENT_ANALYZE);
    expect(dlq).toHaveLength(0);
  }, 15_000);

  it('moves permanently failing jobs after max retries into the corresponding .dlq queue', async () => {
    const prefix = `mctest-${randomUUID().slice(0, 8)}`;
    const queue = createIsolatedAdapter('all', prefix);
    let attemptsSeen = 0;

    await queue.registerWorker<{ documentId: string }>(QUEUE_NAMES.RAG_INDEX, async () => {
      attemptsSeen += 1;
      throw new Error('Embedding provider unreachable');
    });

    await queue.enqueue(
      QUEUE_NAMES.RAG_INDEX,
      { documentId: 'doc-999' },
      { jobId: 'rag-doc-999', attempts: 3, backoffDelayMs: 40 },
    );

    await waitUntil(async () => {
      const dlqJobs = await queue.getDlqJobs(QUEUE_NAMES.RAG_INDEX);
      return dlqJobs.length === 1;
    }, 8000);

    expect(attemptsSeen).toBe(3);
    const dlqJobs = await queue.getDlqJobs(QUEUE_NAMES.RAG_INDEX);
    expect(dlqJobs[0]).toMatchObject({
      originalQueue: QUEUE_NAMES.RAG_INDEX,
      originalJobId: 'rag-doc-999',
      failedReason: 'Embedding provider unreachable',
      attemptsMade: 3,
      payload: { documentId: 'doc-999' },
    });

    const health = await queue.getQueuesHealth();
    const ragStats = health.queues.find((q) => q.queueName === QUEUE_NAMES.RAG_INDEX);
    expect(ragStats?.dlqName).toBe('rag.index.dlq');
    expect(ragStats?.dlqCount).toBe(1);
  }, 15_000);

  it('respects PROCESS_ROLE=api producer-only vs PROCESS_ROLE=worker consumer separation', async () => {
    const prefix = `mctest-${randomUUID().slice(0, 8)}`;
    const apiProducer = createIsolatedAdapter('api', prefix);
    const consumed: string[] = [];

    // En modo api, registerWorker no levanta consumidores BullMQ
    await apiProducer.registerWorker<{ tag: string }>(QUEUE_NAMES.OPS_BACKUP, async (job) => {
      consumed.push(`api:${job.data.tag}`);
    });
    await apiProducer.enqueue(QUEUE_NAMES.OPS_BACKUP, { tag: 'manual-1' });

    const apiHealth = await apiProducer.getQueuesHealth();
    expect(apiHealth.processRole).toBe('api');
    expect(apiHealth.workersActive).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(consumed).toHaveLength(0);

    // Un proceso worker separado con el mismo prefijo sí consume el job pendiente
    const workerConsumer = createIsolatedAdapter('worker', prefix);
    await workerConsumer.registerWorker<{ tag: string }>(QUEUE_NAMES.OPS_BACKUP, async (job) => {
      consumed.push(`worker:${job.data.tag}`);
    });

    await waitUntil(async () => consumed.length === 1);
    expect(consumed).toEqual(['worker:manual-1']);
  }, 15_000);

  it('wires QUEUE_PORT cleanly through NestJS AppModule DI without requiring active workers', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();

    const injectedQueue: QueuePort = moduleRef.get<QueuePort>(QUEUE_PORT);
    expect(injectedQueue).toBeDefined();

    await moduleRef.close();
  });
});
