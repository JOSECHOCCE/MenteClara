import { ProcessRole, ProcessRoleSchema } from '@campusmente/contracts';
import { Global, Module } from '@nestjs/common';
import { QUEUE_PORT } from '../../core/ports/queue.port';
import { BULLMQ_QUEUE_OPTIONS, BullMqQueueAdapter } from './bullmq-queue.adapter';

function resolveEnvProcessRole(): ProcessRole {
  const raw = process.env['PROCESS_ROLE'] ?? 'all';
  const parsed = ProcessRoleSchema.safeParse(raw);
  return parsed.success ? parsed.data : 'all';
}

@Global()
@Module({
  providers: [
    {
      provide: BULLMQ_QUEUE_OPTIONS,
      useFactory: () => ({
        redisUrl: process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379',
        prefix: 'bull',
        processRole: resolveEnvProcessRole(),
      }),
    },
    BullMqQueueAdapter,
    {
      provide: QUEUE_PORT,
      useExisting: BullMqQueueAdapter,
    },
  ],
  exports: [QUEUE_PORT, BullMqQueueAdapter],
})
export class QueueModule {}
