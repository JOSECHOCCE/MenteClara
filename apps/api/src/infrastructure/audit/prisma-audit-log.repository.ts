import { Inject, Injectable } from '@nestjs/common';
import { AuditOutcome, Prisma, type AuditLog } from '@prisma/client';
import {
  type AppendAuditRecordPersistenceInput,
  type AuditLogQueryFilter,
  type AuditLogRepositoryPort,
  type AuditOutcomeValue,
  type StoredAuditLogRecord,
} from '../../core/ports/audit-log.port';
import { PrismaService } from '../database/prisma.service';

function toPrismaOutcome(outcome: AuditOutcomeValue): AuditOutcome {
  if (outcome === 'DENIED') return AuditOutcome.DENIED;
  if (outcome === 'ERROR') return AuditOutcome.ERROR;
  return AuditOutcome.SUCCESS;
}

function mapStoredRecord(row: AuditLog): StoredAuditLogRecord {
  const metadata =
    row.metadata !== null && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : null;

  return {
    id: row.id,
    actorUserId: row.actorUserId,
    actorRole: row.actorRole,
    action: row.action,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    outcome: row.outcome,
    ipHash: row.ipHash,
    metadata,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Repositorio estrictamente append-only sobre `audit_logs` (sin métodos de edición ni borrado). */
@Injectable()
export class PrismaAuditLogRepository implements AuditLogRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async append(entry: AppendAuditRecordPersistenceInput): Promise<StoredAuditLogRecord> {
    const created = await this.prisma.auditLog.create({
      data: {
        actorUserId: entry.actorUserId,
        actorRole: entry.actorRole,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        outcome: toPrismaOutcome(entry.outcome),
        ipHash: entry.ipHash,
        metadata: (entry.metadata as Prisma.InputJsonValue | null) ?? Prisma.JsonNull,
      },
    });
    return mapStoredRecord(created);
  }

  async findRecent(filter?: AuditLogQueryFilter): Promise<StoredAuditLogRecord[]> {
    const limit = Math.min(Math.max(filter?.limit ?? 50, 1), 200);
    const rows = await this.prisma.auditLog.findMany({
      where: {
        ...(filter?.action ? { action: filter.action } : {}),
        ...(filter?.actorUserId ? { actorUserId: filter.actorUserId } : {}),
        ...(filter?.outcome ? { outcome: toPrismaOutcome(filter.outcome) } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map(mapStoredRecord);
  }
}
