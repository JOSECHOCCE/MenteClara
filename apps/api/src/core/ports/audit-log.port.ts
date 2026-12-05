import type { Role } from '@campusmente/contracts';

/** Token hexagonal para bitácora inmutable `audit_logs` (solo inserción/lectura). */
export const AUDIT_LOG_REPOSITORY_PORT = Symbol('AUDIT_LOG_REPOSITORY_PORT');

export type AuditOutcomeValue = 'SUCCESS' | 'DENIED' | 'ERROR';

export interface RecordAuditEventInput {
  actorUserId?: string | null;
  actorRole?: Role | string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome: AuditOutcomeValue;
  ipAddress?: string | null;
  ipHash?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AppendAuditRecordPersistenceInput {
  actorUserId: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: AuditOutcomeValue;
  ipHash: string | null;
  metadata: Record<string, unknown> | null;
}

export interface StoredAuditLogRecord {
  id: string;
  actorUserId: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: AuditOutcomeValue;
  ipHash: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditLogQueryFilter {
  action?: string;
  actorUserId?: string;
  outcome?: AuditOutcomeValue;
  limit?: number;
}

/** Contrato estrictamente append-only para `audit_logs` (`RNF-SEC-04`: sin métodos update/delete). */
export interface AuditLogRepositoryPort {
  append(entry: AppendAuditRecordPersistenceInput): Promise<StoredAuditLogRecord>;
  findRecent(filter?: AuditLogQueryFilter): Promise<StoredAuditLogRecord[]>;
}
