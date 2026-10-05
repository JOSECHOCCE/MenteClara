import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "isPublic";

/**
 * Decorador para marcar endpoints públicos exentos de autenticación por defecto (CM-SEC-001).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
