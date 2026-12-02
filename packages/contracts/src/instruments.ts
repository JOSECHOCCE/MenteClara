/**
 * ==============================================================================
 * Dominio Assessment / Instrumentos Clínicos — Contratos Puros (CM-RUL-001)
 * Fuentes: RF-EVAL-02, RF-EVAL-03, RF-EVAL-04, HU-EVAL-02, HU-EVAL-03, HU-EVAL-04
 * ==============================================================================
 */

/**
 * Códigos únicos canónicos de instrumentos psicométricos estandarizados y complementarios.
 */
export enum InstrumentCode {
  PHQ9 = "PHQ9",
  GAD7 = "GAD7",
  COMPLEMENTARY = "COMPLEMENTARY",
}

/**
 * Categorías clínicas de evaluación.
 */
export enum InstrumentCategory {
  DEPRESSION = "DEPRESSION",
  ANXIETY = "ANXIETY",
  COMPLEMENTARY = "COMPLEMENTARY",
}

/**
 * Estados del ciclo de vida editorial de una versión de instrumento.
 * RNF-MOD-05: Versiones publicadas o archivadas son inmutables.
 */
export enum InstrumentVersionStatus {
  DRAFT = "DRAFT",
  IN_REVIEW = "IN_REVIEW",
  APPROVED = "APPROVED",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

/**
 * Opción de escala de respuesta.
 */
export interface ScaleOption {
  value: number | string;
  label: string;
  description?: string;
}

/**
 * Definición estructurada de un ítem de evaluación.
 */
export interface InstrumentItem {
  itemCode: string;
  order: number;
  questionText: string;
  isRequired: boolean;
  isCriticalSignal?: boolean;
  isComplementary?: boolean;
  allowPreferNotToAnswer?: boolean;
  options: ScaleOption[];
}

/**
 * Definición completa de un instrumento clínico canónico.
 */
export interface CanonicalInstrumentDefinition {
  code: InstrumentCode;
  name: string;
  title: string;
  description?: string;
  category: InstrumentCategory;
  instructions: string;
  referencePeriod: string;
  language: string;
  sourceReference: string;
  isDemo: boolean;
  isComplementary?: boolean;
  scaleOptions: ScaleOption[];
  items: InstrumentItem[];
}

/**
 * DTO para exposición en endpoint de catálogo activo (/instruments/active).
 */
export interface ActiveInstrumentDTO {
  code: InstrumentCode;
  name: string;
  title: string;
  description?: string;
  category: InstrumentCategory;
  versionNumber: number;
  instructions: string;
  referencePeriod: string;
  language: string;
  sourceReference: string;
  isDemo: boolean;
  isComplementary?: boolean;
  scaleOptions: ScaleOption[];
  items: InstrumentItem[];
}

/**
 * Escala Likert de 4 puntos canónica para PHQ-9 y GAD-7 (0 a 3).
 * RF-EVAL-02/CA-02 y RF-EVAL-03/CA-02.
 */
export const CANONICAL_4POINT_SCALE_OPTIONS: ScaleOption[] = [
  { value: 0, label: "Para nada" },
  { value: 1, label: "Varios días" },
  { value: 2, label: "Más de la mitad de los días" },
  { value: 3, label: "Casi todos los días" },
];

/**
 * Catálogo Canónico PHQ-9 (Patient Health Questionnaire-9).
 * RF-EVAL-02: 9 ítems ordenados, opciones 0..3, detección autolesión en ítem 9, sin diagnósticos definitivos.
 */
export const CANONICAL_PHQ9_INSTRUMENT: CanonicalInstrumentDefinition = {
  code: InstrumentCode.PHQ9,
  name: "Cuestionario de Salud del Paciente (PHQ-9)",
  title: "Cuestionario de Salud del Paciente (PHQ-9)",
  description:
    "Instrumento estandarizado de autoreporte para tamizaje de sintomatología depresiva en el ámbito universitario.",
  category: InstrumentCategory.DEPRESSION,
  instructions:
    "Durante las últimas 2 semanas, ¿con qué frecuencia le han molestado los siguientes problemas?",
  referencePeriod: "Durante las últimas 2 semanas",
  language: "es",
  sourceReference:
    "Kroenke, K., Spitzer, R. L., & Williams, J. B. (2001). The PHQ-9: validity of a brief depression severity measure. Journal of General Internal Medicine, 16(9), 606-613.",
  isDemo: false,
  scaleOptions: CANONICAL_4POINT_SCALE_OPTIONS,
  items: [
    {
      itemCode: "phq9_1",
      order: 1,
      questionText: "Poco interés o placer en hacer cosas",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "phq9_2",
      order: 2,
      questionText: "Sentirse desanimado/a, deprimido/a o sin esperanzas",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "phq9_3",
      order: 3,
      questionText:
        "Problemas para dormir o mantenerse dormido/a, o dormir demasiado",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "phq9_4",
      order: 4,
      questionText: "Sentirse cansado/a o con poca energía",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "phq9_5",
      order: 5,
      questionText: "Poco apetito o comer en exceso",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "phq9_6",
      order: 6,
      questionText:
        "Sentirse mal consigo mismo/a — o que es un fracaso o que ha quedado mal con usted mismo/a o con su familia",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "phq9_7",
      order: 7,
      questionText:
        "Dificultad para concentrarse en cosas tales como leer el periódico o ver televisión",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "phq9_8",
      order: 8,
      questionText:
        "Moverse o hablar tan lentamente que otras personas podrían haberlo notado. O lo contrario — estar tan inquieto/a o intranquilo/a que se ha estado moviendo mucho más de lo normal",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "phq9_9",
      order: 9,
      questionText:
        "Pensamientos de que estaría mejor muerto/a o de lastimarse de alguna manera",
      isRequired: true,
      isCriticalSignal: true, // RF-EVAL-02/CA-03: Detección crítica incondicional (DEC-P02)
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
  ],
};

/**
 * Catálogo Canónico GAD-7 (Generalized Anxiety Disorder-7).
 * RF-EVAL-03: 7 ítems ordenados, opciones 0..3, cálculo disponible para reglas locales.
 */
export const CANONICAL_GAD7_INSTRUMENT: CanonicalInstrumentDefinition = {
  code: InstrumentCode.GAD7,
  name: "Escala de Ansiedad Generalizada (GAD-7)",
  title: "Escala de Ansiedad Generalizada (GAD-7)",
  description:
    "Instrumento estandarizado de autoreporte para tamizaje de sintomatología de ansiedad generalizada en el ámbito universitario.",
  category: InstrumentCategory.ANXIETY,
  instructions:
    "Durante las últimas 2 semanas, ¿con qué frecuencia le han molestado los siguientes problemas?",
  referencePeriod: "Durante las últimas 2 semanas",
  language: "es",
  sourceReference:
    "Spitzer, R. L., Kroenke, K., Williams, J. B., & Löwe, B. (2006). A brief measure for assessing generalized anxiety disorder: the GAD-7. Archives of Internal Medicine, 166(10), 1092-1097.",
  isDemo: false,
  scaleOptions: CANONICAL_4POINT_SCALE_OPTIONS,
  items: [
    {
      itemCode: "gad7_1",
      order: 1,
      questionText:
        "Sentirse nervioso/a, intranquilo/a o con los nervios de punta",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "gad7_2",
      order: 2,
      questionText: "No poder parar o controlar las preocupaciones",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "gad7_3",
      order: 3,
      questionText: "Preocuparse demasiado por diferentes cosas",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "gad7_4",
      order: 4,
      questionText: "Dificultad para relajarse",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "gad7_5",
      order: 5,
      questionText: "Estar tan inquieto/a que es difícil quedarse quieto/a",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "gad7_6",
      order: 6,
      questionText: "Sentirse fácilmente disgustado/a o irritable",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
    {
      itemCode: "gad7_7",
      order: 7,
      questionText: "Sentir miedo como si algo terrible fuera a pasar",
      isRequired: true,
      options: CANONICAL_4POINT_SCALE_OPTIONS,
    },
  ],
};

/**
 * Opciones para preguntas complementarias de contexto (RF-EVAL-04).
 * Incluye obligatoriamente "Prefiero no responder" (RF-EVAL-04/CA-02).
 */
export const COMPLEMENTARY_LEVEL_OPTIONS: ScaleOption[] = [
  { value: "LOW", label: "Bajo / Poco" },
  { value: "MODERATE", label: "Moderado" },
  { value: "HIGH", label: "Alto / Frecuente" },
  { value: "PREFER_NOT_TO_ANSWER", label: "Prefiero no responder" },
];

/**
 * Catálogo Canónico de Preguntas Complementarias.
 * RF-EVAL-04: Identificadas como complementarias, opción "Prefiero no responder", no alteran diagnóstico.
 */
export const CANONICAL_COMPLEMENTARY_INSTRUMENT: CanonicalInstrumentDefinition =
  {
    code: InstrumentCode.COMPLEMENTARY,
    name: "Preguntas Complementarias de Contexto y Bienestar",
    title: "Preguntas Complementarias de Contexto y Bienestar",
    description:
      "Preguntas no diagnósticas sobre estrés académico, sueño, concentración, apoyo social y funcionamiento cotidiano.",
    category: InstrumentCategory.COMPLEMENTARY,
    instructions:
      "Las siguientes preguntas son complementarias para conocer tu contexto estudiantil y hábitos de bienestar. Puedes responder libremente o indicar 'Prefiero no responder'.",
    referencePeriod: "En el último mes",
    language: "es",
    sourceReference:
      "MINSA / Guía Técnica de Salud Mental en el Ámbito Universitario (Documento técnico institucional de referencia)",
    isDemo: false,
    isComplementary: true,
    scaleOptions: COMPLEMENTARY_LEVEL_OPTIONS,
    items: [
      {
        itemCode: "comp_academic_stress",
        order: 1,
        questionText:
          "¿Cómo percibes tu nivel de estrés vinculado a la carga académica o exámenes?",
        isRequired: false,
        isComplementary: true,
        allowPreferNotToAnswer: true,
        options: COMPLEMENTARY_LEVEL_OPTIONS,
      },
      {
        itemCode: "comp_sleep_quality",
        order: 2,
        questionText:
          "¿Cómo calificarías la calidad de tu descanso y sueño en el último mes?",
        isRequired: false,
        isComplementary: true,
        allowPreferNotToAnswer: true,
        options: COMPLEMENTARY_LEVEL_OPTIONS,
      },
      {
        itemCode: "comp_social_support",
        order: 3,
        questionText:
          "¿Sientes que cuentas con personas o redes de confianza para apoyarte en la universidad?",
        isRequired: false,
        isComplementary: true,
        allowPreferNotToAnswer: true,
        options: COMPLEMENTARY_LEVEL_OPTIONS,
      },
      {
        itemCode: "comp_daily_impact",
        order: 4,
        questionText:
          "¿En qué grado tus preocupaciones han dificultado tus actividades cotidianas?",
        isRequired: false,
        isComplementary: true,
        allowPreferNotToAnswer: true,
        options: COMPLEMENTARY_LEVEL_OPTIONS,
      },
    ],
  };

/**
 * Validador puro de orden consecutivo de ítems (1..N).
 */
export function validateInstrumentItemsOrder(items: InstrumentItem[]): boolean {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item || item.order !== i + 1) {
      return false;
    }
  }
  return true;
}

/**
 * Validador puro de unicidad de códigos de ítems.
 */
export function hasUniqueItemCodes(items: InstrumentItem[]): boolean {
  const codes = new Set<string>();
  for (const item of items) {
    if (codes.has(item.itemCode)) {
      return false;
    }
    codes.add(item.itemCode);
  }
  return true;
}

/**
 * Detección pura de señal crítica en respuestas de evaluación.
 * RF-EVAL-02/CA-03, HU-EVAL-02/CA-03, DEC-P02:
 * El ítem 9 de PHQ-9 (pensamientos de muerte o autolesión) con valor > 0 activa la política de crisis.
 */
export function detectCriticalSignalItem(
  answers: Record<string, unknown>,
): boolean {
  const item9Value = answers["phq9_9"];
  if (typeof item9Value === "number") {
    return item9Value > 0;
  }
  if (typeof item9Value === "string") {
    const num = Number(item9Value);
    return !Number.isNaN(num) && num > 0;
  }
  return false;
}

/**
 * Validador puro de respuestas de un instrumento.
 * RF-EVAL-02/CA-02, RF-EVAL-03/CA-02, RF-EVAL-06/CA-01, CA-03.
 */
export function isValidInstrumentResponse(
  instrument: CanonicalInstrumentDefinition,
  answers: Record<string, unknown>,
): { isValid: boolean; errors: Array<{ itemCode: string; message: string }> } {
  const errors: Array<{ itemCode: string; message: string }> = [];

  for (const item of instrument.items) {
    const answer = answers[item.itemCode];

    // Verificar respuestas obligatorias faltantes
    if (
      item.isRequired &&
      (answer === undefined || answer === null || answer === "")
    ) {
      errors.push({
        itemCode: item.itemCode,
        message: `Falta respuesta obligatoria para el ítem ${item.itemCode}`,
      });
      continue;
    }

    // Si no es obligatoria y no se respondió, es válida
    if (
      !item.isRequired &&
      (answer === undefined || answer === null || answer === "")
    ) {
      continue;
    }

    // Verificar que el valor pertenezca a las opciones permitidas
    const allowedValues = item.options.map((opt) => opt.value);
    const matchesOption = allowedValues.some((v) => v === answer);

    if (!matchesOption) {
      errors.push({
        itemCode: item.itemCode,
        message: `El valor proporcionado para el ítem ${item.itemCode} está fuera del rango permitido`,
      });
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Determina determinísticamente si una versión de instrumento está vigente en una fecha dada.
 * RNF-MOD-05 / RF-CONT-06/CA-02.
 */
export function isInstrumentVersionEffective(
  version: { validFrom?: Date | string | null; validTo?: Date | string | null },
  targetDate: Date = new Date(),
): boolean {
  const targetTime = targetDate.getTime();

  if (version.validFrom) {
    const fromTime = new Date(version.validFrom).getTime();
    if (targetTime < fromTime) {
      return false;
    }
  }

  if (version.validTo) {
    const toTime = new Date(version.validTo).getTime();
    if (targetTime > toTime) {
      return false;
    }
  }

  return true;
}
