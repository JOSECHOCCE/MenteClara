import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Optional,
  Inject,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  ApiErrorCode,
  CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
  CANONICAL_EMERGENCY_CONTACTS,
  UserRole,
} from "@campusmente/contracts";
import { IS_MAINTENANCE_EXEMPT_KEY } from "../decorators/maintenance-exempt.decorator.js";

@Injectable()
export class MaintenanceGuard implements CanActivate {
  private static dynamicMaintenanceActive: boolean | null = null;

  constructor(
    @Optional()
    @Inject(Reflector)
    private readonly reflector?: Reflector,
  ) {}

  /**
   * Permite alternar programáticamente el modo mantenimiento (ej. en pruebas o via AdminSettingsService).
   */
  static setMaintenanceMode(active: boolean | null) {
    MaintenanceGuard.dynamicMaintenanceActive = active;
  }

  /**
   * Comprueba si el modo mantenimiento se encuentra actualmente activo.
   */
  static isMaintenanceActive(): boolean {
    if (MaintenanceGuard.dynamicMaintenanceActive !== null) {
      return MaintenanceGuard.dynamicMaintenanceActive;
    }
    return process.env.MAINTENANCE_MODE === "true";
  }

  canActivate(context: ExecutionContext): boolean {
    if (!MaintenanceGuard.isMaintenanceActive()) {
      return true;
    }

    // 1. Verificar si la ruta o controlador tiene el decorador @MaintenanceExempt
    if (this.reflector) {
      const isExempt = this.reflector.getAllAndOverride<boolean>(
        IS_MAINTENANCE_EXEMPT_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (isExempt) {
        return true;
      }
    }

    const request = context.switchToHttp().getRequest();
    const path: string = request.path || request.url || "";

    // 2. Rutas vitales de salud del sistema siempre exentas (k8s / liveness / readiness)
    if (
      path.startsWith("/health") ||
      path === "/health/live" ||
      path === "/health/ready"
    ) {
      return true;
    }

    // 3. Permitir a administradores acceder a /admin/settings para restaurar la operación
    const user = request.user;
    if (
      user &&
      user.role === UserRole.ADMIN &&
      path.includes("/admin/settings")
    ) {
      return true;
    }

    // 4. Bloqueo controlado: 503 con código MAINTENANCE_MODE, aviso clínico obligatorio y contactos oficiales
    throw new HttpException(
      {
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        code: ApiErrorCode.MAINTENANCE_MODE,
        message:
          "El sistema CampusMente se encuentra temporalmente en mantenimiento técnico programado.",
        clinicalNotice: CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
        emergencyContacts: CANONICAL_EMERGENCY_CONTACTS,
      },
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }
}

