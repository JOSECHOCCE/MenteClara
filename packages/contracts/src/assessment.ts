/**
 * @campusmente/contracts - Dominio de Evaluaciones Psicométricas (Bloque F3 / CM-EVA-001)
 * Fuentes: RF-EVAL-01, RF-EVAL-06, RF-RULE-07, HU-EVAL-01, HU-EVAL-02, Ley N° 30947, DOC-09 §6, DOC-22 §4
 */

import { OrientationLevel } from "./rules.js";
import { type ActiveCrisisGuidanceResponse } from "./crisis.js";

/**
 * Estados del ciclo de vida de una evaluación
 */
export enum AssessmentStatus {
  DRAFT = "DRAFT",
  SUBMITTED = "SUBMITTED",
  PROCESSED = "PROCESSED",
  CRISIS_ROUTED = "CRISIS_ROUTED",
  DISCARDED = "DISCARDED",
}

/**
 * Tipología o modalidad de evaluación
 */
export enum AssessmentType {
  INITIAL = "INITIAL",
  FOLLOW_UP = "FOLLOW_UP",
  DEMO = "DEMO",
}

/**
 * Descargo ético y legal formal para evaluaciones psicométricas (RF-EVAL-01/CA-02, Ley N° 30947)
 */
export const CANONICAL_ASSESSMENT_DISCLAIMER =
  "Esta evaluación orientativa no constituye un diagnóstico clínico, médico ni psicológico conforme a la Ley N° 30947 de Salud Mental. Los resultados representan estimaciones basadas en respuestas a instrumentos psicométricos estructurados con fines exclusivos de orientación y preparación voluntaria para el bienestar universitario.";

/**
 * Fijación inmutable de versiones de instrumento y reglas asociadas al inicio de la evaluación (RF-RULE-07/CA-01, CA-02)
 */
export interface FixedInstrumentBinding {
  instrumentId: string;
  instrumentCode: string; // PHQ9, GAD7, COMPLEMENTARY
  instrumentVersionId: string;
  instrumentVersionNumber: number;
  ruleConfigurationId?: string;
  ruleVersionNumber?: number;
}

/**
 * Respuesta estructurada a un ítem individual
 */
export interface AssessmentAnswerItem {
  itemCode: string;
  numericValue?: number;
  textValue?: string;
  isPreferNotToAnswer: boolean;
  answeredAt?: Date | string;
}

/**
 * DTO consolidado de un borrador o sesión de evaluación (HU-EVAL-01, HU-EVAL-02)
 */
export interface AssessmentDraftDto {
  id: string;
  userId: string;
  status: AssessmentStatus;
  revision: number; // Control de concurrencia optimista (CM-EVA-002)
  startedAt: Date | string;
  submittedAt?: Date | string;
  processedAt?: Date | string;
  discardedAt?: Date | string;
  fixedInstruments: FixedInstrumentBinding[];
  answers: Record<string, AssessmentAnswerItem>;
  disclaimer: string;
  criticalSignalDetected?: boolean;
}

/**
 * DTO de confirmación para descarte de borrador de evaluación (CM-EVA-003 / RF-EVAL-08, HU-EVAL-04)
 */
export interface DiscardAssessmentResponseDto {
  id: string;
  status: AssessmentStatus.DISCARDED;
  discardedAt: Date | string;
  message: string;
}

/**
 * Entrada individual para guardar o actualizar una respuesta en un borrador (CM-EVA-002)
 */
export interface AssessmentAnswerInputDto {
  instrumentCode: string;
  itemCode: string;
  numericValue?: number;
  textValue?: string;
  isPreferNotToAnswer?: boolean;
}

/**
 * DTO para la actualización progresiva de un borrador con concurrencia optimista (CM-EVA-002 / RF-EVAL-05, HU-EVAL-03)
 */
export interface SaveAssessmentDraftDto {
  expectedRevision: number;
  answers: AssessmentAnswerInputDto[];
}

/**
 * Resultado individual por instrumento tras procesamiento
 */
export interface AssessmentResultItemDto {
  instrumentCode: string;
  score?: number;
  orientationLevel: OrientationLevel | string;
  ruleVersionApplied: number;
  explanationSnapshot: {
    summary: string;
    details?: string[];
    disclaimer: string;
  };
  calculatedAt: Date | string;
}

/**
 * DTO de respuesta para el procesamiento y envío completo de una evaluación (CM-EVA-006 / RF-EVAL-07, S5)
 */
export interface AssessmentSubmissionResponseDto {
  id: string;
  userId: string;
  status: AssessmentStatus;
  submittedAt: Date | string;
  processedAt: Date | string;
  revision: number;
  fixedInstruments: FixedInstrumentBinding[];
  results: AssessmentResultItemDto[];
  disclaimer: string;
}

/**
 * Payload de error estructurado cuando la evaluación activa el protocolo de crisis (CM-EVA-006 / S5, DEC-P02)
 */
export interface CrisisRoutedSubmissionResponse {
  code: "CRISIS_ROUTED";
  message: string;
  assessmentId: string;
  status: AssessmentStatus.CRISIS_ROUTED;
  crisisGuidance: ActiveCrisisGuidanceResponse;
}

/**
 * Validador puro para el valor de una respuesta individual (RF-EVAL-06/CA-03)
 */
export function validateAssessmentAnswerValue(
  itemCode: string,
  value: {
    numericValue?: number;
    textValue?: string;
    isPreferNotToAnswer?: boolean;
  },
  minRange = 0,
  maxRange = 3,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Si marcó no desear responder voluntariamente
  if (value.isPreferNotToAnswer) {
    return { valid: true, errors: [] };
  }

  // Si proporciona valor numérico
  if (value.numericValue !== undefined && value.numericValue !== null) {
    if (!Number.isInteger(value.numericValue)) {
      errors.push(`El valor para '${itemCode}' debe ser un número entero.`);
    } else if (value.numericValue < minRange || value.numericValue > maxRange) {
      errors.push(
        `El valor ${value.numericValue} para '${itemCode}' está fuera del rango permitido [${minRange}..${maxRange}] (RF-EVAL-06/CA-03).`,
      );
    }
  } else if (!value.textValue || value.textValue.trim().length === 0) {
    errors.push(
      `Debe proporcionar una opción válida o indicar preferencia de no responder para '${itemCode}'.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validador puro de completitud de una evaluación antes de calcular resultado final (RF-EVAL-06/CA-01..03)
 */
export function validateAssessmentCompleteness(
  requiredItemCodes: string[],
  answers: Record<string, Partial<AssessmentAnswerItem>>,
): { complete: boolean; missingItems: string[]; errors: string[] } {
  const missingItems: string[] = [];
  const errors: string[] = [];

  for (const itemCode of requiredItemCodes) {
    const answer = answers[itemCode];
    if (!answer) {
      missingItems.push(itemCode);
      continue;
    }

    const hasNumeric =
      answer.numericValue !== undefined && answer.numericValue !== null;
    const hasText = Boolean(
      answer.textValue && answer.textValue.trim().length > 0,
    );
    const hasOptOut = Boolean(answer.isPreferNotToAnswer);

    if (!hasNumeric && !hasText && !hasOptOut) {
      missingItems.push(itemCode);
    }
  }

  if (missingItems.length > 0) {
    errors.push(
      `No se puede procesar el resultado final porque faltan respuestas obligatorias: ${missingItems.join(", ")} (RF-EVAL-06/CA-01).`,
    );
  }

  return {
    complete: missingItems.length === 0,
    missingItems,
    errors,
  };
}

/**
 * Validador puro de concurrencia optimista para actualización de borradores (RF-EVAL-05/CA-02, S2)
 */
export function validateOptimisticRevision(
  currentRevision: number,
  expectedRevision: number,
): { match: boolean; error?: string } {
  if (currentRevision !== expectedRevision) {
    return {
      match: false,
      error: `Conflicto de concurrencia optimista: la revisión enviada (${expectedRevision}) no coincide con la versión actual en servidor (${currentRevision}) (RF-EVAL-05/CA-02).`,
    };
  }

  return {
    match: true,
  };
}

/**
 * Validador puro para verificar si una evaluación puede ser descartada (CM-EVA-003 / RF-EVAL-08, S3)
 * Solo se permite descartar borradores en progreso (status === DRAFT).
 */
export function canDiscardAssessment(
  currentStatus: AssessmentStatus | string,
): {
  allowed: boolean;
  reason?: string;
} {
  if (currentStatus === AssessmentStatus.DRAFT) {
    return { allowed: true };
  }

  if (currentStatus === AssessmentStatus.DISCARDED) {
    return {
      allowed: false,
      reason:
        "El borrador de evaluación ya ha sido descartado previamente (RF-EVAL-08).",
    };
  }

  return {
    allowed: false,
    reason: `No se puede descartar una evaluación en estado '${currentStatus}'. Solo los borradores en progreso pueden ser descartados (RF-EVAL-08, S3).`,
  };
}

/**
 * Estado de completitud por instrumento individual (CM-EVA-005)
 */
export interface InstrumentCompletenessStatusDto {
  instrumentCode: string;
  totalRequired: number;
  answeredCount: number;
  missingItemCodes: string[];
  isComplete: boolean;
  optOutCount: number;
}

/**
 * Resultado estructurado de validación de integridad y completitud (CM-EVA-005 / RF-EVAL-06, S4, HU-EVAL-02)
 */
export interface AssessmentIntegrityValidationResultDto {
  assessmentId: string;
  isComplete: boolean;
  canSubmit: boolean;
  instruments: InstrumentCompletenessStatusDto[];
  missingRequiredItems: string[];
  invalidItems: Array<{ itemCode: string; error: string }>;
  hasComplementaryOptOut: boolean;
  message: string;
}

/**
 * Validador puro multi-instrumento de integridad y completitud de evaluación (CM-EVA-005 / RF-EVAL-06, S4, HU-EVAL-02)
 * Verifica que todos los instrumentos obligatorios estén completos,
 * que los valores Likert no se encuentren fuera de rango,
 * y que opciones de "Prefiero no responder" en preguntas complementarias o estándar no bloqueen la evaluación.
 */
export function validateAssessmentDraftIntegrity(
  assessmentId: string,
  instrumentsConfig: Array<{
    instrumentCode: string;
    requiredItemCodes: string[];
    isComplementary?: boolean;
    minRange?: number;
    maxRange?: number;
  }>,
  answers: Record<string, Partial<AssessmentAnswerItem>>,
): AssessmentIntegrityValidationResultDto {
  const instrumentsStatus: InstrumentCompletenessStatusDto[] = [];
  const allMissingItems: string[] = [];
  const invalidItems: Array<{ itemCode: string; error: string }> = [];
  let hasComplementaryOptOut = false;

  for (const config of instrumentsConfig) {
    const missing: string[] = [];
    let answered = 0;
    let optOut = 0;

    for (const itemCode of config.requiredItemCodes) {
      const ans = answers[itemCode];
      if (!ans) {
        missing.push(itemCode);
        continue;
      }

      const hasNumeric =
        ans.numericValue !== undefined && ans.numericValue !== null;
      const hasText = Boolean(ans.textValue && ans.textValue.trim().length > 0);
      const hasOptOut = Boolean(ans.isPreferNotToAnswer);

      if (!hasNumeric && !hasText && !hasOptOut) {
        missing.push(itemCode);
      } else {
        answered++;
        if (hasOptOut) {
          optOut++;
          if (config.isComplementary) {
            hasComplementaryOptOut = true;
          }
        }
      }

      // Validar integridad de rango numérico si tiene valor numérico
      if (hasNumeric && !hasOptOut) {
        const valCheck = validateAssessmentAnswerValue(
          itemCode,
          ans,
          config.minRange ?? 0,
          config.maxRange ?? 3,
        );
        if (!valCheck.valid) {
          invalidItems.push({
            itemCode,
            error: valCheck.errors.join("; "),
          });
        }
      }
    }

    // Para instrumentos complementarios (no obligatorios para diagnosticar), no se consideran faltantes bloqueantes
    if (!config.isComplementary) {
      allMissingItems.push(...missing);
    }

    instrumentsStatus.push({
      instrumentCode: config.instrumentCode,
      totalRequired: config.requiredItemCodes.length,
      answeredCount: answered,
      missingItemCodes: missing,
      isComplete: missing.length === 0,
      optOutCount: optOut,
    });
  }

  const isComplete = allMissingItems.length === 0;
  const canSubmit = isComplete && invalidItems.length === 0;

  let message = "La evaluación está completa y lista para procesamiento final.";
  if (invalidItems.length > 0) {
    message = `Se detectaron respuestas fuera de rango o inválidas: ${invalidItems.map((i) => `${i.itemCode}: ${i.error}`).join(", ")} (RF-EVAL-06/CA-03).`;
  } else if (!isComplete) {
    message = `Faltan respuestas obligatorias para completar la evaluación: ${allMissingItems.join(", ")} (RF-EVAL-06/CA-01).`;
  }

  return {
    assessmentId,
    isComplete,
    canSubmit,
    instruments: instrumentsStatus,
    missingRequiredItems: allMissingItems,
    invalidItems,
    hasComplementaryOptOut,
    message,
  };
}

/**
 * Item de historial de evaluación para el estudiante (CM-EVA-008 / RF-EVAL-09, HU-EVAL-06, S6)
 */
export interface AssessmentHistoryItemDto {
  id: string;
  userId: string;
  status: AssessmentStatus;
  createdAt: Date | string;
  submittedAt?: Date | string | null;
  processedAt?: Date | string | null;
  instruments: Array<{
    instrumentCode: string;
    instrumentVersionNumber: number;
    ruleVersionNumber?: number;
  }>;
  resultsSummary?: Array<{
    instrumentCode: string;
    score?: number;
    orientationLevel: OrientationLevel;
  }>;
  crisisRouted?: boolean;
}

/**
 * Respuesta consolidada del historial de evaluaciones del estudiante (CM-EVA-008)
 */
export interface AssessmentHistoryResponseDto {
  items: AssessmentHistoryItemDto[];
  total: number;
}

/**
 * Detalle auditado de una evaluación psicométrica con inmutabilidad de reglas (CM-EVA-008 / S6)
 */
export interface AssessmentDetailResponseDto {
  id: string;
  userId: string;
  status: AssessmentStatus;
  createdAt: Date | string;
  submittedAt?: Date | string | null;
  processedAt?: Date | string | null;
  revision: number;
  fixedInstruments: FixedInstrumentBinding[];
  results: AssessmentResultItemDto[];
  crisisGuidance?: ActiveCrisisGuidanceResponse;
  disclaimer: string;
}
