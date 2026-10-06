import { SetMetadata } from "@nestjs/common";

export const IDEMPOTENT_METADATA_KEY = "campusmente:idempotent_operation";

export interface IdempotentOptions {
  /**
   * Nombre de la operación sensible (ej. CREATE_ASSESSMENT, CREATE_QR_PASS, CONSULT_QR_PASS)
   */
  operation: string;

  /**
   * Indica si la cabecera Idempotency-Key es obligatoria en esta ruta.
   * Por defecto true.
   */
  required?: boolean;
}

/**
 * Decorador para marcar endpoints sensibles que requieren control de idempotencia transaccional (DOC-10 6.2 / DOC-22)
 */
export function Idempotent(options: IdempotentOptions) {
  return SetMetadata(IDEMPOTENT_METADATA_KEY, {
    operation: options.operation,
    required: options.required !== false,
  });
}
