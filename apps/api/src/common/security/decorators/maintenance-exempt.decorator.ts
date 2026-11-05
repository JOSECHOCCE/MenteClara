import { SetMetadata } from "@nestjs/common";

export const IS_MAINTENANCE_EXEMPT_KEY = "isMaintenanceExempt";

/**
 * Decorador para marcar controladores o rutas exentas del bloqueo por modo mantenimiento
 * (ej. /health/live, /health/ready o reversión de mantenimiento por administradores).
 */
export const MaintenanceExempt = () =>
  SetMetadata(IS_MAINTENANCE_EXEMPT_KEY, true);

