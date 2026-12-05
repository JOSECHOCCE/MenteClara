import { randomUUID } from 'node:crypto';
import type { AdminOpsOverviewResponse, TriggerBackupResponse } from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { AuditLogService } from '../../../core/audit/audit-log.service';
import { AI_ROUTER_PORT, AiRouterPort } from '../../../core/ports/ai-router.port';
import { CACHE_PORT, CachePort } from '../../../core/ports/cache.port';
import { QUEUE_NAMES, QUEUE_PORT, QueuePort } from '../../../core/ports/queue.port';
import {
  ANALYTICS_REPOSITORY_PORT,
  AnalyticsRepositoryPort,
} from './ports/analytics-repository.port';

const RECENT_BACKUPS_LIMIT = 10;

@Injectable()
export class AdminOpsService {
  constructor(
    @Inject(ANALYTICS_REPOSITORY_PORT)
    private readonly analyticsRepository: AnalyticsRepositoryPort,
    @Inject(CACHE_PORT)
    private readonly cachePort: CachePort,
    @Inject(QUEUE_PORT)
    private readonly queuePort: QueuePort,
    @Inject(AI_ROUTER_PORT)
    private readonly aiRouterPort: AiRouterPort,
    @Inject(AuditLogService)
    private readonly auditLogService: AuditLogService,
  ) {}

  async getOpsOverview(): Promise<AdminOpsOverviewResponse> {
    const [database, cache, queues, recentBackups] = await Promise.all([
      this.analyticsRepository.checkDatabaseAndPgVectorHealth(),
      this.cachePort.getStats(),
      this.queuePort.getQueuesHealth(),
      this.analyticsRepository.listRecentBackupRecords(RECENT_BACKUPS_LIMIT),
    ]);

    const aiGateway = this.aiRouterPort.getMetricsSnapshot();

    return {
      generatedAt: new Date().toISOString(),
      database,
      cache,
      queues,
      aiGateway,
      recentBackups,
    };
  }

  async triggerManualBackup(
    adminUserId: string,
    clientIp: string | null,
  ): Promise<TriggerBackupResponse> {
    const requestedAt = new Date().toISOString();
    const { jobId } = await this.queuePort.enqueue(
      QUEUE_NAMES.OPS_BACKUP,
      {
        triggeredBy: 'MANUAL_ADMIN',
        requestedBy: adminUserId,
      },
      {
        jobId: `backup-manual-${Date.now()}-${randomUUID().slice(0, 6)}`,
      },
    );

    await this.auditLogService.recordEvent({
      actorUserId: adminUserId,
      actorRole: 'ADMIN',
      action: 'ADMIN_BACKUP_TRIGGERED',
      resourceType: 'BACKUP',
      resourceId: jobId,
      outcome: 'SUCCESS',
      ipAddress: clientIp,
      metadata: {
        queue: QUEUE_NAMES.OPS_BACKUP,
        triggeredBy: 'MANUAL_ADMIN',
      },
    });

    return {
      jobId,
      queue: QUEUE_NAMES.OPS_BACKUP,
      triggeredBy: 'MANUAL_ADMIN',
      requestedAt,
    };
  }
}
