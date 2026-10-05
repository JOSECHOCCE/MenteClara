import { SetMetadata } from "@nestjs/common";
import { UserRole } from "@campusmente/contracts";

export const ROLES_KEY = "roles";

/**
 * Decorador para restringir el acceso a uno o más roles de usuario autorizados (CM-SEC-001).
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
