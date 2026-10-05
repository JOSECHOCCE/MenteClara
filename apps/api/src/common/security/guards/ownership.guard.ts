import {
  Injectable,
  Inject,
  CanActivate,
  ExecutionContext,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import {
  CHECK_OWNERSHIP_KEY,
  type OwnershipOptions,
} from "../decorators/check-ownership.decorator.js";

/**
 * Guardia de verificación de propiedad central (RNF-SEC-04 / Anti-IDOR).
 * Valida que los estudiantes solo accedan a sus propios recursos privados.
 * Si detecta un intento de IDOR, devuelve 404 (hideExistence=true) para no revelar
 * la existencia de recursos pertenecientes a otros estudiantes.
 */
@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<OwnershipOptions>(
      CHECK_OWNERSHIP_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser | undefined;

    if (!user) {
      return true;
    }

    // Extraer el identificador del dueño del recurso
    const paramKey = options.paramKey || "studentId";
    const resourceOwnerId =
      request.params?.[paramKey] ||
      request.params?.id ||
      request.body?.[options.bodyKey || paramKey] ||
      request.query?.[paramKey];

    if (!resourceOwnerId) {
      return true;
    }

    // Regla estricta Anti-IDOR para estudiantes:
    if (user.roles.includes(UserRole.STUDENT)) {
      if (resourceOwnerId !== user.id) {
        if (options.hideExistence ?? true) {
          throw new NotFoundException("Recurso no encontrado.");
        } else {
          throw new ForbiddenException(
            "Acceso denegado: Violación de propiedad sobre recurso privado (IDOR).",
          );
        }
      }
    }

    return true;
  }
}
