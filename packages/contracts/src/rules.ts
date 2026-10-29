/**
 * ==============================================================================
 * Dominio Detection / Reglas Clínicas — Contratos Puros (CM-RUL-002)
 * Fuentes: RF-RULE-06, RNF-MOD-03, DOC-22 §4, §5
 * ==============================================================================
 */

/**
 * Clasificación de señales orientativas estandarizadas (NO diagnósticos).
 */
export enum OrientationLevel {
  MINIMAL = "MINIMAL",
  MILD = "MILD",
  MODERATE = "MODERATE",
  HIGH = "HIGH",
  CRITICAL = "CRITICAL",
}

/**
 * Estados del ciclo de vida editorial de una configuración de reglas clínicas.
 * RNF-MOD-03: Configuraciones versionadas e inmutables una vez publicadas.
 */
export enum RuleConfigurationStatus {
  DRAFT = "DRAFT",
  IN_REVIEW = "IN_REVIEW",
  APPROVED = "APPROVED",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

/**
 * Rango de umbral orientativo para un instrumento psicométrico.
 */
export interface ThresholdRange {
  level: OrientationLevel;
  minScore: number;
  maxScore: number;
  title: string;
  description?: string;
  suggestedActions?: string[];
}

/**
 * Definición estructurada de una configuración de reglas por instrumento.
 */
export interface RuleConfiguration {
  id: string;
  instrumentId: string;
  instrumentVersionId?: string | null;
  versionNumber: number;
  title: string;
  description?: string;
  sourceReference: string;
  status: RuleConfigurationStatus;
  validFrom?: Date | string | null;
  validTo?: Date | string | null;
  thresholds: ThresholdRange[];
  reviewReference?: string | null;
  createdByUserId?: string | null;
  approvedByUserId?: string | null;
  publishedAt?: Date | string | null;
  archivedAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt?: Date | string;
}

/**
 * Umbrales Canónicos estandarizados para PHQ-9 (0 a 27 puntos).
 * Kroenke et al. (2001).
 */
export const CANONICAL_PHQ9_THRESHOLDS: ThresholdRange[] = [
  {
    level: OrientationLevel.MINIMAL,
    minScore: 0,
    maxScore: 4,
    title: "Sintomatología depresiva mínima",
    description: "Puntaje en rango habitual. No se observan indicios de malestar significativo.",
    suggestedActions: ["Mantener hábitos saludables de sueño y descanso", "Actividades recreativas universitarias"],
  },
  {
    level: OrientationLevel.MILD,
    minScore: 5,
    maxScore: 9,
    title: "Sintomatología depresiva leve",
    description: "Presencia de malestar emocional leve. Se sugieren hábitos de autocuidado y pausas activas.",
    suggestedActions: ["Revisar recursos psicoeducativos de manejo de estrés", "Técnicas de respiración y descanso"],
  },
  {
    level: OrientationLevel.MODERATE,
    minScore: 10,
    maxScore: 14,
    title: "Sintomatología depresiva moderada",
    description: "Sintomatología moderada. Se recomienda orientación preventiva con Bienestar Universitario.",
    suggestedActions: ["Consultar recursos de biblioteca", "Considerar visita preventiva a Bienestar UNSCH"],
  },
  {
    level: OrientationLevel.HIGH,
    minScore: 15,
    maxScore: 19,
    title: "Sintomatología depresiva moderadamente severa",
    description: "Nivel elevado de malestar. Se sugiere evaluación profesional prioritaria.",
    suggestedActions: ["Generar ficha orientativa voluntaria para triaje", "Acudir al servicio de psicología UNSCH"],
  },
  {
    level: OrientationLevel.CRITICAL,
    minScore: 20,
    maxScore: 27,
    title: "Sintomatología depresiva severa",
    description: "Nivel severo. Se recomienda atención profesional inmediata y acompañamiento institucional.",
    suggestedActions: ["Atención prioritaria presencial en Bienestar Universitario", "Línea 113 opción 5 MINSA"],
  },
];

/**
 * Umbrales Canónicos estandarizados para GAD-7 (0 a 21 puntos).
 * Spitzer et al. (2006).
 */
export const CANONICAL_GAD7_THRESHOLDS: ThresholdRange[] = [
  {
    level: OrientationLevel.MINIMAL,
    minScore: 0,
    maxScore: 4,
    title: "Ansiedad mínima",
    description: "Nivel de ansiedad dentro de parámetros habituales.",
    suggestedActions: ["Mantener hábitos de estudio balanceados"],
  },
  {
    level: OrientationLevel.MILD,
    minScore: 5,
    maxScore: 9,
    title: "Ansiedad leve",
    description: "Sintomatología ansiosa leve. Recomendadas pautas de relajación y respiración.",
    suggestedActions: ["Ejercicios de respiración diafragmática de la biblioteca", "Organización del tiempo académico"],
  },
  {
    level: OrientationLevel.MODERATE,
    minScore: 10,
    maxScore: 14,
    title: "Ansiedad moderada",
    description: "Nivel moderado de ansiedad. Se sugiere consulta con psicología o bienestar.",
    suggestedActions: ["Explorar técnicas de relajación muscular progresiva", "Agendar orientación en Bienestar UNSCH"],
  },
  {
    level: OrientationLevel.CRITICAL,
    minScore: 15,
    maxScore: 21,
    title: "Ansiedad severa",
    description: "Nivel severo de ansiedad. Se recomienda atención especializada y acompañamiento institucional.",
    suggestedActions: ["Contacto prioritario con el equipo de salud mental", "Línea 113 opción 5"],
  },
];

/**
 * Validador puro de rangos de umbrales clínicos.
 * RF-RULE-06/CA-02: Los cambios se validan antes de publicarse.
 * Verifica continuidad estricta (sin huecos ni solapamientos) y cobertura completa [0, expectedMaxScore].
 */
export function validateThresholdRanges(
  thresholds: ThresholdRange[],
  expectedMaxScore: number,
): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!thresholds || thresholds.length === 0) {
    return { isValid: false, errors: ["La lista de umbrales no puede estar vacía"] };
  }

  // Ordenar copia por minScore
  const sorted = [...thresholds].sort((a, b) => a.minScore - b.minScore);

  const first = sorted[0];
  if (!first || first.minScore !== 0) {
    errors.push("El primer umbral debe comenzar estrictamente en 0");
  }

  const last = sorted[sorted.length - 1];
  if (!last || last.maxScore !== expectedMaxScore) {
    errors.push(
      `El último umbral debe finalizar estrictamente en el puntaje máximo del instrumento (${expectedMaxScore})`,
    );
  }

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    if (!current) continue;

    if (current.minScore > current.maxScore) {
      errors.push(
        `El rango para '${current.title}' es inválido (minScore ${current.minScore} > maxScore ${current.maxScore})`,
      );
    }

    if (i > 0) {
      const prev = sorted[i - 1];
      if (!prev) continue;

      if (current.minScore <= prev.maxScore) {
        errors.push(
          `Existe un solapamiento entre el umbral previo (max ${prev.maxScore}) y el actual (min ${current.minScore})`,
        );
      } else if (current.minScore > prev.maxScore + 1) {
        errors.push(
          `Existe un hueco o discontinuidad entre el umbral previo (max ${prev.maxScore}) y el actual (min ${current.minScore})`,
        );
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Clasificador puro de puntuación según los umbrales configurados.
 */
export function evaluateScoreThreshold(
  score: number,
  thresholds: ThresholdRange[],
): ThresholdRange | undefined {
  for (const t of thresholds) {
    if (score >= t.minScore && score <= t.maxScore) {
      return t;
    }
  }
  return undefined;
}

/**
 * Validador puro de transiciones de estado de configuración de reglas y roles autorizados.
 * RF-RULE-06/CA-03: Solo roles autorizados pueden modificar o aprobar reglas.
 */
export function canTransitionRuleStatus(
  current: RuleConfigurationStatus,
  next: RuleConfigurationStatus,
  userRole: string,
): { allowed: boolean; reason?: string } {
  // Estudiantes nunca pueden gestionar configuraciones de reglas
  if (userRole === "STUDENT") {
    return {
      allowed: false,
      reason: "El rol STUDENT no tiene autorización para gestionar configuraciones de reglas clínicas.",
    };
  }

  // DRAFT -> IN_REVIEW
  if (current === RuleConfigurationStatus.DRAFT && next === RuleConfigurationStatus.IN_REVIEW) {
    return { allowed: true };
  }

  // IN_REVIEW -> APPROVED: Exclusivo de CLINICAL_REVIEWER o ADMIN
  if (current === RuleConfigurationStatus.IN_REVIEW && next === RuleConfigurationStatus.APPROVED) {
    if (userRole !== "CLINICAL_REVIEWER" && userRole !== "ADMIN") {
      return {
        allowed: false,
        reason: "Solo un CLINICAL_REVIEWER o ADMIN puede aprobar una configuración de reglas.",
      };
    }
    return { allowed: true };
  }

  // IN_REVIEW -> DRAFT (Devolver observaciones): Exclusivo de revisor o admin
  if (current === RuleConfigurationStatus.IN_REVIEW && next === RuleConfigurationStatus.DRAFT) {
    if (userRole !== "CLINICAL_REVIEWER" && userRole !== "ADMIN") {
      return {
        allowed: false,
        reason: "Solo un CLINICAL_REVIEWER o ADMIN puede devolver a borrador para correcciones.",
      };
    }
    return { allowed: true };
  }

  // APPROVED -> PUBLISHED: Exclusivo de revisor o admin
  if (current === RuleConfigurationStatus.APPROVED && next === RuleConfigurationStatus.PUBLISHED) {
    if (userRole !== "CLINICAL_REVIEWER" && userRole !== "ADMIN") {
      return {
        allowed: false,
        reason: "Solo un CLINICAL_REVIEWER o ADMIN puede publicar configuraciones vigentes.",
      };
    }
    return { allowed: true };
  }

  // PUBLISHED -> ARCHIVED: Exclusivo de revisor o admin
  if (current === RuleConfigurationStatus.PUBLISHED && next === RuleConfigurationStatus.ARCHIVED) {
    if (userRole !== "CLINICAL_REVIEWER" && userRole !== "ADMIN") {
      return {
        allowed: false,
        reason: "Solo un CLINICAL_REVIEWER o ADMIN puede archivar configuraciones.",
      };
    }
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: `Transición no permitida de ${current} a ${next}.`,
  };
}

/**
 * ==============================================================================
 * Cálculo Determinista Local de PHQ-9 (CM-RUL-003)
 * Fuentes: RF-RULE-01, RNF-REL-01, HU-EVAL-05, Kroenke et al. (2001)
 * ==============================================================================
 */

/**
 * Aviso ético y legal obligatorio conforme a la Ley N° 30947.
 */
export const CLINICAL_EVALUATION_DISCLAIMER =
  "Esta evaluación psicométrica es estrictamente orientativa y de apoyo socioemocional universitario. No constituye un diagnóstico médico, psiquiátrico ni psicológico definitivo conforme a la Ley N° 30947 (Ley de Salud Mental). Si experimentas malestar persistente o dificultades, te recomendamos acudir al servicio de psicología o Bienestar Universitario.";

/**
 * Códigos únicos canónicos de los 9 ítems del PHQ-9.
 * RF-RULE-01/CA-01: Los 9 ítems son obligatorios para el cálculo determinista.
 */
export const PHQ9_ITEM_CODES = [
  "phq9_1",
  "phq9_2",
  "phq9_3",
  "phq9_4",
  "phq9_5",
  "phq9_6",
  "phq9_7",
  "phq9_8",
  "phq9_9",
] as const;

export type PHQ9ItemCode = (typeof PHQ9_ITEM_CODES)[number];

/**
 * Entrada de respuestas para el cálculo del PHQ-9.
 * RF-RULE-01/CA-01, CA-02.
 */
export interface PHQ9EvaluationInput {
  responses: Record<string, number>;
  complementaryResponses?: Record<string, string | number>;
}

/**
 * Desglose individual de cada ítem del PHQ-9.
 */
export interface PHQ9ItemBreakdown {
  itemCode: string;
  value: number;
  isCritical: boolean;
}

/**
 * Resultado estructurado del cómputo local determinista del PHQ-9.
 * RF-RULE-01, RNF-REL-01, HU-EVAL-05.
 */
export interface PHQ9EvaluationResult {
  instrumentCode: "PHQ9";
  totalScore: number; // 0..27
  maxScore: number; // 27
  severityLevel: OrientationLevel;
  severityTitle: string;
  severityDescription: string;
  criticalSignalDetected: boolean;
  criticalItemScore: number;
  suggestedActions: string[];
  thresholdApplied: ThresholdRange;
  itemBreakdown: PHQ9ItemBreakdown[];
  hasComplementaryAnswers: boolean;
  complementaryResponses?: Record<string, string | number>;
  disclaimer: string;
  ruleVersionNumber?: number;
  computedAt: string;
}

/**
 * Calcula de forma local, determinista y auditable el puntaje y clasificación del PHQ-9.
 *
 * - RF-RULE-01/CA-01: Suma exacta directa de los 9 ítems de escala 0..3 (rango 0 a 27).
 * - RF-RULE-01/CA-02: Las respuestas complementarias no alteran el puntaje psicométrico.
 * - RF-RULE-01/CA-03: Detección determinista e incondicional de señal crítica en ítem 9 (phq9_9 > 0)
 *   independientemente de que el puntaje total sea mínimo.
 * - RNF-REL-01: Cómputo reproducible sin dependencias externas ni cajas negras.
 */
export function calculatePHQ9Score(
  input: PHQ9EvaluationInput,
  thresholds: ThresholdRange[] = CANONICAL_PHQ9_THRESHOLDS,
  ruleVersionNumber?: number,
): PHQ9EvaluationResult {
  if (!input || !input.responses || typeof input.responses !== "object") {
    throw new Error("Las respuestas del instrumento son requeridas.");
  }

  // 1. Validar presencia y rango de cada uno de los 9 ítems
  const missingItems: string[] = [];
  const invalidValues: string[] = [];

  for (const itemCode of PHQ9_ITEM_CODES) {
    const val = input.responses[itemCode];
    if (val === undefined || val === null) {
      missingItems.push(itemCode);
    } else if (typeof val !== "number" || !Number.isInteger(val) || val < 0 || val > 3) {
      invalidValues.push(`${itemCode} (${val})`);
    }
  }

  if (missingItems.length > 0) {
    throw new Error(
      `Evaluación incompleta: faltan respuestas para los ítems: ${missingItems.join(", ")}. Se requieren los 9 ítems del PHQ-9.`,
    );
  }

  if (invalidValues.length > 0) {
    throw new Error(
      `Valores de respuesta fuera de rango permitido (0 a 3): ${invalidValues.join(", ")}.`,
    );
  }

  // 2. Suma directa y determinista (0..27)
  let totalScore = 0;
  const itemBreakdown: PHQ9ItemBreakdown[] = [];

  for (const itemCode of PHQ9_ITEM_CODES) {
    const value = input.responses[itemCode] as number;
    totalScore += value;
    itemBreakdown.push({
      itemCode,
      value,
      isCritical: itemCode === "phq9_9" && value > 0,
    });
  }

  // 3. Detección incondicional de señal crítica en ítem 9 (RF-RULE-01/CA-03, RF-EVAL-02/CA-03)
  const item9Value = input.responses["phq9_9"] as number;
  const criticalSignalDetected = item9Value > 0;

  // 4. Evaluación de umbral orientativo
  const thresholdApplied = evaluateScoreThreshold(totalScore, thresholds);
  if (!thresholdApplied) {
    throw new Error(
      `No se encontró un umbral configurado para el puntaje calculado: ${totalScore}. Verifique la configuración de reglas.`,
    );
  }

  const hasComplementaryAnswers = Boolean(
    input.complementaryResponses && Object.keys(input.complementaryResponses).length > 0,
  );

  return {
    instrumentCode: "PHQ9",
    totalScore,
    maxScore: 27,
    severityLevel: thresholdApplied.level,
    severityTitle: thresholdApplied.title,
    severityDescription: thresholdApplied.description || "",
    criticalSignalDetected,
    criticalItemScore: item9Value,
    suggestedActions: thresholdApplied.suggestedActions || [],
    thresholdApplied,
    itemBreakdown,
    hasComplementaryAnswers,
    ...(hasComplementaryAnswers ? { complementaryResponses: input.complementaryResponses } : {}),
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
    ...(ruleVersionNumber !== undefined ? { ruleVersionNumber } : {}),
    computedAt: new Date().toISOString(),
  };
}

/**
 * ==============================================================================
 * Cálculo Determinista Local de GAD-7 (CM-RUL-004)
 * Fuentes: RF-RULE-02, RNF-REL-01, HU-EVAL-05, Spitzer et al. (2006)
 * ==============================================================================
 */

/**
 * Códigos únicos canónicos de los 7 ítems del GAD-7.
 * RF-RULE-02/CA-01: Los 7 ítems son obligatorios para el cálculo determinista.
 */
export const GAD7_ITEM_CODES = [
  "gad7_1",
  "gad7_2",
  "gad7_3",
  "gad7_4",
  "gad7_5",
  "gad7_6",
  "gad7_7",
] as const;

export type GAD7ItemCode = (typeof GAD7_ITEM_CODES)[number];

/**
 * Entrada de respuestas para el cálculo del GAD-7.
 * RF-RULE-02/CA-01, CA-02.
 */
export interface GAD7EvaluationInput {
  responses: Record<string, number>;
  complementaryResponses?: Record<string, string | number>;
}

/**
 * Desglose individual de cada ítem del GAD-7.
 */
export interface GAD7ItemBreakdown {
  itemCode: string;
  value: number;
}

/**
 * Resultado estructurado del cómputo local determinista del GAD-7.
 * RF-RULE-02, RNF-REL-01, HU-EVAL-05.
 */
export interface GAD7EvaluationResult {
  instrumentCode: "GAD7";
  totalScore: number; // 0..21
  maxScore: number; // 21
  severityLevel: OrientationLevel;
  severityTitle: string;
  severityDescription: string;
  suggestedActions: string[];
  thresholdApplied: ThresholdRange;
  itemBreakdown: GAD7ItemBreakdown[];
  hasComplementaryAnswers: boolean;
  complementaryResponses?: Record<string, string | number>;
  disclaimer: string;
  ruleVersionNumber?: number;
  computedAt: string;
}

/**
 * Calcula de forma local, determinista y auditable el puntaje y clasificación del GAD-7.
 *
 * - RF-RULE-02/CA-01: Suma exacta directa de los 7 ítems de escala 0..3 (rango 0 a 21).
 * - RF-RULE-02/CA-02: Las respuestas complementarias no alteran el puntaje psicométrico.
 * - RF-RULE-02/CA-03: Umbrales estándar o vigentes en la configuración publicada.
 * - RNF-REL-01: Cómputo reproducible sin dependencias externas ni cajas negras.
 */
export function calculateGAD7Score(
  input: GAD7EvaluationInput,
  thresholds: ThresholdRange[] = CANONICAL_GAD7_THRESHOLDS,
  ruleVersionNumber?: number,
): GAD7EvaluationResult {
  if (!input || !input.responses || typeof input.responses !== "object") {
    throw new Error("Las respuestas del instrumento son requeridas.");
  }

  // 1. Validar presencia y rango de cada uno de los 7 ítems
  const missingItems: string[] = [];
  const invalidValues: string[] = [];

  for (const itemCode of GAD7_ITEM_CODES) {
    const val = input.responses[itemCode];
    if (val === undefined || val === null) {
      missingItems.push(itemCode);
    } else if (typeof val !== "number" || !Number.isInteger(val) || val < 0 || val > 3) {
      invalidValues.push(`${itemCode} (${val})`);
    }
  }

  if (missingItems.length > 0) {
    throw new Error(
      `Evaluación incompleta: faltan respuestas para los ítems: ${missingItems.join(", ")}. Se requieren los 7 ítems del GAD-7.`,
    );
  }

  if (invalidValues.length > 0) {
    throw new Error(
      `Valores de respuesta fuera de rango permitido (0 a 3): ${invalidValues.join(", ")}.`,
    );
  }

  // 2. Suma directa y determinista (0..21)
  let totalScore = 0;
  const itemBreakdown: GAD7ItemBreakdown[] = [];

  for (const itemCode of GAD7_ITEM_CODES) {
    const value = input.responses[itemCode] as number;
    totalScore += value;
    itemBreakdown.push({
      itemCode,
      value,
    });
  }

  // 3. Evaluación de umbral orientativo
  const thresholdApplied = evaluateScoreThreshold(totalScore, thresholds);
  if (!thresholdApplied) {
    throw new Error(
      `No se encontró un umbral configurado para el puntaje calculado: ${totalScore}. Verifique la configuración de reglas.`,
    );
  }

  const hasComplementaryAnswers = Boolean(
    input.complementaryResponses && Object.keys(input.complementaryResponses).length > 0,
  );

  return {
    instrumentCode: "GAD7",
    totalScore,
    maxScore: 21,
    severityLevel: thresholdApplied.level,
    severityTitle: thresholdApplied.title,
    severityDescription: thresholdApplied.description || "",
    suggestedActions: thresholdApplied.suggestedActions || [],
    thresholdApplied,
    itemBreakdown,
    hasComplementaryAnswers,
    ...(hasComplementaryAnswers ? { complementaryResponses: input.complementaryResponses } : {}),
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
    ...(ruleVersionNumber !== undefined ? { ruleVersionNumber } : {}),
    computedAt: new Date().toISOString(),
  };
}


