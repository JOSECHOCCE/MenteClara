import { Inject, Injectable } from '@nestjs/common';
import { redactPiiValue } from '../logging/pii-redactor';
import {
  AUDIT_LOG_REPOSITORY_PORT,
  type AuditLogQueryFilter,
  type AuditLogRepositoryPort,
  type RecordAuditEventInput,
  type StoredAuditLogRecord,
} from '../ports/audit-log.port';
import { CRYPTO_PORT, type CryptoPort } from '../ports/crypto.port';

const HEX_SHA256_PATTERN = /^[0-9a-fA-F]{64}$/;

/**
 * Servicio transversal estrictamente append-only para registrar eventos en `audit_logs`.
 * No implementa actualización ni borrado (`RNF-SEC-04`), pseudonimiza IP vía HMAC y redacta PII en metadata.
 */
@Injectable()
export class AuditLogService {
  constructor(
    @Inject(AUDIT_LOG_REPOSITORY_PORT) private readonly repo: AuditLogRepositoryPort,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
  ) {}

  async recordEvent(input: RecordAuditEventInput): Promise<StoredAuditLogRecord> {
    const resolvedIpHash = this.resolveIpHash(input);
    const sanitizedMetadata =
      input.metadata !== undefined
        ? (redactPiiValue(input.metadata) as Record<string, unknown>)
        : null;

    return this.repo.append({
      actorUserId: input.actorUserId ?? null,
      actorRole: input.actorRole ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      outcome: input.outcome,
      ipHash: resolvedIpHash,
      metadata: sanitizedMetadata,
    });
  }

  async listRecentEvents(filter?: AuditLogQueryFilter): Promise<StoredAuditLogRecord[]> {
    return this.repo.findRecent(filter);
  }

  private resolveIpHash(input: RecordAuditEventInput): string | null {
    if (input.ipHash && HEX_SHA256_PATTERN.test(input.ipHash)) {
      return input.ipHash.toLowerCase();
    }
    const rawIp = input.ipAddress?.trim();
    if (!rawIp) {
      return null;
    }
    return this.crypto.hmacSha256(rawIp, 'ip');
  }
}
