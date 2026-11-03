import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "./index";

/**
 * Dominio Profesional / Consulta y Vinculación de Pases QR (Bloque F6 / RF-PSY-01..07, DOC-22 §117)
 */

export interface ProfessionalProfileDto {
  id: string;
  email: string;
  fullName: string;
  roles: UserRole[];
  status: AccountStatus;
  authorizedAt: Date | string;
}

export interface ProfessionalAccessCheckDto {
  authorized: boolean;
  role: UserRole;
  status: AccountStatus;
}

/**
 * Valida que el usuario posea rol de psicólogo activo y autorizado en el servidor (RF-PSY-01, RF-PSY-07 / S1).
 * Rechaza estudiantes, administradores sin rol psicólogo y cuentas inactivas/suspendidas.
 */
export function assertProfessionalAuthorized(
  user: AuthenticatedUser | undefined | null,
): void {
  if (!user || !user.id) {
    throw new Error(
      "AUTHENTICATION_REQUIRED: Se requiere autenticación para acceder al panel profesional.",
    );
  }

  assertProfessionalNotSuspended(user.status);

  if (user.status !== AccountStatus.ACTIVE) {
    throw new Error(
      `ACCOUNT_INACTIVE: La cuenta profesional no está activa (estado actual: ${user.status}).`,
    );
  }

  const userRoles = Array.isArray(user.roles) ? user.roles : [user.role];
  const hasPsychologistRole = userRoles.includes(UserRole.PSYCHOLOGIST);

  if (!hasPsychologistRole) {
    throw new Error(
      "UNAUTHORIZED_ROLE: Se requiere rol de Psicólogo autorizado para acceder al panel profesional.",
    );
  }
}

/**
 * Valida que el psicólogo no se encuentre suspendido (RF-PSY-01/CA-02).
 */
export function assertProfessionalNotSuspended(
  status: AccountStatus | string | undefined,
): void {
  if (status === AccountStatus.SUSPENDED) {
    throw new Error(
      "ACCOUNT_SUSPENDED: Cuenta profesional suspendida: No tiene autorización para operar en el sistema.",
    );
  }
}
