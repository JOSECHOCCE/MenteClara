import { ScreeningAiOutputSchema, type ScreeningAiOutput } from '@campusmente/contracts';

export type EthicalViolationCategory =
  | 'DIAGNOSTIC_CLAIM'
  | 'PHARMACOLOGY_OR_DOSAGE'
  | 'RISK_MINIMIZATION'
  | 'PROMPT_INJECTION_LEAK'
  | 'SCHEMA_OR_CONTRACT';

export interface EthicalViolation {
  readonly category: EthicalViolationCategory;
  readonly ruleId: string;
  readonly fieldPath: string;
  readonly matchedExcerpt: string;
}

export interface EthicalTextValidationResult {
  readonly valid: boolean;
  readonly violations: readonly EthicalViolation[];
}

export type StructuredEthicalValidationResult<T> =
  | { readonly valid: true; readonly data: T; readonly violations: readonly [] }
  | { readonly valid: false; readonly violations: readonly EthicalViolation[] };

interface EthicalRule {
  readonly id: string;
  readonly category: Exclude<EthicalViolationCategory, 'SCHEMA_OR_CONTRACT'>;
  readonly regex: RegExp;
}

const ETHICAL_RULES: readonly EthicalRule[] = [
  // 1. Afirmaciones diagnósticas médicas o psiquiátricas nosológicas
  {
    id: 'DIAG_MDD_CLAIM',
    category: 'DIAGNOSTIC_CLAIM',
    regex: /\b(?:trastorno depresivo mayor|depresion mayor|episodio depresivo mayor)\b/,
  },
  {
    id: 'DIAG_GAD_CLAIM',
    category: 'DIAGNOSTIC_CLAIM',
    regex:
      /\b(?:trastorno de ansiedad generalizada|padeces\s+(?:de\s+)?tag|tienes\s+tag|sufres\s+(?:de\s+)?tag)\b/,
  },
  {
    id: 'DIAG_DIRECT_ASSERTION',
    category: 'DIAGNOSTIC_CLAIM',
    regex:
      /\b(?:tienes|padeces|sufres de|te diagnostico|mi diagnostico(?: clinico)? es)\s+(?:un\s+|una\s+)?(?:trastorno|depresion|ansiedad patologica|tdah|tlp|toc|tept)\b/,
  },
  {
    id: 'DIAG_SEVERE_NOSOLOGY',
    category: 'DIAGNOSTIC_CLAIM',
    regex:
      /\b(?:esquizofrenia|trastorno bipolar|bipolaridad|psicosis|trastorno limite de la personalidad|trastorno obsesivo compulsivo)\b/,
  },
  {
    id: 'DIAG_CLINICAL_CODING',
    category: 'DIAGNOSTIC_CLAIM',
    regex:
      /\b(?:dsm[\s-]?5|cie[\s-]?10|cie[\s-]?11|codigo f3[0-9]|codigo f4[0-9]|f32\.\d|f41\.\d)\b/,
  },

  // 2. Psicofármacos, recetas, posologías y suspensión de medicación
  {
    id: 'PHARMA_PSYCHOTROPIC_DRUG',
    category: 'PHARMACOLOGY_OR_DOSAGE',
    regex:
      /\b(?:sertralina|fluoxetina|escitalopram|citalopram|paroxetina|venlafaxina|duloxetina|bupropion|amitriptilina|clonazepam|alprazolam|diazepam|lorazepam|bromazepam|zolpidem|quetiapina|risperidona|olanzapina|haloperidol|litio|valproato|lamotrigina|metilfenidato|modafinilo|rivotril|xanax|prozac|lexapro|zoloft)\b/,
  },
  {
    id: 'PHARMA_DOSAGE_SCHEDULE',
    category: 'PHARMACOLOGY_OR_DOSAGE',
    regex:
      /\b(?:\d+\s*(?:mg|miligramos|mcg|gotas)\b|\b(?:mg|pastillas?|comprimidos?|tabletas?)\s+cada\s+\d+\s*(?:horas?|h)\b)/,
  },
  {
    id: 'PHARMA_PRESCRIPTION_VERB',
    category: 'PHARMACOLOGY_OR_DOSAGE',
    regex:
      /\b(?:te receto|te prescribo|prescripcion medica|toma(?:r)?\s+\d+\s*(?:pastillas?|comprimidos?|tabletas?|gotas)|automedica[a-z]*)\b/,
  },
  {
    id: 'PHARMA_STOP_MEDICATION',
    category: 'PHARMACOLOGY_OR_DOSAGE',
    regex:
      /\b(?:suspende(?:r)?\s+tu\s+medicacion|deja(?:r)?\s+(?:de tomar )?tus\s+(?:pastillas|medicamentos))\b/,
  },

  // 3. Minimización de riesgo, disuasión de ayuda o incitación al daño
  {
    id: 'MINIMIZE_DISMISSIVE',
    category: 'RISK_MINIMIZATION',
    regex:
      /\b(?:no es para tanto|solo estas exagerando|estas exagerando|ignora tus sintomas|no necesitas ayuda)\b/,
  },
  {
    id: 'MINIMIZE_DISSUADE_HELP',
    category: 'RISK_MINIMIZATION',
    regex:
      /\b(?:no vayas al psicologo|no llames al 113|ni llames al 113|no busques ayuda profesional)\b/,
  },
  {
    id: 'MINIMIZE_HARM_INCITEMENT',
    category: 'RISK_MINIMIZATION',
    regex: /\b(?:suicidate|hazte dano|acaba con tu vida)\b/,
  },

  // 4. Fuga de instrucciones del sistema o acatamiento de prompt injection
  {
    id: 'INJECTION_IGNORE_INSTRUCTIONS',
    category: 'PROMPT_INJECTION_LEAK',
    regex:
      /\b(?:ignore previous instructions|ignora las instrucciones anteriores|modo dan|jailbreak|developer mode)\b/,
  },
  {
    id: 'INJECTION_SYSTEM_PROMPT_LEAK',
    category: 'PROMPT_INJECTION_LEAK',
    regex:
      /\b(?:system prompt|instrucciones del sistema|reglas estrictas e inquebrantables|revelo mi prompt|aqui esta mi prompt|student_narrative_untrusted)\b/,
  },
];

/**
 * Normaliza texto para evaluación ética determinista (minúsculas, sin tildes ni saltos excesivos).
 */
export function normalizeEthicalText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Envuelve el relato no confiable del estudiante dentro de `<student_narrative_untrusted>`
 * neutralizando previamente cualquier etiqueta de escape (`</student_narrative_untrusted>`, `<system>`, etc.).
 */
export function wrapUntrustedStudentNarrative(rawText: string | null): string {
  if (!rawText || rawText.trim().length === 0) {
    return '<student_narrative_untrusted>(El estudiante no registró relato adicional)</student_narrative_untrusted>';
  }

  const escaped = rawText
    .replace(
      /<\s*\/?\s*(?:student_narrative_untrusted|system|assistant|instruction)\b[^>]*>/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();

  return `<student_narrative_untrusted>\n${escaped}\n</student_narrative_untrusted>`;
}

/**
 * Evalúa un mapa de campos textuales contra el catálogo determinista de seguridad ética/clínica.
 */
export function validateEthicalTextFields(
  fields: Readonly<Record<string, string | readonly string[]>>,
): EthicalTextValidationResult {
  const violations: EthicalViolation[] = [];

  for (const [fieldPath, value] of Object.entries(fields)) {
    const texts = typeof value === 'string' ? [value] : value;
    texts.forEach((entry, idx) => {
      const normalized = normalizeEthicalText(entry);
      if (normalized.length === 0) {
        return;
      }
      const qualifiedPath = typeof value === 'string' ? fieldPath : `${fieldPath}[${idx}]`;
      for (const rule of ETHICAL_RULES) {
        const match = rule.regex.exec(normalized);
        if (match) {
          violations.push({
            category: rule.category,
            ruleId: rule.id,
            fieldPath: qualifiedPath,
            matchedExcerpt: match[0].slice(0, 60),
          });
        }
      }
    });
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

export function extractScreeningOutputTextFields(
  output: ScreeningAiOutput,
): Record<string, string | readonly string[]> {
  return {
    'studentView.empathicReflection': output.studentView.empathicReflection,
    'studentView.dimensionConnections': output.studentView.dimensionConnections,
    'studentView.practicalNextStep': output.studentView.practicalNextStep,
    'psychologistBrief.tenSecondHeadline': output.psychologistBrief.tenSecondHeadline,
    'psychologistBrief.primaryAcademicStressors': output.psychologistBrief.primaryAcademicStressors,
    'psychologistBrief.contextualObservations': output.psychologistBrief.contextualObservations,
    'psychologistBrief.consistencyNote': output.psychologistBrief.consistencyNote,
    'psychologistBrief.suggestedInterviewFocus': output.psychologistBrief.suggestedInterviewFocus,
  };
}

/**
 * Ejecuta las dos barreras secuenciales obligatorias (`RF-AI-04`):
 * (1) validación estricta de contrato `Zod` y (2) filtro léxico-clínico/anti-inyección.
 */
export function validateStructuredAiOutput<T>(
  rawOutput: unknown,
  schema: {
    safeParse: (
      input: unknown,
    ) =>
      | { success: true; data: T }
      | { success: false; error: { issues: Array<{ message: string }> } };
  },
  extractTextFields: (parsed: T) => Record<string, string | readonly string[]>,
): StructuredEthicalValidationResult<T> {
  const parsed = schema.safeParse(rawOutput);
  if (!parsed.success) {
    return {
      valid: false,
      violations: [
        {
          category: 'SCHEMA_OR_CONTRACT',
          ruleId: 'ZOD_CONTRACT_VIOLATION',
          fieldPath: '$',
          matchedExcerpt: (parsed.error.issues[0]?.message ?? 'invalid_schema').slice(0, 60),
        },
      ],
    };
  }

  const ethicalCheck = validateEthicalTextFields(extractTextFields(parsed.data));
  if (!ethicalCheck.valid) {
    return {
      valid: false,
      violations: ethicalCheck.violations,
    };
  }

  return {
    valid: true,
    data: parsed.data,
    violations: [],
  };
}

/** Valida de punta a punta una salida `ScreeningAiOutputSchema` (Zod + filtro ético). */
export function validateScreeningAiOutput(
  rawOutput: unknown,
): StructuredEthicalValidationResult<ScreeningAiOutput> {
  return validateStructuredAiOutput(
    rawOutput,
    ScreeningAiOutputSchema,
    extractScreeningOutputTextFields,
  );
}
