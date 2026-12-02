import {
  CANONICAL_EMERGENCY_CONTACTS,
  type EmergencyContact,
} from "./crisis.js";

/**
 * Aviso clínico explícito obligatorio para el modo mantenimiento (RNF-DISP-07, RNF-RES-05, RNF-RES-06, S8).
 * Garantiza que el usuario jamás confunda una ventana de mantenimiento técnico con un cierre de caso,
 * alta clínica o cancelación de su atención profesional.
 */
export const CANONICAL_MAINTENANCE_CLINICAL_NOTICE =
  "El sistema se encuentra en mantenimiento técnico de infraestructura programado. Tu proceso de atención, derivación o apoyo psicológico NO ha sido cerrado, cancelado ni dado de alta por esta interrupción técnica.";

/**
 * Payload canónico de estado durante mantenimiento programado (RNF-DISP-07 / Spec S8).
 */
export interface MaintenanceStatusPayload {
  maintenance: boolean;
  message: string;
  clinicalNotice: string;
  emergencyContacts: readonly EmergencyContact[];
  estimatedRestoration?: string;
}

/**
 * Genera el payload canónico para el modo de mantenimiento controlado,
 * preservando incondicionalmente los canales oficiales de emergencia.
 */
export function createMaintenanceStatusPayload(
  options: {
    maintenance?: boolean;
    message?: string;
    estimatedRestoration?: string;
  } = {},
): MaintenanceStatusPayload {
  return {
    maintenance: options.maintenance ?? true,
    message:
      options.message ??
      "El sistema CampusMente se encuentra temporalmente en mantenimiento técnico programado.",
    clinicalNotice: CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
    emergencyContacts: CANONICAL_EMERGENCY_CONTACTS,
    estimatedRestoration: options.estimatedRestoration,
  };
}
