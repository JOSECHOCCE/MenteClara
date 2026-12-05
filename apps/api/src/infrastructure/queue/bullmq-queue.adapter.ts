import { ProcessRole, ProcessRoleSchema } from '@campusmente/contracts';
import { Inject, Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import { ConnectionOptions, Job, Queue, Worker } from 'bullmq';
import {
  DEFAULT_QUEUE_POLICIES,
  DlqJobRecord,
  EnqueueJobOptions,
  QUEUE_NAMES,
  QueueMetrics,
  QueueName,
  QueuePort,
  QueueProcessorFn,
  QueuesHealthSnapshot,
  getDlqName,
} from '../../core/ports/queue.port';

export const BULLMQ_QUEUE_OPTIONS = Symbol('BULLMQ_QUEUE_OPTIONS');

export interface BullMqQueueOptions {
  redisUrl?: string;
  prefix?: string;
  processRole?: ProcessRole;
  concurrency?: number;
}

const DEFAULT_PREFIX = 'bull';
const DEFAULT_CONCURRENCY = 2;
const COMPLETE_RETENTION_COUNT = 100;
const FAIL_RETENTION_COUNT = 250;

function parseRedisConnectionOptions(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  const dbSegment = url.pathname.replace(/^\//, '');
  const parsedDb = dbSegment.length > 0 ? Number(dbSegment) : undefined;

  return {
    host: url.hostname || '127.0.0.1',
    port: url.port ? Number(url.port) : 6379,
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: Number.isInteger(parsedDb) ? parsedDb : undefined,
    tls: url.protocol === 'rediss:' ? {} : undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}

function resolveProcessRole(explicitRole?: ProcessRole): ProcessRole {
  if (explicitRole) {
    return explicitRole;
  }
  const raw = process.env['PROCESS_ROLE'] ?? 'all';
  const parsed = ProcessRoleSchema.safeParse(raw);
  return parsed.success ? parsed.data : 'all';
}

@Injectable()
export class BullMqQueueAdapter implements QueuePort, OnModuleDestroy {
  private readonly connectionOptions: ConnectionOptions;
  private readonly prefix: string;
  private readonly processRole: ProcessRole;
  private readonly concurrency: number;
  private readonly queues = new Map<string, Queue>();
  private readonly workers = new Map<QueueName, Worker>();
  private readonly pendingDlqWrites = new Set<Promise<void>>();

  constructor(@Optional() @Inject(BULLMQ_QUEUE_OPTIONS) options?: BullMqQueueOptions) {
    const redisUrl = options?.redisUrl ?? process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';
    this.connectionOptions = parseRedisConnectionOptions(redisUrl);
    this.prefix = options?.prefix ?? DEFAULT_PREFIX;
    this.processRole = resolveProcessRole(options?.processRole);
    this.concurrency = options?.concurrency ?? DEFAULT_CONCURRENCY;
  }

  private get workersEnabled(): boolean {
    return this.processRole === 'all' || this.processRole === 'worker';
  }

  async enqueue<T>(
    queueName: QueueName,
    data: T,
    options?: EnqueueJobOptions,
  ): Promise<{ jobId: string }> {
    const queue = this.getOrCreateQueue(queueName);
    const defaultPolicy = DEFAULT_QUEUE_POLICIES[queueName];
    const attempts = options?.attempts ?? defaultPolicy.attempts;
    const backoffDelayMs = options?.backoffDelayMs ?? defaultPolicy.backoffDelayMs;

    const sanitizedJobId = options?.jobId ? this.sanitizeJobId(options.jobId) : undefined;

    if (options?.repeat) {
      const schedulerId = sanitizedJobId ?? `${queueName}-cron`;
      const scheduledJob = await queue.upsertJobScheduler(
        schedulerId,
        {
          pattern: options.repeat.pattern,
          tz: options.repeat.tz,
        },
        {
          name: queueName,
          data,
          opts: {
            attempts,
            backoff: {
              type: 'exponential',
              delay: backoffDelayMs,
            },
            removeOnComplete: COMPLETE_RETENTION_COUNT,
            removeOnFail: FAIL_RETENTION_COUNT,
          },
        },
      );
      return { jobId: String(scheduledJob.id ?? schedulerId) };
    }

    const job = await queue.add(queueName, data, {
      jobId: sanitizedJobId,
      attempts,
      backoff: {
        type: 'exponential',
        delay: backoffDelayMs,
      },
      delay: options?.delayMs,
      removeOnComplete: COMPLETE_RETENTION_COUNT,
      removeOnFail: FAIL_RETENTION_COUNT,
    });

    return { jobId: String(job.id ?? sanitizedJobId ?? '') };
  }

  async registerWorker<T>(queueName: QueueName, handler: QueueProcessorFn<T>): Promise<void> {
    if (!this.workersEnabled) {
      return;
    }
    if (this.workers.has(queueName)) {
      throw new Error(`Ya existe un worker registrado para la cola "${queueName}".`);
    }

    const worker = new Worker(
      queueName,
      async (job: Job) =>
        handler({
          id: String(job.id ?? ''),
          name: queueName,
          data: job.data as T,
          attemptsMade: job.attemptsMade,
        }),
      {
        connection: this.connectionOptions,
        prefix: this.prefix,
        concurrency: this.concurrency,
      },
    );

    worker.on('error', () => undefined);
    worker.on('failed', (job, error) => {
      if (!job) {
        return;
      }
      const maxAttempts = job.opts.attempts ?? DEFAULT_QUEUE_POLICIES[queueName].attempts;
      if (job.attemptsMade >= maxAttempts) {
        const writeTask = this.routeToDlq(queueName, job, error).finally(() => {
          this.pendingDlqWrites.delete(writeTask);
        });
        this.pendingDlqWrites.add(writeTask);
      }
    });

    await worker.waitUntilReady();
    this.workers.set(queueName, worker);
  }

  async getQueuesHealth(): Promise<QueuesHealthSnapshot> {
    const queueList = Object.values(QUEUE_NAMES);
    const queues: QueueMetrics[] = await Promise.all(
      queueList.map(async (queueName) => {
        const queue = this.getOrCreateQueue(queueName);
        const dlqName = getDlqName(queueName);
        const dlq = this.getOrCreateQueue(dlqName);

        const [counts, dlqCounts] = await Promise.all([
          queue.getJobCounts('waiting', 'active', 'delayed', 'completed', 'failed'),
          dlq.getJobCounts('waiting', 'delayed', 'prioritized'),
        ]);

        return {
          queueName,
          dlqName,
          waiting: counts['waiting'] ?? 0,
          active: counts['active'] ?? 0,
          delayed: counts['delayed'] ?? 0,
          completed: counts['completed'] ?? 0,
          failed: counts['failed'] ?? 0,
          dlqCount:
            (dlqCounts['waiting'] ?? 0) +
            (dlqCounts['delayed'] ?? 0) +
            (dlqCounts['prioritized'] ?? 0),
        };
      }),
    );

    return {
      processRole: this.processRole,
      workersActive: this.workersEnabled && this.workers.size > 0,
      queues,
    };
  }

  async getDlqJobs<T = unknown>(queueName: QueueName, limit = 50): Promise<DlqJobRecord<T>[]> {
    const dlq = this.getOrCreateQueue(getDlqName(queueName));
    const endIndex = Math.max(0, limit - 1);
    const jobs = await dlq.getJobs(['waiting', 'delayed', 'completed', 'failed'], 0, endIndex);

    return jobs.map((job) => job.data as DlqJobRecord<T>);
  }

  async obliterateAllForTest(): Promise<void> {
    await Promise.allSettled([...this.pendingDlqWrites]);
    await this.closeWorkers();

    for (const queueName of Object.values(QUEUE_NAMES)) {
      const mainQueue = this.getOrCreateQueue(queueName);
      const dlqQueue = this.getOrCreateQueue(getDlqName(queueName));
      await mainQueue.obliterate({ force: true }).catch(() => undefined);
      await dlqQueue.obliterate({ force: true }).catch(() => undefined);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([...this.pendingDlqWrites]);
    await this.closeWorkers();

    await Promise.allSettled(
      [...this.queues.values()].map(async (queue) => {
        await queue.close().catch(() => undefined);
      }),
    );
    this.queues.clear();
  }

  private getOrCreateQueue(queueOrDlqName: string): Queue {
    const existing = this.queues.get(queueOrDlqName);
    if (existing) {
      return existing;
    }

    const queue = new Queue(queueOrDlqName, {
      connection: this.connectionOptions,
      prefix: this.prefix,
    });
    queue.on('error', () => undefined);
    this.queues.set(queueOrDlqName, queue);
    return queue;
  }

  private async routeToDlq(queueName: QueueName, job: Job, error: Error): Promise<void> {
    const dlq = this.getOrCreateQueue(getDlqName(queueName));
    const originalJobId = String(job.id ?? '');
    const record: DlqJobRecord = {
      originalQueue: queueName,
      originalJobId,
      payload: job.data,
      failedReason: error.message,
      attemptsMade: job.attemptsMade,
      failedAt: new Date().toISOString(),
    };

    await dlq.add(getDlqName(queueName), record, {
      jobId: originalJobId ? `dlq-${this.sanitizeJobId(originalJobId)}` : undefined,
      removeOnFail: FAIL_RETENTION_COUNT,
    });
  }

  private sanitizeJobId(jobId: string): string {
    return jobId.replace(/:/g, '-');
  }

  private async closeWorkers(): Promise<void> {
    await Promise.allSettled(
      [...this.workers.values()].map(async (worker) => {
        await worker.close().catch(() => undefined);
      }),
    );
    this.workers.clear();
  }
}
