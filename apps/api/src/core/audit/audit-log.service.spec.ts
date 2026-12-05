import { describe, expect, it, vi } from 'vitest';
import type { AuditLogRepositoryPort } from '../ports/audit-log.port';
import type { CryptoPort } from '../ports/crypto.port';
import { AuditLogService } from './audit-log.service';

describe('MC-IDN-004 AuditLogService (append-only & PII-safe)', () => {
  it('exposes strictly append-only write surface (no update or delete methods)', () => {
    const protoMethods = Object.getOwnPropertyNames(AuditLogService.prototype);
    expect(protoMethods.some((name) => /update|delete|remove|truncate|clear/i.test(name))).toBe(
      false,
    );
  });

  it('pseudonymizes raw IP with HMAC-SHA256 and redacts sensitive metadata before persistence', async () => {
    const append = vi.fn().mockResolvedValue({
      id: 'audit-1',
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      action: 'CLINICAL_ACCESS_BLOCKED',
      resourceType: 'SCREENINGS',
      resourceId: 'scr-1',
      outcome: 'DENIED',
      ipHash: 'a'.repeat(64),
      metadata: { path: '/api/v1/screenings', email: '[REDACTED]' },
      createdAt: new Date().toISOString(),
    });
    const repo = { append, findRecent: vi.fn() } as unknown as AuditLogRepositoryPort;
    const crypto = {
      hmacSha256: vi.fn().mockReturnValue('a'.repeat(64)),
    } as unknown as CryptoPort;

    const service = new AuditLogService(repo, crypto);
    await service.recordEvent({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      action: 'CLINICAL_ACCESS_BLOCKED',
      resourceType: 'SCREENINGS',
      resourceId: 'scr-1',
      outcome: 'DENIED',
      ipAddress: '198.51.100.77',
      metadata: {
        path: '/api/v1/screenings',
        email: 'victima@unsch.edu.pe',
        password: 'raw-password',
      },
    });

    expect(crypto.hmacSha256).toHaveBeenCalledWith('198.51.100.77', 'ip');
    expect(append).toHaveBeenCalledWith({
      actorUserId: 'admin-1',
      actorRole: 'ADMIN',
      action: 'CLINICAL_ACCESS_BLOCKED',
      resourceType: 'SCREENINGS',
      resourceId: 'scr-1',
      outcome: 'DENIED',
      ipHash: 'a'.repeat(64),
      metadata: {
        path: '/api/v1/screenings',
        email: '[REDACTED]',
        password: '[REDACTED]',
      },
    });
  });
});
