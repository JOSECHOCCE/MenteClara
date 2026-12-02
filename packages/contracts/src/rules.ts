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
    description:
      "Puntaje en rango habitual. No se observan indicios de malestar significativo.",
    suggestedActions: [
      "Mantener hábitos saludables de sueño y descanso",
      "Actividades recreativas universitarias",
    ],
  },
  {
    level: OrientationLevel.MILD,
    minScore: 5,
    maxScore: 9,
    title: "Sintomatología depresiva leve",
    description:
      "Presencia de malestar emocional leve. Se sugieren hábitos de autocuidado y pausas activas.",
    suggestedActions: [
      "Revisar recursos psicoeducativos de manejo de estrés",
      "Técnicas de respiración y descanso",
    ],
  },
  {
    level: OrientationLevel.MODERATE,
    minScore: 10,
    maxScore: 14,
    title: "Sintomatología depresiva moderada",
    description:
      "Sintomatología moderada. Se recomienda orientación preventiva con Bienestar Universitario.",
    suggestedActions: [
      "Consultar recursos de biblioteca",
      "Considerar visita preventiva a Bienestar UNSCH",
    ],
  },
  {
    level: OrientationLevel.HIGH,
    minScore: 15,
    maxScore: 19,
    title: "Sintomatología depresiva moderadamente severa",
    description:
      "Nivel elevado de malestar. Se sugiere evaluación profesional prioritaria.",
    suggestedActions: [
      "Generar ficha orientativa voluntaria para triaje",
      "Acudir al servicio de psicología UNSCH",
    ],
  },
  {
    level: OrientationLevel.CRITICAL,
    minScore: 20,
    maxScore: 27,
    title: "Sintomatología depresiva severa",
    description:
      "Nivel severo. Se recomienda atención profesional inmediata y acompañamiento institucional.",
    suggestedActions: [
      "Atención prioritaria presencial en Bienestar Universitario",
      "Línea 113 opción 5 MINSA",
    ],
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
    description:
      "Sintomatología ansiosa leve. Recomendadas pautas de relajación y respiración.",
    suggestedActions: [
      "Ejercicios de respiración diafragmática de la biblioteca",
      "Organización del tiempo académico",
    ],
  },
  {
    level: OrientationLevel.MODERATE,
    minScore: 10,
    maxScore: 14,
    title: "Ansiedad moderada",
    description:
      "Nivel moderado de ansiedad. Se sugiere consulta con psicología o bienestar.",
    suggestedActions: [
      "Explorar técnicas de relajación muscular progresiva",
      "Agendar orientación en Bienestar UNSCH",
    ],
  },
  {
    level: OrientationLevel.CRITICAL,
    minScore: 15,
    maxScore: 21,
    title: "Ansiedad severa",
    description:
      "Nivel severo de ansiedad. Se recomienda atención especializada y acompañamiento institucional.",
    suggestedActions: [
      "Contacto prioritario con el equipo de salud mental",
      "Línea 113 opción 5",
    ],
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
    return {
      isValid: false,
      errors: ["La lista de umbrales no puede estar vacía"],
    };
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
      reason:
        "El rol STUDENT no tiene autorización para gestionar configuraciones de reglas clínicas.",
    };
  }

  // DRAFT -> IN_REVIEW
  if (
    current === RuleConfigurationStatus.DRAFT &&
    next === RuleConfigurationStatus.IN_REVIEW
  ) {
    return { allowed: true };
  }

  // IN_REVIEW -> APPROVED: Exclusivo de CLINICAL_REVIEWER o ADMIN
  if (
    current === RuleConfigurationStatus.IN_REVIEW &&
    next === RuleConfigurationStatus.APPROVED
  ) {
    if (userRole !== "CLINICAL_REVIEWER" && userRole !== "ADMIN") {
      return {
        allowed: false,
        reason:
          "Solo un CLINICAL_REVIEWER o ADMIN puede aprobar una configuración de reglas.",
      };
    }
    return { allowed: true };
  }

  // IN_REVIEW -> DRAFT (Devolver observaciones): Exclusivo de revisor o admin
  if (
    current === RuleConfigurationStatus.IN_REVIEW &&
    next === RuleConfigurationStatus.DRAFT
  ) {
    if (userRole !== "CLINICAL_REVIEWER" && userRole !== "ADMIN") {
      return {
        allowed: false,
        reason:
          "Solo un CLINICAL_REVIEWER o ADMIN puede devolver a borrador para correcciones.",
      };
    }
    return { allowed: true };
  }

  // APPROVED -> PUBLISHED: Exclusivo de revisor o admin
  if (
    current === RuleConfigurationStatus.APPROVED &&
    next === RuleConfigurationStatus.PUBLISHED
  ) {
    if (userRole !== "CLINICAL_REVIEWER" && userRole !== "ADMIN") {
      return {
        allowed: false,
        reason:
          "Solo un CLINICAL_REVIEWER o ADMIN puede publicar configuraciones vigentes.",
      };
    }
    return { allowed: true };
  }

  // PUBLISHED -> ARCHIVED: Exclusivo de revisor o admin
  if (
    current === RuleConfigurationStatus.PUBLISHED &&
    next === RuleConfigurationStatus.ARCHIVED
  ) {
    if (userRole !== "CLINICAL_REVIEWER" && userRole !== "ADMIN") {
      return {
        allowed: false,
        reason:
          "Solo un CLINICAL_REVIEWER o ADMIN puede archivar configuraciones.",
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
    } else if (
      typeof val !== "number" ||
      !Number.isInteger(val) ||
      val < 0 ||
      val > 3
    ) {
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
    input.complementaryResponses &&
    Object.keys(input.complementaryResponses).length > 0,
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
    ...(hasComplementaryAnswers
      ? { complementaryResponses: input.complementaryResponses }
      : {}),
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
    } else if (
      typeof val !== "number" ||
      !Number.isInteger(val) ||
      val < 0 ||
      val > 3
    ) {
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
    input.complementaryResponses &&
    Object.keys(input.complementaryResponses).length > 0,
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
    ...(hasComplementaryAnswers
      ? { complementaryResponses: input.complementaryResponses }
      : {}),
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
    ...(ruleVersionNumber !== undefined ? { ruleVersionNumber } : {}),
    computedAt: new Date().toISOString(),
  };
}

/**
 * ==============================================================================
 * Clasificación y Explicación con Plantillas Versionadas (CM-RUL-005)
 * Fuentes: RF-RULE-03, RF-RULE-04, HU-EVAL-05, Ley N° 30947
 * ==============================================================================
 */

/**
 * Plantilla estructurada de explicación orientativa versionada.
 * RF-RULE-04: Plantillas versionadas por instrumento y nivel de severidad.
 */
export interface OrientationTemplate {
  id: string;
  instrumentCode: "PHQ9" | "GAD7";
  level: OrientationLevel;
  versionNumber: number;
  summaryTitle: string;
  summaryCopy: string;
  detailedExplanation: string;
  actionRecommendations: string[];
  crisisNote?: string;
  disclaimer: string;
}

/**
 * Entrada para la generación de la explicación orientativa.
 */
export interface GenerateExplanationInput {
  instrumentCode: "PHQ9" | "GAD7";
  totalScore: number;
  severityLevel: OrientationLevel;
  criticalSignalDetected?: boolean;
  criticalItemScore?: number;
  customTemplate?: OrientationTemplate;
  ruleVersionNumber?: number;
}

/**
 * Resultado completo y comprensible de la explicación orientativa.
 * RF-RULE-03, RF-RULE-04, HU-EVAL-05.
 */
export interface OrientationExplanationResult {
  instrumentCode: "PHQ9" | "GAD7";
  totalScore: number;
  severityLevel: OrientationLevel;
  criticalSignalDetected: boolean;
  criticalItemScore: number;
  templateVersion: number;
  title: string;
  summaryCopy: string;
  detailedExplanation: string;
  actionRecommendations: string[];
  crisisGuidance?: string;
  disclaimer: string;
  generatedAt: string;
}

/**
 * Catálogo canónico de plantillas versionadas de orientación socioemocional.
 * Redactadas con empatía, lenguaje universitario y sin afirmaciones patologizantes (RF-RULE-03).
 */
export const CANONICAL_ORIENTATION_TEMPLATES: Record<
  string,
  OrientationTemplate
> = {
  // PHQ-9 (Depresión orientativa)
  PHQ9_MINIMAL: {
    id: "tpl-phq9-minimal-v1",
    instrumentCode: "PHQ9",
    level: OrientationLevel.MINIMAL,
    versionNumber: 1,
    summaryTitle: "Sintomatología depresiva mínima",
    summaryCopy:
      "Tus respuestas reflejan un nivel habitual de bienestar socioemocional universitario.",
    detailedExplanation:
      "Los resultados obtenidos indican que no se observan indicios significativos de malestar emocional en las últimas dos semanas. Las variaciones leves en el ánimo son parte natural de los desafíos académicos y de adaptación universitaria.",
    actionRecommendations: [
      "Continuar con tus rutinas de estudio y descanso equilibradas.",
      "Participar en actividades recreativas, culturales y deportivas de la universidad.",
      "Consultar la biblioteca psicoeducativa para reforzar técnicas de autocuidado y pausas activas.",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },
  PHQ9_MILD: {
    id: "tpl-phq9-mild-v1",
    instrumentCode: "PHQ9",
    level: OrientationLevel.MILD,
    versionNumber: 1,
    summaryTitle: "Sintomatología depresiva leve",
    summaryCopy:
      "Se observan indicios de malestar emocional leve que pueden estar relacionados con la carga académica o adaptativa.",
    detailedExplanation:
      "Tus respuestas sugieren la presencia de algunos momentos de desánimo, fatiga o dificultad de concentración. Es frecuente experimentar estas sensaciones ante exigencias universitarias. Adoptar pausas activas y pautas de autocuidado puede ayudarte a recuperar el equilibrio.",
    actionRecommendations: [
      "Explorar las guías de respiración y descanso disponibles en la biblioteca psicoeducativa.",
      "Conversar con compañeros o personas de confianza sobre tus preocupaciones académicas.",
      "Considerar una visita preventiva al área de Bienestar Universitario para orientación temprana.",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },
  PHQ9_MODERATE: {
    id: "tpl-phq9-moderate-v1",
    instrumentCode: "PHQ9",
    level: OrientationLevel.MODERATE,
    versionNumber: 1,
    summaryTitle: "Sintomatología depresiva moderada",
    summaryCopy:
      "Se detecta un malestar emocional moderado que amerita acompañamiento y orientación preventiva.",
    detailedExplanation:
      "Las respuestas indican que el desánimo o la pérdida de interés están presentes con frecuencia en tu día a día, pudiendo influir en tu rendimiento académico y bienestar general. Te recomendamos una conversación orientativa con el equipo de psicología universitaria.",
    actionRecommendations: [
      "Agendar una cita orientativa preventiva en Bienestar Universitario.",
      "Revisar los módulos de gestión del estrés y estructuración del tiempo en la biblioteca.",
      "Mantener contacto cercano con tu red de apoyo familiar o de amistades de confianza.",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },
  PHQ9_HIGH: {
    id: "tpl-phq9-high-v1",
    instrumentCode: "PHQ9",
    level: OrientationLevel.HIGH,
    versionNumber: 1,
    summaryTitle: "Sintomatología depresiva moderadamente severa",
    summaryCopy:
      "El nivel de malestar socioemocional es elevado y se sugiere evaluación profesional prioritaria.",
    detailedExplanation:
      "Tus respuestas reflejan una carga emocional intensa que está afectando tus actividades cotidianas. Es importante no afrontar este momento en soledad y recibir acompañamiento psicológico presencial especializado.",
    actionRecommendations: [
      "Acudir de forma prioritaria al servicio de psicología de Bienestar Universitario.",
      "Generar una ficha orientativa voluntaria en la plataforma para facilitar tu atención en triaje.",
      "Llamar a la Línea 113 opción 5 del Ministerio de Salud (atención psicológica gratuita 24/7).",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },
  PHQ9_CRITICAL: {
    id: "tpl-phq9-critical-v1",
    instrumentCode: "PHQ9",
    level: OrientationLevel.CRITICAL,
    versionNumber: 1,
    summaryTitle: "Sintomatología depresiva severa",
    summaryCopy:
      "El puntaje indica una sobrecarga emocional severa que requiere atención profesional inmediata.",
    detailedExplanation:
      "Tus respuestas muestran un impacto significativo y continuado en tu estado de ánimo y bienestar integral. La universidad cuenta con profesionales dispuestos a escucharte y brindarte apoyo cercano de forma confidencial y respetuosa.",
    actionRecommendations: [
      "Acudir hoy mismo al servicio de psicología o Bienestar Universitario.",
      "Contactar a un familiar o amigo cercano de confianza para que te acompañe en este momento.",
      "Comunicarte de inmediato con la Línea 113 opción 5 (gratuita) o acudir al centro de salud más cercano.",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },

  // GAD-7 (Ansiedad orientativa)
  GAD7_MINIMAL: {
    id: "tpl-gad7-minimal-v1",
    instrumentCode: "GAD7",
    level: OrientationLevel.MINIMAL,
    versionNumber: 1,
    summaryTitle: "Nivel de ansiedad mínimo",
    summaryCopy:
      "Tus respuestas indican que tus niveles de tensión se encuentran dentro de rangos habituales.",
    detailedExplanation:
      "La ansiedad leve o transitoria es una reacción adaptativa natural que ayuda a prepararse para exámenes y retos universitarios. No se identifican señales de alarma en este momento.",
    actionRecommendations: [
      "Mantener técnicas saludables de organización del tiempo de estudio.",
      "Practicar pausas activas entre bloques de lectura prolongada.",
      "Consultar recursos de la biblioteca sobre relajación y respiración consciente.",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },
  GAD7_MILD: {
    id: "tpl-gad7-mild-v1",
    instrumentCode: "GAD7",
    level: OrientationLevel.MILD,
    versionNumber: 1,
    summaryTitle: "Nivel de ansiedad leve",
    summaryCopy:
      "Se observan momentos puntuales de tensión o preocupación académica.",
    detailedExplanation:
      "Experimentas algunas sensaciones de inquietud o dificultad para relajarte. Suele ocurrir en temporadas de exámenes o entregas de trabajos. Aplicar pausas de respiración y descanso te ayudará a mantener el control.",
    actionRecommendations: [
      "Practicar ejercicios breves de respiración diafragmática disponibles en la biblioteca.",
      "Organizar tu agenda académica estableciendo prioridades claras por materias.",
      "Hacer actividad física regular o caminatas al aire libre.",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },
  GAD7_MODERATE: {
    id: "tpl-gad7-moderate-v1",
    instrumentCode: "GAD7",
    level: OrientationLevel.MODERATE,
    versionNumber: 1,
    summaryTitle: "Nivel de ansiedad moderado",
    summaryCopy:
      "Se identifica una presencia frecuente de tensión y preocupación que amerita atención orientativa.",
    detailedExplanation:
      "Tus respuestas reflejan que la preocupación constante o la dificultad para relajarte están interfiriendo en tu concentración o descanso. Una sesión de orientación con psicología te proporcionará herramientas personalizadas.",
    actionRecommendations: [
      "Solicitar una cita de orientación preventiva en Bienestar Universitario.",
      "Revisar las pautas de manejo de rumiación y relajación muscular progresiva de la biblioteca.",
      "Evitar el consumo excesivo de café o estimulantes durante jornadas de estudio.",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },
  GAD7_CRITICAL: {
    id: "tpl-gad7-critical-v1",
    instrumentCode: "GAD7",
    level: OrientationLevel.CRITICAL,
    versionNumber: 1,
    summaryTitle: "Nivel de ansiedad severo",
    summaryCopy:
      "Se detecta un nivel elevado de ansiedad que requiere apoyo profesional especializado.",
    detailedExplanation:
      "La intensidad de las preocupaciones y la tensión física están afectando sensiblemente tu día a día y tu bienestar personal. Te recomendamos acercarte a los servicios universitarios para recibir pautas y acompañamiento directo.",
    actionRecommendations: [
      "Acudir de forma prioritaria al servicio de psicología de Bienestar Universitario.",
      "Comunicarte a la Línea 113 opción 5 del MINSA (atención psicológica gratuita 24 horas).",
      "Avisar a una persona de tu confianza para recibir apoyo en tus gestiones académicas.",
    ],
    disclaimer: CLINICAL_EVALUATION_DISCLAIMER,
  },
};

/**
 * Genera la explicación orientativa estructurada, empática y no patologizante a partir de plantillas versionadas.
 * RF-RULE-03: Explicabilidad sin tecnicismos ni diagnósticos definitivos.
 * RF-RULE-04: Plantillas versionadas.
 * HU-EVAL-05: Trazabilidad y auditoría.
 */
export function generateOrientationExplanation(
  input: GenerateExplanationInput,
): OrientationExplanationResult {
  const templateKey = `${input.instrumentCode}_${input.severityLevel}`;
  const template =
    input.customTemplate || CANONICAL_ORIENTATION_TEMPLATES[templateKey];

  if (!template) {
    throw new Error(
      `No se encontró una plantilla de orientación para el instrumento '${input.instrumentCode}' y nivel '${input.severityLevel}'.`,
    );
  }

  const isCriticalSignal = Boolean(input.criticalSignalDetected);
  const criticalItemScore = input.criticalItemScore ?? 0;

  let crisisGuidance: string | undefined = undefined;
  if (isCriticalSignal) {
    crisisGuidance =
      "⚠️ AVISO PRIORITARIO: Has indicado pensamientos vinculados a malestar intenso o autolesión. Tu bienestar y tu vida son lo más importante. Te solicitamos acudir de inmediato al consultorio de Bienestar Universitario UNSCH o comunicarte de forma gratuita y confidencial a la Línea 113 (opción 5) del MINSA, disponible las 24 horas todos los días.";
  }

  return {
    instrumentCode: input.instrumentCode,
    totalScore: input.totalScore,
    severityLevel: input.severityLevel,
    criticalSignalDetected: isCriticalSignal,
    criticalItemScore,
    templateVersion: template.versionNumber,
    title: template.summaryTitle,
    summaryCopy: template.summaryCopy,
    detailedExplanation: template.detailedExplanation,
    actionRecommendations: [...template.actionRecommendations],
    ...(crisisGuidance ? { crisisGuidance } : {}),
    disclaimer: template.disclaimer || CLINICAL_EVALUATION_DISCLAIMER,
    generatedAt: new Date().toISOString(),
  };
}
