import { Global, Module } from '@nestjs/common';
import { AuditLogService } from '../../core/audit/audit-log.service';
import { AUDIT_LOG_REPOSITORY_PORT } from '../../core/ports/audit-log.port';
import { PrismaAuditLogRepository } from './prisma-audit-log.repository';

@Global()
@Module({
  providers: [
    PrismaAuditLogRepository,
    {
      provide: AUDIT_LOG_REPOSITORY_PORT,
      useExisting: PrismaAuditLogRepository,
    },
    AuditLogService,
  ],
  exports: [AUDIT_LOG_REPOSITORY_PORT, AuditLogService],
})
export class AuditModule {}
