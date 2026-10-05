import { SetMetadata } from "@nestjs/common";

export const CLINICAL_RESOURCE_KEY = "isClinicalResource";

/**
 * Decorador que marca un endpoint o controlador como manejador de datos clínicos individuales
 * (evaluaciones PHQ-9/GAD-7, fichas de preparación, respuestas).
 * RNF-SEC-03/CA-02: Activa la guardia de prohibición absoluta para el rol ADMIN no clínico.
 */
export const ClinicalResource = () => SetMetadata(CLINICAL_RESOURCE_KEY, true);
