import { ProcessRole } from '@campusmente/contracts';

/** Token de inyección hexagonal para el puerto de colas asíncronas. */
export const QUEUE_PORT = Symbol('QUEUE_PORT');

/** Nombres oficiales de las colas del sistema (`docs/03` §4.2). */
export const QUEUE_NAMES = {
  ASSESSMENT_ANALYZE: 'assessment.analyze',
  RAG_INDEX: 'rag.index',
  OPS_BACKUP: 'ops.backup',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const DLQ_SUFFIX = '.dlq';

export function getDlqName(queueName: QueueName): string {
  return `${queueName}${DLQ_SUFFIX}`;
}

export interface QueueRetryPolicy {
  attempts: number;
  backoffDelayMs: number;
}

/** Políticas predeterminadas de reintento y backoff exponencial por cola (`docs/03` §4.2). */
export const DEFAULT_QUEUE_POLICIES: Readonly<Record<QueueName, QueueRetryPolicy>> = {
  [QUEUE_NAMES.ASSESSMENT_ANALYZE]: { attempts: 3, backoffDelayMs: 2000 },
  [QUEUE_NAMES.RAG_INDEX]: { attempts: 3, backoffDelayMs: 3000 },
  [QUEUE_NAMES.OPS_BACKUP]: { attempts: 2, backoffDelayMs: 10000 },
};

export interface EnqueueJobOptions {
  jobId?: string;
  attempts?: number;
  backoffDelayMs?: number;
  delayMs?: number;
  repeat?: {
    pattern: string;
    tz?: string;
  };
}

export interface QueueJobContext<T = unknown> {
  id: string;
  name: QueueName;
  data: T;
  attemptsMade: number;
}

export type QueueProcessorFn<T = unknown> = (job: QueueJobContext<T>) => Promise<unknown>;

export interface DlqJobRecord<T = unknown> {
  originalQueue: QueueName;
  originalJobId: string;
  payload: T;
  failedReason: string;
  attemptsMade: number;
  failedAt: string;
}

export interface QueueMetrics {
  queueName: QueueName;
  dlqName: string;
  waiting: number;
  active: number;
  delayed: number;
  completed: number;
  failed: number;
  dlqCount: number;
}

export interface QueuesHealthSnapshot {
  processRole: ProcessRole;
  workersActive: boolean;
  queues: QueueMetrics[];
}

/**
 * Puerto hexagonal agnóstico de proveedor para colas de mensajes asíncronas y DLQ.
 */
export interface QueuePort {
  enqueue<T>(queue: QueueName, data: T, options?: EnqueueJobOptions): Promise<{ jobId: string }>;
  registerWorker<T>(queue: QueueName, handler: QueueProcessorFn<T>): Promise<void>;
  getQueuesHealth(): Promise<QueuesHealthSnapshot>;
  getDlqJobs<T = unknown>(queue: QueueName, limit?: number): Promise<DlqJobRecord<T>[]>;
}
