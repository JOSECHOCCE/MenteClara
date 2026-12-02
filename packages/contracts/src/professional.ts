import { UserRole, AccountStatus, type AuthenticatedUser } from "./index";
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

/**
 * Categorías cerradas de auditoría para consulta de pases QR (CM-PSY-004 / S3 / RNF-AUD-03)
 */
export type QrPassConsultAuditCategory =
  | "SUCCESS"
  | "NOT_FOUND"
  | "REVOKED"
  | "EXPIRED"
  | "ALREADY_BOUND"
  | "CONFLICT";

/**
 * Registro de auditoría minimizado visible únicamente para administradores autorizados (RF-PSY-05/CA-02, RNF-AUD-03)
 */
export interface MinimizedQrPassAuditDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorId: string | null;
  actorRole: string | null;
  outcome: string;
  category: QrPassConsultAuditCategory | string;
  createdAt: Date | string;
}

/**
 * Valida que el usuario tenga rol de Administrador activo para acceder a auditoría de pases QR (RF-PSY-05/CA-02)
 */
export function assertAdminAuthorizedForAudit(
  user: AuthenticatedUser | undefined | null,
): void {
  if (!user || !user.id) {
    throw new Error(
      "AUTHENTICATION_REQUIRED: Se requiere autenticación para acceder a los registros de auditoría.",
    );
  }

  if (user.status !== AccountStatus.ACTIVE) {
    throw new Error(
      `ACCOUNT_INACTIVE: La cuenta administradora no está activa (estado actual: ${user.status}).`,
    );
  }

  const userRoles = Array.isArray(user.roles) ? user.roles : [user.role];
  const hasAdminRole = userRoles.includes(UserRole.ADMIN);

  if (!hasAdminRole) {
    throw new Error(
      "UNAUTHORIZED_ROLE: Se requiere rol de Administrador para consultar registros de auditoría (RF-PSY-05/CA-02).",
    );
  }
}

/**
 * Garantiza que un registro de auditoría minimizado no contenga tokens crudos, hashes ni datos personales o clínicos (RNF-AUD-03, S3)
 */
export function assertAuditLogHasNoSensitiveData(
  logRecord: Record<string, unknown>,
): void {
  const sensitiveKeys = [
    "token",
    "tokenhash",
    "token_hash",
    "ciphertext",
    "keyid",
    "key_id",
    "nonce",
    "tag",
    "answers",
    "respuestas",
    "phq9",
    "gad7",
    "rawscore",
    "projection",
    "concerns",
    "questions",
    "clinicalnotes",
  ];

  const checkObject = (obj: unknown, path: string = "") => {
    if (!obj || typeof obj !== "object") return;

    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const lowerKey = key.toLowerCase();
      if (sensitiveKeys.some((s) => lowerKey.includes(s))) {
        throw new Error(
          `AUDIT_SENSITIVE_DATA_LEAK: El registro de auditoría contiene la clave prohibida '${key}' en '${path}'.`,
        );
      }
      if (typeof value === "string") {
        if (value.startsWith("ey") && value.split(".").length === 3) {
          throw new Error(
            `AUDIT_SENSITIVE_DATA_LEAK: El registro de auditoría contiene un posible token JWT en '${key}'.`,
          );
        }
      } else if (value && typeof value === "object") {
        checkObject(value, path ? `${path}.${key}` : key);
      }
    }
  };

  checkObject(logRecord);
}

/**
 * Respuesta canónica del marcado de atención operativa de un pase QR (CM-PSY-005 / S4 / RF-PSY-06)
 */
export interface MarkPassAttendedResponseDto {
  passId: string;
  status: QrPassStatus;
  consultedAt: Date | string;
  attendedAt: Date | string;
  warningNotice: string;
}

/**
 * Valida si un pase QR puede ser marcado como atendido por el profesional (CM-PSY-005 / S4 / RF-PSY-06 / DOC-22 §117).
 * - Exclusividad: Solo el profesional que consultó y vinculó el pase puede marcar la atención (403).
 * - Precondición: El pase debe haber sido consultado previamente (status === CONSULTED) (400).
 * - No terminal: Marcar atención fija attendedAt pero conserva status CONSULTED y permite reaperturas (S4).
 * - Validez temporal: Rechaza pases revocados o caducados (410).
 */
export function assertCanMarkPassAttended(
  pass: {
    id: string;
    status: QrPassStatus | string;
    expiresAt: Date | string;
    boundProfessionalId?: string | null;
    revokedAt?: Date | string | null;
    consultedAt?: Date | string | null;
  },
  professionalId: string,
  now: Date | string = new Date(),
): void {
  if (!pass || !pass.id) {
    throw new Error(
      "PASS_NOT_FOUND: El pase QR no existe o no fue especificado.",
    );
  }

  // 1. Validar ciclo de vida y revocación (410 Gone)
  if (pass.status === QrPassStatus.REVOKED || pass.revokedAt) {
    throw new Error(
      "QR_PASS_REVOKED: No se puede marcar atención en un pase QR que ha sido revocado (410 Gone).",
    );
  }

  // 2. Validar vigencia temporal estricta (410 Gone)
  const expiryDate = new Date(pass.expiresAt);
  const nowDate = new Date(now);
  if (nowDate.getTime() >= expiryDate.getTime()) {
    throw new Error(
      "QR_PASS_EXPIRED: No se puede marcar atención en un pase QR expirado (410 Gone).",
    );
  }

  // 3. Validar vinculación exclusiva (S4: otro profesional no marca)
  if (
    !pass.boundProfessionalId ||
    pass.boundProfessionalId !== professionalId
  ) {
    throw new Error(
      "NOT_BOUND_PROFESSIONAL: Solo el profesional vinculado puede registrar la atención del pase QR (S4, RF-PSY-06).",
    );
  }

  // 4. Validar que el pase esté en estado CONSULTED (no puede estar en ACTIVE sin consultar)
  if (pass.status !== QrPassStatus.CONSULTED) {
    throw new Error(
      `PASS_NOT_CONSULTED: El pase debe estar en estado CONSULTED para marcar atención (estado actual: ${pass.status}).`,
    );
  }
}

/**
 * Garantiza que la solicitud de marcado de atención no reciba ni persista notas clínicas ni diagnósticos (RF-PSY-06/CA-02, S4).
 */
export function assertNoClinicalNotesOrDiagnosis(
  payload: Record<string, unknown>,
): void {
  if (!payload || typeof payload !== "object") return;

  const forbiddenKeys = [
    "notes",
    "notas",
    "clinicalnotes",
    "clinical_notes",
    "diagnosis",
    "diagnostico",
    "eval",
    "evaluation",
    "observation",
    "observaciones",
    "treatment",
    "tratamiento",
  ];

  for (const key of Object.keys(payload)) {
    const lower = key.toLowerCase();
    if (forbiddenKeys.some((f) => lower.includes(f))) {
      throw new Error(
        `CLINICAL_DATA_FORBIDDEN: No se permite solicitar ni almacenar notas clínicas ni diagnósticos en el marcado de atención (RF-PSY-06/CA-02, S4). Clave prohibida: '${key}'.`,
      );
    }
  }
}
