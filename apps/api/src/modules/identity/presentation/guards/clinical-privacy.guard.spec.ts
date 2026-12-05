import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { AuditLogService } from '../../../../core/audit/audit-log.service';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import { ClinicalPrivacyGuard } from './clinical-privacy.guard';

function createHttpContext(req: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('MC-IDN-004 ClinicalPrivacyGuard', () => {
  it('throws 401 UNAUTHENTICATED when authSession is missing', async () => {
    const guard = new ClinicalPrivacyGuard(new Reflector(), {
      recordEvent: vi.fn(),
    } as unknown as AuditLogService);

    await expect(guard.canActivate(createHttpContext({ headers: {} }))).rejects.toMatchObject({
      errorCode: 'UNAUTHENTICATED',
    } satisfies Partial<DomainHttpException>);
  });

  it('blocks ADMIN with 403 CLINICAL_PRIVACY_VIOLATION and inserts DENIED audit event', async () => {
    const recordEvent = vi.fn().mockResolvedValue({ id: 'audit-1' });
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue('SCREENINGS'),
    } as unknown as Reflector;
    const guard = new ClinicalPrivacyGuard(reflector, {
      recordEvent,
    } as unknown as AuditLogService);

    await expect(
      guard.canActivate(
        createHttpContext({
          method: 'GET',
          originalUrl: '/api/v1/screenings/scr-99',
          params: { id: 'scr-99' },
          headers: { 'x-forwarded-for': '203.0.113.55' },
          authSession: { userId: 'admin-1', role: 'ADMIN', status: 'ACTIVE' },
        }),
      ),
    ).rejects.toMatchObject({
      errorCode: 'CLINICAL_PRIVACY_VIOLATION',
    } satisfies Partial<DomainHttpException>);

    expect(recordEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 'admin-1',
        actorRole: 'ADMIN',
        action: 'CLINICAL_ACCESS_BLOCKED',
        resourceType: 'SCREENINGS',
        resourceId: 'scr-99',
        outcome: 'DENIED',
        ipAddress: '203.0.113.55',
      }),
    );
  });

  it('allows STUDENT and PSYCHOLOGIST past ClinicalPrivacyGuard', async () => {
    const recordEvent = vi.fn();
    const guard = new ClinicalPrivacyGuard(new Reflector(), {
      recordEvent,
    } as unknown as AuditLogService);

    await expect(
      guard.canActivate(
        createHttpContext({
          headers: {},
          authSession: { userId: 'student-1', role: 'STUDENT', status: 'ACTIVE' },
        }),
      ),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(
        createHttpContext({
          headers: {},
          authSession: { userId: 'psych-1', role: 'PSYCHOLOGIST', status: 'ACTIVE' },
        }),
      ),
    ).resolves.toBe(true);
    expect(recordEvent).not.toHaveBeenCalled();
  });
});
