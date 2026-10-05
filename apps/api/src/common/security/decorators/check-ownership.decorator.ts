import { SetMetadata } from "@nestjs/common";

export const CHECK_OWNERSHIP_KEY = "checkOwnership";

export interface OwnershipOptions {
  /** Nombre del parámetro de ruta que contiene el ID del dueño del recurso (default: 'studentId' o 'ownerId') */
  paramKey?: string;
  /** Nombre del campo en el cuerpo de la petición */
  bodyKey?: string;
  /** Si es true, retorna 404 Not Found en lugar de 403 Forbidden para evitar enumeración (Anti-IDOR) */
  hideExistence?: boolean;
}

/**
 * Decorador para aplicar verificación estricta de propiedad (Ownership) en endpoints privados (RNF-SEC-04).
 */
export const CheckOwnership = (
  options: OwnershipOptions = { paramKey: "studentId", hideExistence: true },
) => SetMetadata(CHECK_OWNERSHIP_KEY, options);
