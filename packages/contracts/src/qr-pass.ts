import crypto from "crypto";
import { canonicalizeJson } from "./index";

// ==============================================================================
// Dominio QR Pass & Previsualización Voluntaria (Bloque F5 / DOC-22 §110-125)
// ==============================================================================

/**
 * Tiempo de expiración estricto para previsualizaciones voluntarias (DOC-22 §110, §137).
 * Pasados 10 minutos, la previsualización se considera caducada y no puede generar pase.
 */
export const QR_PREVIEW_EXPIRY_MINUTES = 10;

/**
 * Vigencia provisional por defecto para pases QR emitidos (DEC-P01, DOC-22 §123).
 * Siete días calendario desde su emisión.
 */
export const QR_PASS_DEFAULT_VALIDITY_DAYS = 7;

/**
 * Vigencia del pase QR expresada en minutos (10080 minutos = 7 días).
 */
export const QR_PASS_VALIDITY_MINUTES = QR_PASS_DEFAULT_VALIDITY_DAYS * 24 * 60;

/**
 * Estados del pase QR en su ciclo de vida (DOC-22 §117).
 * Nota: La previsualización NO es un estado del pase; es una entidad separada.
 */
export enum QrPassStatus {
  ACTIVE = "ACTIVE",
  CONSULTED = "CONSULTED",
  REVOKED = "REVOKED",
  EXPIRED = "EXPIRED",
}

/**
 * Lista cerrada de campos autorizados que el estudiante puede seleccionar voluntariamente (DOC-22 §121).
 */
export enum QrShareableField {
  ORIENTATION_LEVEL = "ORIENTATION_LEVEL",
  SELECTED_TOPICS = "SELECTED_TOPICS",
  CONCERNS = "CONCERNS",
  QUESTIONS = "QUESTIONS",
  GOALS = "GOALS",
}

/**
 * Campos expresamente prohibidos en una previsualización (S2: preview no tiene token).
 */
export const PREVIEW_FORBIDDEN_TOKEN_FIELDS = [
  "token",
  "tokenHash",
  "token_hash",
  "ciphertext",
  "nonce",
  "keyId",
  "key_id",
  "tag",
  "secret",
  "privateKey",
] as const;

export const PASS_FORBIDDEN_SECRET_FIELDS = PREVIEW_FORBIDDEN_TOKEN_FIELDS;

/**
 * Cabeceras HTTP estándar de no almacenamiento para endpoints de alta confidencialidad (RNF-SEC-07, DOC-22 §3, §4.1).
 */
export const NO_STORE_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  Expires: "0",
} as const;

/**
 * Campos clínicos crudos estrictamente prohibidos en proyecciones compartibles (RNF-SEC-03, RF-QR-04/CA-01).
 */
export const PROHIBITED_RAW_CLINICAL_PROJECTION_FIELDS = [
  "phq9_total",
  "gad7_total",
  "rawAnswers",
  "answers",
  "symptoms",
  "diagnoses",
  "diagnosis",
  "items",
  "score",
  "scores",
  "rawScore",
] as const;

// ------------------------------------------------------------------------------
// Interfaces y Esquemas
// ------------------------------------------------------------------------------

/**
 * Proyección congelada inmutable de lo que el profesional podrá visualizar (RF-QR-03/CA-01).
 * Nunca reconstruida en caliente desde la ficha actual (S2).
 */
export interface QrPassProjection {
  orientationLevel?: string;
  selectedTopics?: string[];
  concerns?: string;
  questions?: string;
  goals?: string;
}

export interface QrPassPreviewDto {
  id: string;
  userId: string;
  selectedFields: QrShareableField[];
  sourceRefs: {
    preparationSheetId?: string;
    assessmentId?: string;
  };
  sourceRevisions: {
    preparationSheetRevision?: number;
    assessmentCompletedAt?: string;
  };
  consentVersion: string;
  projection: QrPassProjection;
  projectionHash: string;
  expiresAt: Date | string;
  consumedAt: Date | string | null;
  createdAt: Date | string;
}

export interface QrPassDto {
  id: string;
  userId: string;
  previewId: string;
  policyVersion: string;
  status: QrPassStatus;
  boundProfessionalId: string | null;
  consultedAt: Date | string | null;
  attendedAt: Date | string | null;
  revokedAt: Date | string | null;
  issuedAt: Date | string;
  expiresAt: Date | string;
  createdAt: Date | string;
}

export interface RevokeQrPassResponseDto {
  id: string;
  status: QrPassStatus;
  revokedAt: Date | string;
  previousStatus: QrPassStatus;
  message: string;
}

export interface QrPassDetailDto extends QrPassDto {
  projection?: QrPassProjection;
  sharedFields: QrShareableField[];
  sharedFieldCount: number;
}

export interface QrPassListItemDto {
  id: string;
  status: QrPassStatus;
  createdAt: Date | string;
  issuedAt: Date | string;
  expiresAt: Date | string;
  consultedAt: Date | string | null;
  attendedAt: Date | string | null;
  revokedAt: Date | string | null;
  sharedFieldCount: number;
  sharedFields: QrShareableField[];
}

export interface QrPassListResponseDto {
  data: QrPassListItemDto[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface BuildProjectionInput {
  selectedFields: QrShareableField[];
  preparationSheet?: {
    concerns?: string | null;
    questions?: string | null;
    goals?: string | null;
    selectedTopicIds?: string[] | null;
  } | null;
  assessmentResult?: {
    orientationLevel?: string | null;
  } | null;
}

export interface QrPreviewPolicyNotice {
  expiryMinutes: number;
  validityDays: number;
  canRevoke: boolean;
  noLlmHistoryShared: boolean;
  rawClinicalScoresExcluded: boolean;
  termsOfUse: string;
}

// ------------------------------------------------------------------------------
// Validadores Puros
// ------------------------------------------------------------------------------

/**
 * Valida que una previsualización esté estrictamente aislada y no contenga tokens ni secretos (S2).
 */
export function assertPreviewHasNoToken(
  preview: Record<string, unknown>,
): void {
  if (!preview || typeof preview !== "object") return;

  const checkObject = (obj: Record<string, unknown>, path = ""): void => {
    for (const key of Object.keys(obj)) {
      if (
        PREVIEW_FORBIDDEN_TOKEN_FIELDS.some(
          (forbidden) => forbidden.toLowerCase() === key.toLowerCase(),
        )
      ) {
        throw new Error(
          `PREVIEW_TOKEN_CONTAMINATION: Field "${path ? `${path}.${key}` : key}" is strictly forbidden in preview objects`,
        );
      }
      const val = obj[key];
      if (
        val &&
        typeof val === "object" &&
        !Array.isArray(val) &&
        !(val instanceof Date)
      ) {
        checkObject(
          val as Record<string, unknown>,
          path ? `${path}.${key}` : key,
        );
      }
    }
  };

  checkObject(preview);
}

/**
 * Valida que una vista de Pase QR (detalle o listado) no exponga material criptográfico secreto (CM-QRP-008 / S8).
 * S8: StudentB no ve lista/detalle; estados calculados; respuesta no expone material secreto.
 */
export function assertPassHasNoSecretMaterial(
  pass: Record<string, unknown>,
): void {
  if (!pass || typeof pass !== "object") return;

  const checkObject = (obj: Record<string, unknown>, path = ""): void => {
    for (const key of Object.keys(obj)) {
      if (
        PASS_FORBIDDEN_SECRET_FIELDS.some(
          (forbidden) => forbidden.toLowerCase() === key.toLowerCase(),
        )
      ) {
        throw new Error(
          `PASS_SECRET_CONTAMINATION: Field "${path ? `${path}.${key}` : key}" is strictly forbidden in pass views`,
        );
      }
      const val = obj[key];
      if (
        val &&
        typeof val === "object" &&
        !Array.isArray(val) &&
        !(val instanceof Date)
      ) {
        checkObject(
          val as Record<string, unknown>,
          path ? `${path}.${key}` : key,
        );
      }
    }
  };

  checkObject(pass);
}

/**
 * Validador de cabeceras de no almacenamiento para endpoints de alta confidencialidad (RNF-SEC-07 / S9).
 * Comprueba de forma insensible a mayúsculas/minúsculas la presencia de directivas estrictas.
 */
export function assertNoStoreHeaders(
  headers: Record<string, string | string[] | number | undefined>,
): void {
  const getHeader = (name: string): string => {
    const target = name.toLowerCase();
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === target) {
        return Array.isArray(v) ? v.join(", ") : String(v ?? "");
      }
    }
    return "";
  };

  const cacheControl = getHeader("Cache-Control");
  if (!cacheControl || !cacheControl.includes("no-store")) {
    throw new Error(
      "CACHE_CONTROL_NO_STORE_REQUIRED: Missing or invalid 'no-store' in Cache-Control header (RNF-SEC-07)",
    );
  }

  const pragma = getHeader("Pragma");
  if (!pragma || !pragma.includes("no-cache")) {
    throw new Error(
      "PRAGMA_NO_CACHE_REQUIRED: Missing or invalid 'no-cache' in Pragma header (RNF-SEC-07)",
    );
  }

  const expires = getHeader("Expires");
  if (expires !== "0") {
    throw new Error(
      "EXPIRES_ZERO_REQUIRED: Missing or invalid 'Expires: 0' header (RNF-SEC-07)",
    );
  }
}

/**
 * Valida que la proyección no contenga puntajes crudos, respuestas a ítems ni diagnósticos clínicos (RNF-SEC-03).
 */
export function assertProjectionDoesNotContainRawScoresOrAnswers(
  projection: Record<string, unknown>,
): void {
  if (!projection || typeof projection !== "object") return;

  for (const key of Object.keys(projection)) {
    if (
      PROHIBITED_RAW_CLINICAL_PROJECTION_FIELDS.some(
        (forbidden) => forbidden.toLowerCase() === key.toLowerCase(),
      )
    ) {
      throw new Error(
        `RAW_CLINICAL_SCORES_FORBIDDEN: Raw clinical score or answer field "${key}" cannot be included in QR projections`,
      );
    }
  }
}

/**
 * Valida la selección voluntaria de campos compartibles (RF-QR-02/CA-01, CA-02).
 */
export function assertShareableFieldsSelection(
  fields: unknown[],
): QrShareableField[] {
  if (!Array.isArray(fields) || fields.length === 0) {
    throw new Error(
      "AT_LEAST_ONE_FIELD_REQUIRED: Must select at least one field to share via QR",
    );
  }

  const validEnums = new Set(Object.values(QrShareableField));
  const uniqueFields = new Set<QrShareableField>();

  for (const item of fields) {
    if (typeof item !== "string" || !validEnums.has(item as QrShareableField)) {
      throw new Error(
        `UNAUTHORIZED_SHAREABLE_FIELD: Field "${item}" is not an authorized shareable field`,
      );
    }
    uniqueFields.add(item as QrShareableField);
  }

  return Array.from(uniqueFields);
}

/**
 * Calcula el hash SHA-256 determinista para una proyección congelada (DOC-22 §110).
 */
export function computeProjectionHash(projection: QrPassProjection): string {
  const canonical = canonicalizeJson(projection ?? {});
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

/**
 * Valida la integridad inmutable de una proyección persistida contra su hash (S2).
 */
export function assertProjectionIntegrity(
  projection: QrPassProjection,
  expectedHash: string,
): void {
  const computed = computeProjectionHash(projection);
  if (computed !== expectedHash) {
    throw new Error(
      "PROJECTION_INTEGRITY_COMPROMISED: Persisted projection hash mismatch. Projections must be frozen snapshots.",
    );
  }
}

/**
 * Valida las transiciones legales en la máquina de estados del Pase QR (DOC-22 §117).
 */
export function assertValidQrPassTransition(
  currentStatus: QrPassStatus,
  nextStatus: QrPassStatus,
): void {
  if (currentStatus === nextStatus) return;

  const validTransitions: Record<QrPassStatus, QrPassStatus[]> = {
    [QrPassStatus.ACTIVE]: [
      QrPassStatus.CONSULTED,
      QrPassStatus.REVOKED,
      QrPassStatus.EXPIRED,
    ],
    [QrPassStatus.CONSULTED]: [QrPassStatus.REVOKED, QrPassStatus.EXPIRED],
    // Estados terminales: REVOKED nunca vuelve ACTIVE ni deriva a EXPIRED para borrar revocación
    [QrPassStatus.REVOKED]: [],
    [QrPassStatus.EXPIRED]: [],
  };

  const allowed = validTransitions[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(
      `INVALID_QR_PASS_TRANSITION: Cannot transition QR pass from ${currentStatus} to ${nextStatus}`,
    );
  }
}

/**
 * Verifica si una previsualización voluntaria ha expirado (DOC-22 §110).
 */
export function isQrPreviewExpired(
  expiresAt: Date | string,
  now: Date | string = new Date(),
): boolean {
  return new Date(now).getTime() >= new Date(expiresAt).getTime();
}

/**
 * Valida que una previsualización no haya caducado ni esté desincronizada respecto a la ficha fuente (CM-QRP-004 / S5).
 * DOC-22 §123: "Cambio de source/revisión/consentimiento o expiración: 409 PREVIEW_STALE".
 */
export function assertPreviewNotStale(
  preview: {
    expiresAt: Date | string;
    sourcePreparationSheetRevision?: number | null;
  },
  currentSheetRevision?: number | null,
  now: Date | string = new Date(),
): void {
  if (isQrPreviewExpired(preview.expiresAt, now)) {
    throw new Error(
      "PREVIEW_EXPIRED: The preview has expired (10 minutes limit). Generate a new preview.",
    );
  }

  if (
    preview.sourcePreparationSheetRevision !== null &&
    preview.sourcePreparationSheetRevision !== undefined &&
    currentSheetRevision !== null &&
    currentSheetRevision !== undefined
  ) {
    if (preview.sourcePreparationSheetRevision !== currentSheetRevision) {
      throw new Error(
        "PREVIEW_STALE: Source preparation sheet revision has changed since preview creation. Generate a new preview (DOC-22 §123).",
      );
    }
  }
}

/**
 * Verifica si un pase QR ha expirado contra el reloj del servidor (DOC-22 §123).
 * S6: now igual expiresAt deniega; timezone no extiende (evaluación en tiempo absoluto).
 */
export function isQrPassExpired(
  expiresAt: Date | string,
  now: Date | string = new Date(),
): boolean {
  return new Date(now).getTime() >= new Date(expiresAt).getTime();
}

/**
 * Resuelve dinámicamente el estado efectivo del pase QR evaluando expiración y terminalidad (CM-QRP-006 / S6).
 * S6: now igual expiresAt deniega; timezone no extiende; revocado nunca vuelve ACTIVE ni deriva a EXPIRED para borrar revocación.
 */
export function resolveQrPassStatus(
  pass: {
    status: QrPassStatus | string;
    expiresAt: Date | string;
    revokedAt?: Date | string | null;
  },
  now: Date | string = new Date(),
): QrPassStatus {
  // S6: revocado nunca vuelve ACTIVE ni deriva a EXPIRED para borrar revocación
  if (pass.status === QrPassStatus.REVOKED) {
    return QrPassStatus.REVOKED;
  }

  // Si ya fue almacenado como EXPIRED terminalmente
  if (pass.status === QrPassStatus.EXPIRED) {
    return QrPassStatus.EXPIRED;
  }

  // S6: now igual expiresAt deniega; timezone no extiende
  if (isQrPassExpired(pass.expiresAt, now)) {
    return QrPassStatus.EXPIRED;
  }

  // Si fue consultado previamente y sigue vigente
  if (pass.status === QrPassStatus.CONSULTED) {
    return QrPassStatus.CONSULTED;
  }

  return QrPassStatus.ACTIVE;
}

/**
 * Valida si un pase QR se encuentra disponible para ser consultado/utilizado (CM-QRP-006 / S6).
 * Arroja error específico si está revocado (410 QR_PASS_REVOKED) o expirado (410 QR_PASS_EXPIRED).
 */
export function assertPassUsable(
  pass: {
    status: QrPassStatus | string;
    expiresAt: Date | string;
    revokedAt?: Date | string | null;
  },
  now: Date | string = new Date(),
): void {
  const effectiveStatus = resolveQrPassStatus(pass, now);
  if (effectiveStatus === QrPassStatus.REVOKED) {
    throw new Error("QR_PASS_REVOKED: Este pase ya no está disponible.");
  }
  if (effectiveStatus === QrPassStatus.EXPIRED) {
    throw new Error("QR_PASS_EXPIRED: Este pase ya no está vigente.");
  }
}

/**
 * Valida si un pase QR puede ser revocado por su propietario (CM-QRP-007 / S7).
 * RF-QR-06: Permite revocar ACTIVE y CONSULTED en cualquier momento.
 * DOC-22 §117: Un pase ya revocado es admitido bajo manejo idempotente.
 * Un pase que ya expiró no puede ser revocado (CANNOT_REVOKE_EXPIRED_PASS).
 */
export function assertCanRevokeQrPass(
  pass: {
    status: QrPassStatus | string;
    expiresAt: Date | string;
  },
  now: Date | string = new Date(),
): void {
  // Manejo idempotente si ya está revocado
  if (pass.status === QrPassStatus.REVOKED) {
    return;
  }

  // Si ya expiró en BD o por reloj
  if (
    pass.status === QrPassStatus.EXPIRED ||
    isQrPassExpired(pass.expiresAt, now)
  ) {
    throw new Error(
      "CANNOT_REVOKE_EXPIRED_PASS: No se puede revocar un pase QR que ya ha expirado.",
    );
  }

  // Validar si la transición desde el estado actual hacia REVOKED es legal
  assertValidQrPassTransition(
    pass.status as QrPassStatus,
    QrPassStatus.REVOKED,
  );
}

/**
 * Resuelve y proyecta exactamente los campos seleccionados a partir de las fuentes legítimas (CM-QRP-002 / S3).
 * RF-QR-02, RF-QR-03, HU-QR-03, DOC-22 §121.
 */
export function buildProjectionFromSources(
  input: BuildProjectionInput,
): QrPassProjection {
  const fields = assertShareableFieldsSelection(input.selectedFields);
  const projection: QrPassProjection = {};
  let contentCount = 0;

  for (const field of fields) {
    switch (field) {
      case QrShareableField.ORIENTATION_LEVEL:
        if (
          !input.assessmentResult ||
          !input.assessmentResult.orientationLevel
        ) {
          throw new Error(
            "ASSESSMENT_RESULT_UNAVAILABLE: Cannot include ORIENTATION_LEVEL without an approved assessment result (DOC-22 §121)",
          );
        }
        projection.orientationLevel = input.assessmentResult.orientationLevel;
        contentCount++;
        break;

      case QrShareableField.SELECTED_TOPICS:
        if (
          input.preparationSheet?.selectedTopicIds &&
          input.preparationSheet.selectedTopicIds.length > 0
        ) {
          projection.selectedTopics = [
            ...input.preparationSheet.selectedTopicIds,
          ];
          contentCount++;
        }
        break;

      case QrShareableField.CONCERNS:
        if (
          input.preparationSheet?.concerns &&
          input.preparationSheet.concerns.trim().length > 0
        ) {
          projection.concerns = input.preparationSheet.concerns;
          contentCount++;
        }
        break;

      case QrShareableField.QUESTIONS:
        if (
          input.preparationSheet?.questions &&
          input.preparationSheet.questions.trim().length > 0
        ) {
          projection.questions = input.preparationSheet.questions;
          contentCount++;
        }
        break;

      case QrShareableField.GOALS:
        if (
          input.preparationSheet?.goals &&
          input.preparationSheet.goals.trim().length > 0
        ) {
          projection.goals = input.preparationSheet.goals;
          contentCount++;
        }
        break;
    }
  }

  if (contentCount === 0) {
    throw new Error(
      "NO_SHAREABLE_CONTENT_AVAILABLE: At least one selected field must have available content in the provided sources (DOC-22 §121)",
    );
  }

  assertProjectionDoesNotContainRawScoresOrAnswers(
    projection as unknown as Record<string, unknown>,
  );

  return projection;
}

/**
 * Retorna las condiciones de uso, vigencia y política de revocabilidad para previsualización (RNF-EXP-05/CA-01, RF-QR-03/CA-02).
 */
export function getQrPreviewPolicyNotice(): QrPreviewPolicyNotice {
  return {
    expiryMinutes: QR_PREVIEW_EXPIRY_MINUTES,
    validityDays: QR_PASS_DEFAULT_VALIDITY_DAYS,
    canRevoke: true,
    noLlmHistoryShared: true,
    rawClinicalScoresExcluded: true,
    termsOfUse:
      "El código QR contiene únicamente un token opaco aleatorio de un solo uso presencial. Al presentarlo en el servicio de psicología, el profesional autorizado podrá visualizar exclusivamente los campos que has seleccionado en esta vista previa durante el período de vigencia de 7 días. Puedes revocar este pase en cualquier momento desde tu historial.",
  };
}
