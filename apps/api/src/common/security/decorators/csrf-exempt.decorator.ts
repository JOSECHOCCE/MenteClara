import { SetMetadata } from "@nestjs/common";

export const CSRF_EXEMPT_KEY = "isCsrfExempt";

/**
 * Exime un endpoint de la verificación obligatoria de CSRF en mutaciones HTTP.
 * Utilizado para la obtención inicial del token CSRF o webhooks externos autorizados.
 */
export const CsrfExempt = () => SetMetadata(CSRF_EXEMPT_KEY, true);
