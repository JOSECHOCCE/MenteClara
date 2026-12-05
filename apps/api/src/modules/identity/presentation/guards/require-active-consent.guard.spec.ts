import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import { ConsentsService } from '../../application/consents.service';
import { RequireActiveConsentGuard } from './require-active-consent.guard';

function createHttpContext(req: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('MC-IDN-002 RequireActiveConsentGuard', () => {
  it('throws 401 UNAUTHENTICATED when authSession is absent', async () => {
    const consentsService = {
      hasActiveConsent: vi.fn(),
    } as unknown as ConsentsService;
    const guard = new RequireActiveConsentGuard(consentsService);

    await expect(guard.canActivate(createHttpContext({}))).rejects.toMatchObject({
      errorCode: 'UNAUTHENTICATED',
    } satisfies Partial<DomainHttpException>);
  });

  it('throws 403 INSUFFICIENT_ROLE when actor role is not STUDENT', async () => {
    const consentsService = {
      hasActiveConsent: vi.fn(),
    } as unknown as ConsentsService;
    const guard = new RequireActiveConsentGuard(consentsService);

    await expect(
      guard.canActivate(
        createHttpContext({
          authSession: { userId: 'user-1', role: 'ADMIN', status: 'ACTIVE' },
        }),
      ),
    ).rejects.toMatchObject({
      errorCode: 'INSUFFICIENT_ROLE',
    } satisfies Partial<DomainHttpException>);
  });

  it('throws 422 CONSENT_REQUIRED when STUDENT has no active versioned consent', async () => {
    const hasActiveConsent = vi.fn().mockResolvedValue(false);
    const guard = new RequireActiveConsentGuard({
      hasActiveConsent,
    } as unknown as ConsentsService);

    await expect(
      guard.canActivate(
        createHttpContext({
          authSession: { userId: 'student-1', role: 'STUDENT', status: 'ACTIVE' },
        }),
      ),
    ).rejects.toMatchObject({
      errorCode: 'CONSENT_REQUIRED',
    } satisfies Partial<DomainHttpException>);
    expect(hasActiveConsent).toHaveBeenCalledWith('student-1');
  });

  it('allows access when STUDENT holds active consent', async () => {
    const hasActiveConsent = vi.fn().mockResolvedValue(true);
    const guard = new RequireActiveConsentGuard({
      hasActiveConsent,
    } as unknown as ConsentsService);

    await expect(
      guard.canActivate(
        createHttpContext({
          authSession: { userId: 'student-1', role: 'STUDENT', status: 'ACTIVE' },
        }),
      ),
    ).resolves.toBe(true);
  });
});
