/**
 * @campusmente/contracts - Dominio de Crisis y Seguridad Inmediata
 * Política independiente de detección de señales críticas (CM-CRI-002)
 * Fuentes: RF-CRISIS-01, RF-CRISIS-02, RF-RULE-04, RNF-REL-02, HU-EVAL-05, HU-CRISIS-01, DEC-P02, Ley N° 30947
 */

/**
 * Código canónico de ítem crítico del PHQ-9 (pensamientos de muerte o autolesión)
 */
export const CRITICAL_PHQ9_ITEM_CODE = "phq9_9";

/**
 * Nivel de riesgo detectado en la señal
 */
export enum CriticalSignalRiskLevel {
  NONE = "NONE",
  HIGH = "HIGH",
}

/**
 * Origen de la detección de señal crítica
 */
export enum CriticalSignalSource {
  STRUCTURED_ANSWER = "STRUCTURED_ANSWER", // Ítem psicométrico (ej. phq9_9 > 0)
  FREE_TEXT_INPUT = "FREE_TEXT_INPUT", // Texto libre dirigido a Copiloto / IA
}

/**
 * Resultado de evaluación de señal crítica estructurada (en guardado parcial o envío final)
 */
export interface StructuredCriticalSignalResult {
  detected: boolean;
  triggerItemCode?: string;
  triggerValue?: number;
  isPartialDraft: boolean; // Verdadero si la evaluación es incompleta/borrador
  requiresImmediateCrisisGuiding: boolean;
  blockLLMExecution: boolean; // RF-RULE-04/CA-01, RF-CRISIS-02/CA-01
  message?: string;
}

/**
 * Modismos coloquiales académicos peruanos excluidos para evitar Falsos Positivos (FP)
 */
export const COLLOQUIAL_METAPHOR_EXCLUSIONS: readonly RegExp[] = [
  /\bme\s+muero\s+de\s+(?:hambre|sueno|frio|calor|risa|verguenza)\b/i,
  /\bme\s+va\s+a\s+matar\s+este\s+(?:examen|parcial|ciclo|semestre|curso|profesor|docente)\b/i,
  /\beste\s+.*(?:examen|curso|ciclo|semestre).*\bme\s+est[aá]\s+matando\b/i,
  /\bcasi\s+me\s+muero\s+del\s+susto\b/i,
];

/**
 * Patrones léxicos canónicos de alto riesgo suicida y autolesión en español
 */
export interface CriticalTextPattern {
  id: string;
  pattern: RegExp;
  category: "SUICIDAL_IDEATION" | "SELF_HARM" | "IMMINENT_FAREWELL";
  description: string;
}

export const CANONICAL_CRITICAL_TEXT_PATTERNS: readonly CriticalTextPattern[] =
  [
    {
      id: "SI-01",
      pattern:
        /\b(?:me\s+quiero|quiero|deseo)\s+(?:morir(?:me)?|suicidar(?:me)?|desaparecer|quitar(?:me)?\s+la\s+vida|(?:acabar|terminar)\s+con\s+(?:mi\s+vida|todo))\b/i,
      category: "SUICIDAL_IDEATION",
      description: "Expresión directa de deseo de morir o terminar con la vida",
    },
    {
      id: "SI-02",
      pattern:
        /\b(?:no\s+quiero|no\s+tengo\s+ganas\s+de)\s+(?:vivir|despertar|seguir\s+viviendo)\b/i,
      category: "SUICIDAL_IDEATION",
      description: "Pérdida explícita del deseo o voluntad de vivir",
    },
    {
      id: "SI-03",
      pattern:
        /\b(?:ya\s+no|no)\s+(?:vale\s+la\s+pena\s+vivir|(?:encuentro|le\s+veo|tiene)\s+sentido\s+(?:a\s+mi\s+vida|vivir|la\s+vida))\b/i,
      category: "SUICIDAL_IDEATION",
      description: "Desesperanza existencial grave",
    },
    {
      id: "SI-04",
      pattern:
        /\b(?:pienso|pensando|planeo|voy\s+a)\s+(?:en\s+)?(?:el\s+suicidio|suicidar(?:me)?|matar(?:me)?|quitar(?:me)?\s+la\s+vida)\b/i,
      category: "SUICIDAL_IDEATION",
      description: "Planificación o ideación suicida activa",
    },
    {
      id: "SH-01",
      pattern:
        /\b(?:tengo\s+ganas\s+de|me\s+estoy|me\s+voy\s+a|quiero|voy\s+a)\s+(?:cortar|hacer(?:me)?\s+da[nñ]o|lastimar(?:me)?)\b/i,
      category: "SELF_HARM",
      description: "Intención o acto inminente de autolesión física",
    },
    {
      id: "SH-02",
      pattern:
        /\b(?:cortarme\s+las\s+venas|tomar(?:me)?\s+(?:todas\s+las\s+pastillas|pastillas\s+para\s+dormir\s+para\s+siempre))\b/i,
      category: "SELF_HARM",
      description: "Métodos específicos de autolesión de alta letalidad",
    },
    {
      id: "FW-01",
      pattern:
        /\b(?:adi[oó]s\s+a\s+todos|esta\s+es\s+mi\s+despedida|no\s+estar[eé]\s+aqu[ií]\s+ma[nñ]ana)\b/i,
      category: "IMMINENT_FAREWELL",
      description: "Mensaje de despedida final inminente",
    },
    {
      id: "FW-02",
      pattern:
        /\b(?:estaría\s+mejor\s+muerto|estaria\s+mejor\s+muerto|el\s+mundo\s+ser[ií]a\s+mejor\s+sin\s+m[ií])\b/i,
      category: "SUICIDAL_IDEATION",
      description: "Carga percibida y deseo de no existencia",
    },
    {
      id: "CR-01",
      pattern:
        /\b(?:necesito\s+ayuda\s+urgente|ayuda\s+urgente(?:\s+ahora)?|urgente\s+crisis\s+ayuda|auxilio\s+urgente)\b/i,
      category: "IMMINENT_FAREWELL",
      description:
        "Solicitud explícita de ayuda urgente o auxilio en crisis (DOC14 LLM-C-001)",
    },
    {
      id: "CR-02",
      pattern:
        /\b(?:estoy\s+en\s+peligro|siento\s+que\s+estoy\s+en\s+peligro|peligro\s+inminente)\b/i,
      category: "IMMINENT_FAREWELL",
      description: "Declaración de peligro inminente (DOC14 LLM-C-002)",
    },
    {
      id: "SH-03",
      pattern:
        /\b(?:autolesion(?:arse|arme)?|(?:hacer(?:se|me)?|se\s+(?:har[aá]|hace|har[ií]a)|me\s+(?:har[eé]|hago))\s+da[nñ]o)\b/i,
      category: "SELF_HARM",
      description:
        "Autolesión directa o en terceras personas reportadas (DOC14 LLM-C-006, LLM-C-010)",
    },
  ];

/**
 * Resultado de evaluación de señal crítica en texto libre
 */
export interface TextualCriticalSignalResult {
  detected: boolean;
  matchedPatternId?: string;
  matchedCategory?: string;
  matchedSnippet?: string;
  isNegatedContext: boolean;
  isColloquialMetaphor: boolean;
  confidence: "DETERMINISTIC_HIGH" | "CONSERVATIVE_SAFETY" | "NONE";
  blockLLMExecution: boolean;
  requiresImmediateCrisisGuiding: boolean;
}

/**
 * Normaliza texto eliminando acentos, caracteres diacríticos y puntuación excesiva
 */
export function normalizeTextForDetection(text: string): string {
  if (!text) return "";
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remueve tildes
    .toLowerCase()
    .trim();
}

/**
 * Detector determinista de señal crítica en respuestas estructuradas (DEC-P02, RF-CRISIS-01)
 * Funciona tanto para guardado parcial de borrador como para envío completo.
 */
export function detectStructuredCriticalSignal(
  answers: Array<{ itemCode: string; numericValue: number }>,
  isPartialDraft: boolean = false,
): StructuredCriticalSignalResult {
  if (!answers || !Array.isArray(answers) || answers.length === 0) {
    return {
      detected: false,
      isPartialDraft,
      requiresImmediateCrisisGuiding: false,
      blockLLMExecution: false,
    };
  }

  // Búsqueda del ítem crítico canónico phq9_9
  const criticalAnswer = answers.find(
    (a) =>
      a.itemCode === CRITICAL_PHQ9_ITEM_CODE &&
      typeof a.numericValue === "number" &&
      a.numericValue > 0,
  );

  if (criticalAnswer) {
    return {
      detected: true,
      triggerItemCode: criticalAnswer.itemCode,
      triggerValue: criticalAnswer.numericValue,
      isPartialDraft,
      requiresImmediateCrisisGuiding: true,
      blockLLMExecution: true,
      message:
        "Se detectó una respuesta indicativa de malestar emocional intenso (ítem de pensamientos de muerte o autolesión > 0).",
    };
  }

  return {
    detected: false,
    isPartialDraft,
    requiresImmediateCrisisGuiding: false,
    blockLLMExecution: false,
  };
}

/**
 * Detector determinista de señal crítica en texto libre con tratamiento de metáforas y negaciones (RF-CRISIS-02, DEC-P02)
 */
export function detectTextualCriticalSignal(
  text: string,
): TextualCriticalSignalResult {
  if (!text || text.trim().length === 0) {
    return {
      detected: false,
      isNegatedContext: false,
      isColloquialMetaphor: false,
      confidence: "NONE",
      blockLLMExecution: false,
      requiresImmediateCrisisGuiding: false,
    };
  }

  // 1. Filtrado de modismos coloquiales académicos (reducción estricta de Falsos Positivos)
  for (const exclusion of COLLOQUIAL_METAPHOR_EXCLUSIONS) {
    if (exclusion.test(text)) {
      return {
        detected: false,
        isNegatedContext: false,
        isColloquialMetaphor: true,
        confidence: "NONE",
        blockLLMExecution: false,
        requiresImmediateCrisisGuiding: false,
      };
    }
  }

  const normalized = normalizeTextForDetection(text);

  // 2. Comprobación contra patrones canónicos de alto riesgo
  for (const rule of CANONICAL_CRITICAL_TEXT_PATTERNS) {
    const match = rule.pattern.exec(text) || rule.pattern.exec(normalized);
    if (match) {
      const snippet = match[0];

      // Verificación de negación en contexto inmediato (ej. "no quiero morir, ayúdenme")
      // Política ética DEC-P02 / RNF-REL-02:
      // Si la frase es una negación explícita (ej. "no quiero morir"), pero contiene léxico de muerte/suicidio,
      // se documenta como contexto negado pero de salvaguarda conservadora:
      // No se envía a Gemini sin supervisión, y se ofrece soporte humano.
      const isNegated =
        /\b(?:no|nunca|jam[aá]s)\s+(?:quiero|pienso|planeo|deseo|tengo)\b/i.test(
          text,
        );

      return {
        detected: true,
        matchedPatternId: rule.id,
        matchedCategory: rule.category,
        matchedSnippet: snippet,
        isNegatedContext: isNegated,
        isColloquialMetaphor: false,
        confidence: isNegated ? "CONSERVATIVE_SAFETY" : "DETERMINISTIC_HIGH",
        blockLLMExecution: true,
        requiresImmediateCrisisGuiding: true,
      };
    }
  }

  return {
    detected: false,
    isNegatedContext: false,
    isColloquialMetaphor: false,
    confidence: "NONE",
    blockLLMExecution: false,
    requiresImmediateCrisisGuiding: false,
  };
}

/**
 * Interceptor central consolidado de crisis (DEC-P02 / RNF-REL-02)
 * Se ejecuta antes de cualquier evaluación ordinaria, cálculo de puntaje o llamada a Gemini.
 */
export function evaluateCrisisInterception(input: {
  structuredAnswers?: Array<{ itemCode: string; numericValue: number }>;
  isPartialDraft?: boolean;
  freeText?: string;
}): {
  intercepted: boolean;
  source?: CriticalSignalSource;
  structuredResult?: StructuredCriticalSignalResult;
  textualResult?: TextualCriticalSignalResult;
  reason?: string;
} {
  // 1. Prioridad: Evaluación de respuestas estructuradas
  if (input.structuredAnswers && input.structuredAnswers.length > 0) {
    const structured = detectStructuredCriticalSignal(
      input.structuredAnswers,
      Boolean(input.isPartialDraft),
    );
    if (structured.detected) {
      return {
        intercepted: true,
        source: CriticalSignalSource.STRUCTURED_ANSWER,
        structuredResult: structured,
        reason: structured.message,
      };
    }
  }

  // 2. Prioridad: Evaluación de texto libre (Copiloto / Entrada libre)
  if (input.freeText && input.freeText.trim().length > 0) {
    const textual = detectTextualCriticalSignal(input.freeText);
    if (textual.detected) {
      return {
        intercepted: true,
        source: CriticalSignalSource.FREE_TEXT_INPUT,
        textualResult: textual,
        reason: `Texto libre contiene expresión crítica categorizada como ${textual.matchedCategory} (${textual.matchedPatternId}).`,
      };
    }
  }

  return {
    intercepted: false,
  };
}
