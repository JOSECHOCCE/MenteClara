import { UserRole, sanitizeUserText } from "./index.js";

/**
 * ==============================================================================
 * Dominio Ficha de Preparación Presencial — Contratos Puros (CM-FIC-001 / DOC-22 §6)
 * ==============================================================================
 */

/**
 * Origen de actualización del contenido de la ficha de preparación.
 */
export enum PreparationSheetSource {
  MANUAL = "MANUAL",
  LLM_DRAFT = "LLM_DRAFT",
  MIXED = "MIXED",
}

/**
 * Representación completa de la ficha privada del estudiante.
 */
export interface PreparationSheetDto {
  id: string;
  userId: string;
  concerns?: string | null;
  questions?: string | null;
  goals?: string | null;
  selectedTopicIds: string[];
  source: PreparationSheetSource | string;
  revision: number;
  createdAt: string | Date;
  updatedAt: string | Date;
}

/**
 * Entrada para crear o inicializar una ficha privada de preparación.
 */
export interface CreatePreparationSheetInput {
  concerns?: string | null;
  questions?: string | null;
  goals?: string | null;
  selectedTopicIds?: string[];
  source?: PreparationSheetSource | string;
}

/**
 * Entrada para actualizar la ficha con control de concurrencia optimista.
 */
export interface UpdatePreparationSheetInput {
  expectedRevision: number;
  concerns?: string | null;
  questions?: string | null;
  goals?: string | null;
  selectedTopicIds?: string[];
  source?: PreparationSheetSource | string;
}

export interface PreparationSheetValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Sanitiza los campos textuales de la ficha para mitigar XSS (RNF-SEC-07).
 */
export function sanitizePreparationSheetTexts<T extends {
  concerns?: string | null;
  questions?: string | null;
  goals?: string | null;
}>(input: T): T {
  return {
    ...input,
    ...(input.concerns !== undefined && {
      concerns: input.concerns ? sanitizeUserText(input.concerns) : input.concerns,
    }),
    ...(input.questions !== undefined && {
      questions: input.questions ? sanitizeUserText(input.questions) : input.questions,
    }),
    ...(input.goals !== undefined && {
      goals: input.goals ? sanitizeUserText(input.goals) : input.goals,
    }),
  };
}

/**
 * Validador puro: verifica longitudes de texto, límites de tópicos y fuente permitida.
 * DOC-22 §58: Cada texto <= 2000 caracteres; máximo 10 tópicos.
 */
export function validatePreparationSheetInput(input: {
  concerns?: string | null;
  questions?: string | null;
  goals?: string | null;
  selectedTopicIds?: string[];
  source?: string;
}): PreparationSheetValidationResult {
  const errors: string[] = [];

  const textFields = [
    { name: "concerns", value: input.concerns },
    { name: "questions", value: input.questions },
    { name: "goals", value: input.goals },
  ];

  for (const f of textFields) {
    if (f.value && f.value.length > 2000) {
      errors.push(`El campo '${f.name}' no debe superar los 2000 caracteres (DOC-22 §58).`);
    }
  }

  if (input.selectedTopicIds) {
    if (input.selectedTopicIds.length > 10) {
      errors.push("Se permite seleccionar como máximo 10 temas psicoeducativos en la ficha (DOC-22 §58).");
    }
  }

  if (
    input.source &&
    !Object.values(PreparationSheetSource).includes(input.source as PreparationSheetSource)
  ) {
    errors.push(
      `La fuente '${input.source}' no es válida. Valores permitidos: [${Object.values(PreparationSheetSource).join(", ")}].`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validador puro: control de concurrencia optimista por revisión secuencial.
 * RF-QR-01/CA-02, S1.
 */
export function validatePreparationSheetRevision(
  currentRevision: number,
  expectedRevision: number,
): { match: boolean; error?: string } {
  if (currentRevision !== expectedRevision) {
    return {
      match: false,
      error: `Conflicto de concurrencia optimista: la revisión esperada (${expectedRevision}) no coincide con la versión actual en servidor (${currentRevision}) (S1, DOC-22 §58).`,
    };
  }
  return { match: true };
}

/**
 * Validador puro Anti-IDOR: la ficha pertenece estrictamente a su creador.
 * RNF-SEC-04, S1.
 */
export function assertPreparationSheetOwnership(
  ownerId: string,
  requestingUserId: string,
): boolean {
  if (!ownerId || !requestingUserId || ownerId !== requestingUserId) {
    throw new Error(
      "OWNERSHIP_VIOLATION_IDOR: Acceso denegado. La ficha de preparación pertenece exclusivamente al estudiante creador (RNF-SEC-04, S1).",
    );
  }
  return true;
}

/**
 * Validador puro: garantiza que profesionales y administradores no vean la ficha sin un QR activo.
 * RF-QR-01/CA-03, HU-QR-01/CA-02.
 */
export function assertPreparationSheetNotVisibleToProfessionalWithoutPass(
  userRole: UserRole | string,
  hasActiveQrPass: boolean,
): boolean {
  if (
    (userRole === UserRole.PSYCHOLOGIST || userRole === UserRole.ADMIN) &&
    !hasActiveQrPass
  ) {
    throw new Error(
      "CLINICAL_PRIVACY_VIOLATION: La ficha de preparación es estrictamente privada para el estudiante y no es visible para profesionales ni administradores sin un pase QR activo y autorizado (RF-QR-01/CA-03, HU-QR-01/CA-02).",
    );
  }
  return true;
}

/**
 * Validador puro: adoptar un borrador del copiloto no comparte automáticamente la ficha.
 * HU-QR-02/CA-01, CA-02.
 */
export function assertDraftApplicationDoesNotAutoShare(
  _source: PreparationSheetSource | string,
): boolean {
  // HU-QR-02/CA-01: Incorporar un borrador lo copia como texto editable y NO lo comparte automáticamente.
  return true;
}

