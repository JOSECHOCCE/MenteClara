import {
  Injectable,
  Inject,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  ConsentCode,
  ApiErrorCode,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator.js";
import { REQUIRE_CONSENT_KEY } from "../decorators/require-consent.decorator.js";
import { ConsentService } from "../../../identity/consent.service.js";

/**
 * Guard de control de consentimiento informado vigente (CM-IDN-010 / RF-AUTH-06, RF-LLM-01, RNF-PRI-10, HU-AUTH-04).
 * Intercepta solicitudes a endpoints que requieren consentimientos específicos y verifica su vigencia.
 * Devuelve HTTP 422 CONSENT_REQUIRED si el usuario carece del consentimiento correspondiente.
 */
@Injectable()
export class ConsentGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ConsentService) private readonly consentService: ConsentService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1. Exención de rutas públicas
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    // 2. Obtener códigos de consentimiento requeridos por decorador
    const requiredCodes = this.reflector.getAllAndOverride<ConsentCode[]>(
      REQUIRE_CONSENT_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Si la ruta no exige ningún consentimiento informado, se concede el paso
    if (!requiredCodes || requiredCodes.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser | undefined;

    // 3. Denegación si no hay usuario autenticado
    if (!user) {
      throw new UnauthorizedException(
        "Se requiere autenticación para acceder a este recurso.",
      );
    }

    // 4. Consultar resumen de consentimientos vigentes del usuario
    const summary = await this.consentService.getUserConsentSummary(user.id);

    // 5. Verificar que cada consentimiento requerido esté aceptado
    const missingCodes: ConsentCode[] = [];
    for (const code of requiredCodes) {
      const consentItem = summary.consents.find((c) => c.code === code);
      if (!consentItem || !consentItem.accepted) {
        missingCodes.push(code);
      }
    }

    // 6. Si faltan consentimientos, responder HTTP 422 CONSENT_REQUIRED con metadatos
    if (missingCodes.length > 0) {
      throw new HttpException(
        {
          error: {
            code: ApiErrorCode.CONSENT_REQUIRED,
            message: `Se requiere aceptar el consentimiento informado correspondiente antes de acceder a esta función: [${missingCodes.join(", ")}].`,
          },
          data: {
            requiredConsents: missingCodes,
          },
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    return true;
  }
}
