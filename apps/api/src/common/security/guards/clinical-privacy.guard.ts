import {
  Injectable,
  Inject,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import { CLINICAL_RESOURCE_KEY } from "../decorators/clinical-resource.decorator.js";
import {
  CHECK_OWNERSHIP_KEY,
  type OwnershipOptions,
} from "../decorators/check-ownership.decorator.js";

/**
 * Guardia de privacidad clínica (RNF-SEC-03/CA-02, ADR-005, DOC-22).
 * Prohíbe terminantemente que usuarios con rol ADMIN no clínico accedan a respuestas
 * individuales de cuestionarios (PHQ-9/GAD-7), fichas de preparación o notas íntimas de estudiantes.
 */
@Injectable()
export class ClinicalPrivacyGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isClinical = this.reflector.getAllAndOverride<boolean>(
      CLINICAL_RESOURCE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!isClinical) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser | undefined;

    if (!user) {
      return true; // RolesGuard ya habrá denegado si no es pública
    }

    // Regla de salvaguarda clínica RNF-SEC-03/CA-02:
    if (user.roles.includes(UserRole.ADMIN)) {
      // Verificar si el administrador es simultáneamente estudiante accediendo a su propio registro
      const ownershipOptions =
        this.reflector.getAllAndOverride<OwnershipOptions>(
          CHECK_OWNERSHIP_KEY,
          [context.getHandler(), context.getClass()],
        );

      const paramKey = ownershipOptions?.paramKey || "studentId";
      const resourceOwnerId =
        request.params?.[paramKey] ||
        request.params?.id ||
        request.body?.[ownershipOptions?.bodyKey || paramKey] ||
        request.query?.[paramKey];

      const isAccessingOwnStudentData =
        user.roles.includes(UserRole.STUDENT) &&
        Boolean(resourceOwnerId) &&
        resourceOwnerId === user.id;

      if (!isAccessingOwnStudentData) {
        throw new ForbiddenException(
          "Privacidad clínica protegida: Los administradores no clínicos tienen prohibido el acceso a evaluaciones, fichas o respuestas individuales de salud.",
        );
      }
    }

    return true;
  }
}
