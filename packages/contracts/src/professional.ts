import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "./index";
import {
  QrPassStatus,
  QrShareableField,
  type QrPassProjection,
  assertPassUsable,
  assertPassHasNoSecretMaterial,
  assertProjectionDoesNotContainRawScoresOrAnswers,
} from "./qr-pass";

/**
 * Dominio Profesional / Consulta y Vinculación de Pases QR (Bloque F6 / RF-PSY-01..07, DOC-22 §117)
 */

/**
 * Aviso canónico legal exigido en toda consulta profesional de pase QR (RF-PSY-04/CA-02, CA-03, Ley N° 30947).
 */
export const PROFESSIONAL_QR_CONSULT_WARNING_NOTICE =
  "Información orientativa confidencial proporcionada voluntariamente por el estudiante. No constituye diagnóstico clínico ni reemplaza la evaluación profesional (Ley N° 30947).";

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

export interface ConsultQrPassDto {
  token: string;
}

export interface ProfessionalQrPassConsultResponseDto {
  passId: string;
  status: QrPassStatus;
  consultedAt: Date | string;
  attendedAt: Date | string | null;
  projection: QrPassProjection;
  sharedFields: QrShareableField[];
  warningNotice: string;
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

/**
 * Valida si un pase QR puede ser consultado y vinculado por el psicólogo (CM-PSY-003 / S2 / RNF-REL-07).
 * - Verifica usabilidad temporal y vigencia (410 QR_PASS_REVOKED o QR_PASS_EXPIRED).
 * - Verifica regla de exclusividad de vinculación (binding):
 *   - Si el pase ya fue vinculado a otro profesional diferente, deniega con BOUND_TO_ANOTHER_PROFESSIONAL.
 *   - Si fue vinculado al mismo profesional, permite reapertura legítima.
 *   - Si no ha sido vinculado, permite primer acceso y posterior vinculación atómica.
 */
export function assertCanConsultQrPass(
  pass: {
    status: QrPassStatus | string;
    expiresAt: Date | string;
    boundProfessionalId?: string | null;
    revokedAt?: Date | string | null;
  },
  professionalId: string,
  now: Date | string = new Date(),
): void {
  // 1. Validar ciclo de vida y expiración estricta
  assertPassUsable(pass, now);

  // 2. Validar vinculación profesional (RNF-REL-07, DOC-22 §117)
  if (pass.boundProfessionalId && pass.boundProfessionalId !== professionalId) {
    throw new Error(
      "BOUND_TO_ANOTHER_PROFESSIONAL: Este pase ya ha sido vinculado a otro profesional de la salud (RNF-REL-07).",
    );
  }
}

/**
 * Garantiza que la respuesta de consulta profesional no exponga material criptográfico secreto
 * ni puntuaciones o respuestas clínicas crudas (RF-PSY-04, RNF-SEC-01, RNF-SEC-03).
 */
export function assertConsultResponseHasNoSecrets(
  response: Record<string, unknown>,
): void {
  assertPassHasNoSecretMaterial(response);

  if (response.projection && typeof response.projection === "object") {
    assertProjectionDoesNotContainRawScoresOrAnswers(
      response.projection as Record<string, unknown>,
    );
  }
}
