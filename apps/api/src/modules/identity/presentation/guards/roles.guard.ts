import type { Role } from '@campusmente/contracts';
import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainHttpException } from '../../../../core/http/domain-http.exception';
import { ROLES_METADATA_KEY, type RequestWithAuthSession } from '../auth.decorators';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_METADATA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<RequestWithAuthSession>();
    if (!req.authSession) {
      throw new DomainHttpException(401, 'UNAUTHENTICATED', 'Sesión requerida.');
    }

    if (!requiredRoles.includes(req.authSession.role)) {
      throw new DomainHttpException(
        403,
        'INSUFFICIENT_ROLE',
        'No cuentas con permisos suficientes para esta operación.',
      );
    }

    return true;
  }
}
