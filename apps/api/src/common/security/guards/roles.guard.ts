import {
  Injectable,
  Inject,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator.js";
import { ROLES_KEY } from "../decorators/roles.decorator.js";

/**
 * Guardia central de autorización RBAC y control de estado de cuenta (CM-SEC-001 / RNF-SEC-03).
 * Implementa política de denegación por defecto salvo en rutas explícitamente marcadas como @Public().
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // 1. Rutas públicas exentas de autenticación
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser | undefined;

    // 2. Denegación por defecto: toda ruta protegida exige identidad autenticada
    if (!user) {
      throw new UnauthorizedException(
        "Se requiere autenticación para acceder a este recurso.",
      );
    }

    // 3. Control estricto de estado de cuenta
    if (user.status === AccountStatus.SUSPENDED) {
      throw new ForbiddenException(
        "Cuenta suspendida: No tiene autorización para operar en el sistema.",
      );
    }
    if (user.status === AccountStatus.DEACTIVATED) {
      throw new ForbiddenException("Cuenta desactivada: Acceso restringido.");
    }
    if (user.status === AccountStatus.PENDING_VERIFICATION) {
      throw new ForbiddenException(
        "Cuenta pendiente de verificación: Debe confirmar su correo antes de continuar.",
      );
    }

    // 4. Verificación de roles requeridos (RBAC)
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const hasRole = user.roles.some((role) => requiredRoles.includes(role));
    if (!hasRole) {
      throw new ForbiddenException(
        `Acceso denegado: Se requiere uno de los roles autorizados [${requiredRoles.join(", ")}].`,
      );
    }

    return true;
  }
}
