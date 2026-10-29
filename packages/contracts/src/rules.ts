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
