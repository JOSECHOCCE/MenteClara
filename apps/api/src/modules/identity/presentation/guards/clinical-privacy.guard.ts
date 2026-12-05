import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditLogService } from '../../../../core/audit/audit-log.service';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import { CLINICAL_RESOURCE_METADATA_KEY, type RequestWithAuthSession } from '../auth.decorators';
import { resolveClientIp } from '../http-context.helper';

/**
 * Guardián transversal de aislamiento clínico (`RN-05`, `RNF-PRI-01`, `ADR-007`).
 * Debe evaluarse antes de `RolesGuard` para garantizar `403 CLINICAL_PRIVACY_VIOLATION` y traza `DENIED` en `audit_logs`
 * ante cualquier intento de un usuario `ADMIN` sobre recursos clínicos individuales.
 */
@Injectable()
export class ClinicalPrivacyGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuditLogService) private readonly auditLogService: AuditLogService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithAuthSession>();
    const session = req.authSession;

    if (!session || session.status !== 'ACTIVE') {
      throw new DomainHttpException(
        401,
        'UNAUTHENTICATED',
        'Debes iniciar sesión para acceder a este recurso.',
      );
    }

    if (session.role === 'ADMIN') {
      const resourceType =
        this.reflector.getAllAndOverride<string>(CLINICAL_RESOURCE_METADATA_KEY, [
          context.getHandler(),
          context.getClass(),
        ]) ?? 'CLINICAL_RESOURCE';

      const rawId = req.params?.['id'];
      const resourceId = typeof rawId === 'string' && rawId.trim().length > 0 ? rawId : null;
      const clientIp = resolveClientIp(req);

      await this.auditLogService.recordEvent({
        actorUserId: session.userId,
        actorRole: 'ADMIN',
        action: 'CLINICAL_ACCESS_BLOCKED',
        resourceType,
        resourceId,
        outcome: 'DENIED',
        ipAddress: clientIp,
        metadata: {
          method: req.method,
          path: req.originalUrl || req.url,
          guard: 'ClinicalPrivacyGuard',
        },
      });

      throw new DomainHttpException(
        403,
        'CLINICAL_PRIVACY_VIOLATION',
        'El rol ADMIN tiene prohibido acceder a recursos clínicos individuales (RN-05).',
      );
    }

    return true;
  }
}
