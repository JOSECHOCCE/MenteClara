import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import { ConsentsService } from '../../application/consents.service';
import type { RequestWithAuthSession } from '../auth.decorators';

/** Guardia de consentimiento informado vigente (`422 CONSENT_REQUIRED`, `RF-IDN-04 CA-01`). */
@Injectable()
export class RequireActiveConsentGuard implements CanActivate {
  constructor(@Inject(ConsentsService) private readonly consentsService: ConsentsService) {}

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

    if (session.role !== 'STUDENT') {
      throw new DomainHttpException(
        403,
        'INSUFFICIENT_ROLE',
        'El consentimiento informado solo habilita flujos clínicos de estudiantes.',
      );
    }

    const hasActiveConsent = await this.consentsService.hasActiveConsent(session.userId);
    if (!hasActiveConsent) {
      throw new DomainHttpException(
        422,
        'CONSENT_REQUIRED',
        'Debes aceptar el consentimiento informado vigente antes de iniciar un tamizaje.',
      );
    }

    return true;
  }
}
