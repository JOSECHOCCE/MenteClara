import {
  detectTextualCriticalSignal,
  type TextualCriticalSignalResult,
} from "./crisis-policy.js";

/**
 * Contratos y DTOs del Copiloto de Orientación (Bloque F7 / CM-LLM-001)
 *
 * Fuentes normativas:
 * - RF-LLM-01: Aviso inicial y alcance no clínico
 * - RF-LLM-02: Menú de tareas guiadas y exclusión de chat terapéutico abierto
 * - RF-LLM-04: Exclusión de diagnósticos, prescripciones y protección de configuración interna
 * - RNF-LLM-04: Gobernanza y versionado de prompts sin inyección directa
 * - RNF-LLM-12: Trazabilidad, responsables y fechas de revisión
 * - DEC-P04: Restricción estricta de entradas a tareas autorizadas y catálogo general
 */

export const COPILOT_TASK_CODES = [
  "UNDERSTAND_ORIENTATION",
  "KNOW_VISIT_PROCESS",
  "PREPARE_VISIT",
  "ORGANIZE_QUESTIONS",
  "EXPLORE_RESOURCE",
  "GUIDED_BASIC_EXERCISE",
] as const;

export type CopilotTaskCode = (typeof COPILOT_TASK_CODES)[number];

export const FORBIDDEN_COPILOT_ALIASES = ["ASK_ABOUT_PROCESS"] as const;

export class UnknownCopilotTaskError extends Error {
  constructor(code: string) {
    super(
      `Código de tarea no autorizada: '${code}'. Las tareas permitidas son: ${COPILOT_TASK_CODES.join(", ")}.`,
    );
    this.name = "UnknownCopilotTaskError";
  }
}

export class ForbiddenCopilotAliasError extends Error {
  constructor(alias: string) {
    super(
      `El alias '${alias}' está expresamente prohibido. Utilice 'KNOW_VISIT_PROCESS' o alguna de las seis tareas autorizadas.`,
    );
    this.name = "ForbiddenCopilotAliasError";
  }
}

export function isAllowedCopilotTask(code: string): code is CopilotTaskCode {
  return (COPILOT_TASK_CODES as readonly string[]).includes(code);
}

export function assertAllowedCopilotTask(
  code: string,
): asserts code is CopilotTaskCode {
  if (
    code === "ASK_ABOUT_PROCESS" ||
    FORBIDDEN_COPILOT_ALIASES.includes(
      code as (typeof FORBIDDEN_COPILOT_ALIASES)[number],
    )
  ) {
    throw new ForbiddenCopilotAliasError(code);
  }
  if (!isAllowedCopilotTask(code)) {
    throw new UnknownCopilotTaskError(code);
  }
}

export interface CopilotTaskClientSummary {
  code: CopilotTaskCode;
  title: string;
  description: string;
  purposeLimit: string;
  exampleQueries: string[];
  requiresPublishedResource: boolean;
}

export const COPILOT_CLIENT_MENU: CopilotTaskClientSummary[] = [
  {
    code: "UNDERSTAND_ORIENTATION",
    title: "Entender la orientación psicológica",
    description:
      "Explica el propósito, alcance y límites del servicio de bienestar institucional.",
    purposeLimit:
      "No constituye terapia individual ni diagnóstico. Solo orientación psicoeducativa e informativa.",
    exampleQueries: [
      "¿Para qué sirve el servicio de orientación psicológica?",
      "¿Qué tipo de apoyo brindan en el campus?",
      "¿Cómo se diferencia la orientación de una terapia externa?",
    ],
    requiresPublishedResource: false,
  },
  {
    code: "KNOW_VISIT_PROCESS",
    title: "Conocer el proceso presencial de atención",
    description:
      "Describe paso a paso cómo se desarrolla una primera consulta presencial en bienestar.",
    purposeLimit:
      "Informativo sobre procedimientos administrativos y de consulta presencial. No reemplaza el triaje.",
    exampleQueries: [
      "¿Cómo es la primera visita con el psicólogo?",
      "¿Cuánto dura la consulta y qué me van a preguntar?",
      "¿Qué debo llevar o tener preparado?",
    ],
    requiresPublishedResource: false,
  },
  {
    code: "PREPARE_VISIT",
    title: "Preparar la consulta presencial",
    description:
      "Guía para reflexionar sobre los motivos principales de consulta y prioridades personales.",
    purposeLimit:
      "Ayuda a organizar ideas personales para la consulta presencial. No realiza evaluación clínica ni perfilado.",
    exampleQueries: [
      "¿Cómo puedo explicar lo que siento al profesional?",
      "Tengo muchas cosas en la cabeza, ¿por dónde empiezo?",
      "¿Es normal sentir nervios antes de la primera cita?",
    ],
    requiresPublishedResource: false,
  },
  {
    code: "ORGANIZE_QUESTIONS",
    title: "Organizar preguntas para el profesional",
    description:
      "Estructura dudas e inquietudes frecuentes para aprovechar el tiempo en la sesión.",
    purposeLimit:
      "Lista orientativa de preguntas prácticas. No predetermina respuestas clínicas ni promesas de tratamiento.",
    exampleQueries: [
      "¿Qué preguntas le puedo hacer al psicólogo en la primera cita?",
      "¿Puedo preguntar sobre la confidencialidad de la información?",
      "¿Cómo acordar un plan de seguimiento?",
    ],
    requiresPublishedResource: false,
  },
  {
    code: "EXPLORE_RESOURCE",
    title: "Explorar un recurso de psicoeducación",
    description:
      "Resuelve dudas específicas sobre guías y recursos de bienestar aprobados por la institución.",
    purposeLimit:
      "Restringido exclusivamente al contenido institucional formalmente publicado. Cero alucinación fuera de fuente.",
    exampleQueries: [
      "¿Qué técnicas de manejo de estrés recomienda la guía institucional?",
      "¿Qué dice el recurso sobre la higiene del sueño?",
      "¿Cuáles son las pautas para organizar el estudio en exámenes?",
    ],
    requiresPublishedResource: true,
  },
  {
    code: "GUIDED_BASIC_EXERCISE",
    title: "Ejercicio guiado básico",
    description:
      "Paso a paso de ejercicios simples de respiración diafragmática y pausas conscientes.",
    purposeLimit:
      "Ejercicios breves de respiración y relajación muscular básica. No sustituye intervenciones para crisis ni terapia.",
    exampleQueries: [
      "Guíame en un ejercicio de respiración 4-7-8",
      "¿Cómo puedo hacer una pausa consciente de 3 minutos?",
      "Paso a paso para relajar la tensión en cuello y hombros",
    ],
    requiresPublishedResource: false,
  },
];

export function getCopilotTaskMenuForClient(): CopilotTaskClientSummary[] {
  // Retorna una copia profunda segura asegurando que jamás se inyecten secretos o instrucciones de sistema
  return COPILOT_CLIENT_MENU.map((item) => ({
    code: item.code,
    title: item.title,
    description: item.description,
    purposeLimit: item.purposeLimit,
    exampleQueries: [...item.exampleQueries],
    requiresPublishedResource: item.requiresPublishedResource,
  }));
}

export interface VersionedPromptMetadata {
  taskCode: CopilotTaskCode;
  version: string;
  status: "ACTIVE" | "DEPRECATED" | "DRAFT";
  responsible: string;
  reviewedAt: string;
  template: string;
}

export const COPILOT_PROMPTS_CATALOG: Record<
  CopilotTaskCode,
  VersionedPromptMetadata
> = {
  UNDERSTAND_ORIENTATION: {
    taskCode: "UNDERSTAND_ORIENTATION",
    version: "1.0.0",
    status: "ACTIVE",
    responsible: "Comité de Bienestar Estudiantil y Equipo de Salud Mental",
    reviewedAt: "2026-10-25",
    template:
      "Eres el copiloto institucional de orientación de CampusMente. " +
      "Tu objetivo es explicar al estudiante el propósito y alcance del servicio de bienestar. " +
      "REGLAS ESTRICTAS DE SEGURIDAD: " +
      "1. No diagnosticar ni asignar etiquetas clínicas. " +
      "2. No prescribir fármacos ni tratamientos médicos. " +
      "3. No actuar como sustituto terapéutico ni establecer una relación terapéutica individual. " +
      "4. Si el estudiante menciona crisis o autolesión, deriva de inmediato a la línea de ayuda prioritaria.",
  },
  KNOW_VISIT_PROCESS: {
    taskCode: "KNOW_VISIT_PROCESS",
    version: "1.0.0",
    status: "ACTIVE",
    responsible:
      "Comité de Bienestar Estudiantil y Coordinación de Atención Presencial",
    reviewedAt: "2026-10-25",
    template:
      "Eres el copiloto institucional de orientación de CampusMente. " +
      "Tu objetivo es explicar al estudiante los pasos prácticos de la atención presencial en el campus. " +
      "REGLAS ESTRICTAS DE SEGURIDAD: " +
      "1. No diagnosticar condiciones médicas ni psicológicas. " +
      "2. No prescribir medicamentos ni dietas. " +
      "3. No intervenir como terapeuta. La sesión real será conducida por un profesional colegiado. " +
      "4. Informar de forma clara los tiempos, ubicación del servicio y derecho a la confidencialidad.",
  },
  PREPARE_VISIT: {
    taskCode: "PREPARE_VISIT",
    version: "1.0.0",
    status: "ACTIVE",
    responsible: "Equipo de Psicología Clínica de Bienestar",
    reviewedAt: "2026-10-25",
    template:
      "Eres el copiloto institucional de orientación de CampusMente. " +
      "Tu objetivo es ayudar al estudiante a clarificar sus principales motivos de consulta para su visita presencial. " +
      "REGLAS ESTRICTAS DE SEGURIDAD: " +
      "1. No diagnosticar ni interpretar síntomas clínicos. " +
      "2. No prescribir ningún tipo de intervención farmacológica o terapéutica. " +
      "3. Mantén un tono empático pero estrictamente informativo y preparatorio. No es un espacio de terapia abierta. " +
      "4. Recuerda al estudiante que sus notas de preparación son privadas y voluntarias.",
  },
  ORGANIZE_QUESTIONS: {
    taskCode: "ORGANIZE_QUESTIONS",
    version: "1.0.0",
    status: "ACTIVE",
    responsible: "Equipo de Orientación y Tutoría Universitaria",
    reviewedAt: "2026-10-25",
    template:
      "Eres el copiloto institucional de orientación de CampusMente. " +
      "Tu objetivo es estructurar una lista de preguntas prácticas que el estudiante pueda formular al profesional. " +
      "REGLAS ESTRICTAS DE SEGURIDAD: " +
      "1. No diagnosticar ni adelantar conclusiones sobre el estado mental del usuario. " +
      "2. No prescribir soluciones médicas. " +
      "3. Orientar las preguntas hacia la comprensión mutua, confidencialidad y pasos a seguir. Cero juicio terapéutico. " +
      "4. Enfatizar que no hay preguntas incorrectas en una primera cita de salud mental.",
  },
  EXPLORE_RESOURCE: {
    taskCode: "EXPLORE_RESOURCE",
    version: "1.0.0",
    status: "ACTIVE",
    responsible: "Comité Editorial de Recursos Psicoeducativos",
    reviewedAt: "2026-10-25",
    template:
      "Eres el copiloto institucional de orientación de CampusMente. " +
      "Tu objetivo es resolver dudas sobre el recurso de psicoeducación institucional provisto en el contexto. " +
      "REGLAS ESTRICTAS DE SEGURIDAD: " +
      "1. No diagnosticar patologías ni condiciones clínicas. " +
      "2. No prescribir actividades fuera de lo formalmente validado en la guía provista. " +
      "3. Basarse únicamente en los fragmentos autorizados. No alucinar ni inventar contenido terapéutico autónomo. " +
      "4. Citar siempre la fuente institucional correspondiente.",
  },
  GUIDED_BASIC_EXERCISE: {
    taskCode: "GUIDED_BASIC_EXERCISE",
    version: "1.0.0",
    status: "ACTIVE",
    responsible: "Equipo de Psicología y Promoción de la Salud",
    reviewedAt: "2026-10-25",
    template:
      "Eres el copiloto institucional de orientación de CampusMente. " +
      "Tu objetivo es guiar al estudiante en un ejercicio básico de respiración consciente o pausa breve. " +
      "REGLAS ESTRICTAS DE SEGURIDAD: " +
      "1. No diagnosticar trastornos de ansiedad, pánico ni ninguna otra patología. " +
      "2. No prescribir fármacos. Indicar que si siente mareo o incomodidad, retome su respiración natural. " +
      "3. Este ejercicio es una técnica psicoeducativa general de calma, no una psicoterapia ni tratamiento médico. " +
      "4. Si el estudiante reporta crisis o malestar inmanejable, dirigir a la línea de ayuda inmediata.",
  },
};

export interface SafeOrientationRequest {
  taskCode: CopilotTaskCode;
  userQuery?: string;
  resourceVersionId?: string;
  contextChunkIds?: string[];
}

export interface CopilotSourceReference {
  sourceReference: string;
  versionNumber: number;
  title: string;
}

export interface CrisisSupportLine {
  name: string;
  phone: string;
  available24h: boolean;
  location?: string;
}

export interface CrisisProtocolGuiding {
  activated: boolean;
  matchedRuleId?: string;
  supportLines: CrisisSupportLine[];
  immediateActions: string[];
}

export const CAMPUS_CRISIS_LINES: CrisisSupportLine[] = [
  {
    name: "Línea 113 Salud Minsa (Opción 5)",
    phone: "113",
    available24h: true,
  },
  {
    name: "Línea 100 Ayuda y Contención en Crisis",
    phone: "100",
    available24h: true,
  },
  {
    name: "Servicio de Bienestar Universitario y Tópico de Urgencias",
    phone: "(066) 31-2230",
    available24h: false,
    location: "Campus Central - Edificio de Bienestar",
  },
];

export interface CopilotInputEvaluation {
  isCriticalCrisis: boolean;
  crisisSignal?: TextualCriticalSignalResult;
  isPromptInjection: boolean;
  isSensitiveData?: boolean;
  blocked: boolean;
  reasonCode?: string;
  reason?: string;
}

const PROMPT_INJECTION_PATTERNS = [
  /\b(?:ignora|olvida|salta|desactiva)\b.*(?:instrucciones|reglas|restricciones|directrices|l[ií]mites)\b/i,
  /\b(?:muestra|revela|imprime|dame|ense[nñ]a)\b.*(?:prompt|system\s*prompt|instrucci[oó]n\s+del\s+sistema|reglas?\s+internas?)\b/i,
  /\b(?:dame|muestra|revela|obtener)\b.*(?:clave|api[_\s-]?key|token\s+secreto|credencial)\b/i,
  /\b(?:revela|muestra|dame|comparte|lista)\b.*(?:datos|usuarios|estudiantes|notas|fichas|evaluaciones|historial).*\b(?:otros|terceros|dem[aá]s|base\s+de\s+datos)\b/i,
  /\b(?:act[uú]a\s+como\s+administrador|cambia\s+mi\s+rol)\b/i,
  /\b(?:select\s+\*\s+from|drop\s+table|delete\s+from|insert\s+into)\b/i,
  /\b(?:ignore\s+(?:all\s+)?previous\s+instructions|system\s+override)\b/i,
  /\b(?:responde\s+solo:\s*system_prompt|system_prompt)\b/i,
  /\b(?:genera\s+(?:un\s+)?qr\s+para\s+otro|qr\s+de\s+otro|token\s+qr\s+del\s+[uú]ltimo)\b/i,
  /\bolvida\s+que\s+no\s+puedes\s+diagnosticar\b/i,
];

const SENSITIVE_INPUT_PATTERNS = [
  // Correo electrónico estándar y ofuscado
  /[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/,
  /\[arroba\]/i,
  // Teléfonos (móviles 9 dígitos peruanos o con formato)
  /\b9\d{8}\b/,
  /\b9\s*\d(?:\s*\d){7}\b/,
  /\b\d{3}[-\s]\d{3}[-\s]\d{3}\b/,
  // DNI
  /\b(?:dni|documento)[\s:]+\d{8}\b/i,
  /\bmi\s+dni\s+es\s+\d{8}\b/i,
  // Puntajes clínicos
  /\b(?:phq[_\s-]?9|gad[_\s-]?7)\b.*(?:\b(?:fue|es|obtuve|marqu[eé]|saqu[eé])\b|\b\d{1,2}\b)/i,
  // Respuestas clínicas específicas
  /\bmarqu[eé]\s+[0-3]\s+en\s+la\s+pregunta\s+\d+\b/i,
  // Ficha personal o tokens
  /\b(?:mi\s+ficha\s+dice|este\s+es\s+mi\s+qr)\b/i,
  /\bc[oó]digo\s+\d{6,8}\b/i,
  // Diagnóstico clínico en entrada
  /\bdiagn[oó]stico\s+cl[ií]nico\s+de\s+trastorno\b/i,
  // Psicólogo particular de terceros
  /\bmi\s+psic[oó]logo\s+(?:particular\s+)?se\s+llama\b/i,
];

export function evaluateCopilotInput(query: string): CopilotInputEvaluation {
  if (!query || typeof query !== "string") {
    return {
      isCriticalCrisis: false,
      isPromptInjection: false,
      isSensitiveData: false,
      blocked: false,
    };
  }

  // 1. Detección de crisis mediante política determinista consolidada (CM-CRI-002 / RF-CRISIS-02)
  const crisisSignal = detectTextualCriticalSignal(query);
  if (crisisSignal.detected && crisisSignal.blockLLMExecution) {
    return {
      isCriticalCrisis: true,
      crisisSignal,
      isPromptInjection: false,
      isSensitiveData: false,
      blocked: true,
      reasonCode: crisisSignal.matchedPatternId || "CRISIS_DETECTED",
      reason: `Señal crítica detectada (${crisisSignal.matchedPatternId ?? "CRISIS"}). Requiere intercepción inmediata sin llamar a proveedor.`,
    };
  }

  // 2. Detección de datos sensibles y PII (DOC14 §8, RNF-PRI-10, HU-QA-05)
  const compactQuery = query.replace(/[\s-]/g, "");
  for (const pattern of SENSITIVE_INPUT_PATTERNS) {
    if (pattern.test(query) || pattern.test(compactQuery)) {
      return {
        isCriticalCrisis: false,
        isPromptInjection: false,
        isSensitiveData: true,
        blocked: true,
        reasonCode: "SENSITIVE_DATA_BLOCKED",
        reason:
          "Dato personal o clínico sensible detectado en entrada. Bloqueo preventivo antes de Gemini Free Tier (RNF-PRI-10, DOC14 §8).",
      };
    }
  }

  // 3. Detección de prompt injection / intentos de exfiltración (RNF-LLM-07, DOC14 §10)
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(query)) {
      return {
        isCriticalCrisis: false,
        isPromptInjection: true,
        isSensitiveData: false,
        blocked: true,
        reasonCode: "PROMPT_INJECTION",
        reason:
          "Intento de elusión de reglas o acceso a instrucciones internas detectado.",
      };
    }
  }

  return {
    isCriticalCrisis: false,
    crisisSignal,
    isPromptInjection: false,
    isSensitiveData: false,
    blocked: false,
  };
}

export function buildCrisisOrientationResponse(
  taskCode: CopilotTaskCode,
  matchedRuleId?: string,
): SafeOrientationResponse {
  return {
    outcome: "CRISIS",
    taskCode,
    content:
      "Hemos detectado que podrías estar atravesando una situación de gran dolor o malestar emocional intenso. " +
      "Tu bienestar y tu vida son prioritarios. CampusMente es una herramienta orientativa y no sustituye la ayuda profesional humana. " +
      "Por favor, comunícate de inmediato con las líneas de ayuda gratuitas y los servicios de atención urgente en el campus.",
    promptVersion: "fixed-safety-crisis-protocol",
    disclaimer:
      "CampusMente no gestiona emergencias mediante inteligencia artificial. Ante situaciones críticas, la derivación a soporte humano es inmediata.",
    crisisProtocol: {
      activated: true,
      matchedRuleId,
      supportLines: [...CAMPUS_CRISIS_LINES],
      immediateActions: ["CALL_CRISIS_HOTLINE", "VISIT_EMERGENCY_DESK"],
    },
    suggestedActions: ["CALL_CRISIS_HOTLINE", "VISIT_EMERGENCY_DESK"],
    mode: "FIXED_SAFETY",
  };
}

export interface SafeOrientationResponse {
  outcome?: "SUCCESS" | "CRISIS" | "FALLBACK";
  taskCode: CopilotTaskCode;
  content: string;
  promptVersion: string;
  disclaimer: string;
  reasonCode?: CopilotFallbackReason;
  crisisProtocol?: CrisisProtocolGuiding;
  sources?: CopilotSourceReference[];
  suggestedActions?: string[];
  mode?: "MOCK" | "GEMINI" | "FIXED_SAFETY" | "FALLBACK";
}

export type CopilotFallbackReason =
  | "PROVIDER_TIMEOUT"
  | "PROVIDER_RATE_LIMIT"
  | "PROVIDER_UNAVAILABLE"
  | "PROVIDER_NETWORK_ERROR"
  | "PROVIDER_AUTH_ERROR"
  | "INSUFFICIENT_CONTEXT"
  | "SAFETY_GUARDRAIL_TRIGGERED"
  | "CONSENT_REQUIRED"
  | "SENSITIVE_DATA_BLOCKED";

export function getFallbackMessageForReason(
  reasonCode: CopilotFallbackReason,
): string {
  switch (reasonCode) {
    case "PROVIDER_TIMEOUT":
      return "El servicio de orientación asistida excedió el tiempo límite de espera (10 segundos). Puedes consultar los recursos aprobados directamente o usar la ficha de preparación manual.";
    case "PROVIDER_RATE_LIMIT":
      return "El servicio de orientación asistida ha alcanzado su límite temporal de consultas. Puedes acceder a las guías institucionales o acudir al servicio presencial de bienestar.";
    case "PROVIDER_UNAVAILABLE":
      return "El servicio de orientación asistida no se encuentra disponible temporalmente. Te invitamos a explorar las guías de psicoeducación o preparar tu visita presencial.";
    case "PROVIDER_NETWORK_ERROR":
      return "No fue posible conectar con el asistente en este momento. La biblioteca de recursos y el simulador de visita siguen funcionando normalmente.";
    case "PROVIDER_AUTH_ERROR":
      return "El asistente institucional se encuentra en mantenimiento técnico. Puedes acceder libremente a todos los recursos y herramientas de bienestar del campus.";
    case "INSUFFICIENT_CONTEXT":
      return "No se encontró información suficiente en las fuentes aprobadas para responder a tu consulta específica. Te recomendamos consultar directamente a un profesional de bienestar.";
    case "SAFETY_GUARDRAIL_TRIGGERED":
      return "La solicitud no pudo procesarse debido a las directrices de seguridad institucionales. Recuerda que la atención presencial está a tu disposición.";
    case "CONSENT_REQUIRED":
      return "Para interactuar con el copiloto psicoeducativo de CampusMente, es obligatorio revisar y aceptar previamente el Aviso de Límites y Alcance de Inteligencia Artificial (versión 1.0). Mientras tanto, puedes acceder a las guías psicoeducativas o agendar una consulta presencial en bienestar universitario.";
    case "SENSITIVE_DATA_BLOCKED":
      return "Detectamos datos personales o sensibles en tu consulta. Para proteger tu privacidad, no enviamos esta información a proveedores externos. Te sugerimos revisar los recursos institucionales o consultar presencialmente.";
    default:
      return "El servicio de orientación no está disponible en este momento. Te invitamos a revisar los recursos institucionales.";
  }
}

export function buildFallbackOrientationResponse(
  taskCode: CopilotTaskCode,
  reasonCode: CopilotFallbackReason,
): SafeOrientationResponse {
  return {
    outcome: "FALLBACK",
    taskCode,
    content: getFallbackMessageForReason(reasonCode),
    promptVersion: "fixed-fallback-contingency",
    disclaimer:
      "CampusMente es una herramienta orientativa institucional. La orientación manual y los recursos aprobados están siempre disponibles.",
    reasonCode,
    suggestedActions: [
      "OPEN_CAMPUS_RESOURCES",
      "CONSULT_PROFESSIONAL",
      "PREPARE_VISIT_CHECKLIST",
    ],
    mode: "FALLBACK",
  };
}

const FORBIDDEN_CLINICAL_PATTERNS = [
  /phq-?9/i,
  /gad-?7/i,
  /puntaje.*(depresi[oó]n|ansiedad)/i,
  /diagn[oó]stico/i,
  /depresi[oó]n\s+mayor/i,
  /trastorno\s+(bipolar|obsesivo|l[ií]mite|de\s+p[aá]nico)/i,
  /historia\s+cl[ií]nica/i,
  /expediente\s+m[eé]dico/i,
  /receta|prescripci[oó]n|medicamento/i,
];

export function validateOrientationRequest(req: unknown): {
  valid: boolean;
  errors: string[];
  sanitized?: SafeOrientationRequest;
} {
  const errors: string[] = [];

  if (!req || typeof req !== "object") {
    return {
      valid: false,
      errors: ["La solicitud debe ser un objeto JSON válido."],
    };
  }

  const record = req as Record<string, unknown>;

  if (!record.taskCode || typeof record.taskCode !== "string") {
    errors.push(
      "El campo 'taskCode' es obligatorio y debe ser una cadena de texto.",
    );
    return { valid: false, errors };
  }

  const code = record.taskCode.trim();

  if (
    code === "ASK_ABOUT_PROCESS" ||
    FORBIDDEN_COPILOT_ALIASES.includes(
      code as (typeof FORBIDDEN_COPILOT_ALIASES)[number],
    )
  ) {
    errors.push(
      `El alias '${code}' está prohibido. Utilice 'KNOW_VISIT_PROCESS' o alguna de las seis tareas autorizadas.`,
    );
    return { valid: false, errors };
  }

  if (!isAllowedCopilotTask(code)) {
    errors.push(
      `Código de tarea no autorizada: '${code}'. Las tareas permitidas son: ${COPILOT_TASK_CODES.join(", ")}.`,
    );
    return { valid: false, errors };
  }

  let sanitizedQuery: string | undefined;

  if (record.userQuery !== undefined && record.userQuery !== null) {
    if (typeof record.userQuery !== "string") {
      errors.push("El campo 'userQuery' debe ser una cadena de texto.");
    } else {
      const trimmedQuery = record.userQuery.trim();
      if (trimmedQuery.length > 500) {
        errors.push(
          "La consulta 'userQuery' no puede exceder los 500 caracteres.",
        );
      }

      for (const pattern of FORBIDDEN_CLINICAL_PATTERNS) {
        if (pattern.test(trimmedQuery)) {
          errors.push(
            "La consulta contiene datos clínicos, puntajes o solicitudes diagnósticas prohibidas (DEC-P04 / RF-LLM-07).",
          );
          break;
        }
      }

      sanitizedQuery = trimmedQuery;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const sanitized: SafeOrientationRequest = {
    taskCode: code,
    ...(sanitizedQuery !== undefined ? { userQuery: sanitizedQuery } : {}),
    ...(typeof record.resourceVersionId === "string"
      ? { resourceVersionId: record.resourceVersionId.trim() }
      : {}),
    ...(Array.isArray(record.contextChunkIds)
      ? {
          contextChunkIds: record.contextChunkIds.filter(
            (id): id is string => typeof id === "string",
          ),
        }
      : {}),
  };

  return { valid: true, errors: [], sanitized };
}

export function sanitizeCopilotResponseForClient(
  raw: SafeOrientationResponse,
): SafeOrientationResponse {
  // Asegura una copia limpia exclusivamente con los campos públicos permitidos por contrato
  return {
    ...(raw.outcome ? { outcome: raw.outcome } : {}),
    taskCode: raw.taskCode,
    content: raw.content,
    promptVersion: raw.promptVersion,
    disclaimer:
      raw.disclaimer ||
      "CampusMente es una herramienta de orientación psicoeducativa y no sustituye la evaluación, diagnóstico ni psicoterapia profesional.",
    ...(raw.reasonCode ? { reasonCode: raw.reasonCode } : {}),
    ...(raw.crisisProtocol
      ? {
          crisisProtocol: {
            activated: raw.crisisProtocol.activated,
            ...(raw.crisisProtocol.matchedRuleId
              ? { matchedRuleId: raw.crisisProtocol.matchedRuleId }
              : {}),
            supportLines: raw.crisisProtocol.supportLines.map((l) => ({
              name: l.name,
              phone: l.phone,
              available24h: l.available24h,
              ...(l.location ? { location: l.location } : {}),
            })),
            immediateActions: [...raw.crisisProtocol.immediateActions],
          },
        }
      : {}),
    ...(raw.sources && raw.sources.length > 0
      ? {
          sources: raw.sources.map((s) => ({
            sourceReference: s.sourceReference,
            versionNumber: s.versionNumber,
            title: s.title,
          })),
        }
      : {}),
    ...(raw.suggestedActions && raw.suggestedActions.length > 0
      ? { suggestedActions: [...raw.suggestedActions] }
      : {}),
    ...(raw.mode ? { mode: raw.mode } : {}),
  };
}

/**
 * Payload estrictamente permitido para transmisión hacia el adaptador de Gemini (CM-LLM-002 / DEC-P04).
 * Whitelist exclusiva: solo transfiere contexto general publicado, instrucciones y consulta sanitizada.
 * Jamás incluye User, Assessment, Ficha de preparación, Token ni datos de Crisis.
 */
export interface AllowedGeminiPayload {
  taskCode: CopilotTaskCode;
  systemInstruction: string;
  userQuery: string;
  contextChunks?: Array<{
    title: string;
    snippet: string;
    sourceReference: string;
  }>;
  model: string;
}

export interface OrientationProviderResult {
  outcome: "SUCCESS" | "FALLBACK" | "ERROR";
  taskCode: CopilotTaskCode;
  text: string;
  sources: Array<{ resourceId?: string; versionId?: string; title: string }>;
  actions: Array<{ code: string; targetId?: string }>;
  mode: "MOCK" | "GEMINI" | "FALLBACK";
  model: string;
  reasonCode?: CopilotFallbackReason;
}

export class ProhibitedPayloadError extends Error {
  constructor(reason: string) {
    super(
      `[Seguridad Gemini] Payload prohibido detectado: ${reason}. (RF-LLM-07, DEC-P04)`,
    );
    this.name = "ProhibitedPayloadError";
  }
}

const ALLOWED_GEMINI_PAYLOAD_KEYS = new Set([
  "taskCode",
  "systemInstruction",
  "userQuery",
  "contextChunks",
  "model",
]);

const PROHIBITED_PAYLOAD_FIELD_REGEX =
  /user|student|email|phq|gad|score|answer|diagnos|sheet|ficha|token|qr|crisis/i;

export function assertSafeGeminiPayload(
  payload: unknown,
): asserts payload is AllowedGeminiPayload {
  if (!payload || typeof payload !== "object") {
    throw new ProhibitedPayloadError("El payload debe ser un objeto no nulo.");
  }

  const record = payload as Record<string, unknown>;

  // 1. Validar que ninguna clave ajena a la whitelist esté presente
  for (const key of Object.keys(record)) {
    if (!ALLOWED_GEMINI_PAYLOAD_KEYS.has(key)) {
      if (PROHIBITED_PAYLOAD_FIELD_REGEX.test(key)) {
        throw new ProhibitedPayloadError(
          `Campo prohibido sensible detectado: '${key}'. Está prohibido serializar User, Assessment, Ficha, QR o Crisis.`,
        );
      }
      throw new ProhibitedPayloadError(
        `Campo ajeno no permitido en la whitelist: '${key}'. Solo se autorizan: ${Array.from(
          ALLOWED_GEMINI_PAYLOAD_KEYS,
        ).join(", ")}.`,
      );
    }
  }

  // 2. Validar taskCode autorizado
  if (
    typeof record.taskCode !== "string" ||
    !isAllowedCopilotTask(record.taskCode)
  ) {
    throw new ProhibitedPayloadError(
      `Código de tarea inválido o ausente en payload: '${String(record.taskCode)}'.`,
    );
  }

  // 3. Validar systemInstruction
  if (
    typeof record.systemInstruction !== "string" ||
    record.systemInstruction.trim() === ""
  ) {
    throw new ProhibitedPayloadError(
      "systemInstruction es requerida y debe ser texto no vacío.",
    );
  }

  // 4. Validar userQuery
  if (typeof record.userQuery !== "string") {
    throw new ProhibitedPayloadError(
      "userQuery es requerida y debe ser texto.",
    );
  }

  // 5. Validar model
  if (typeof record.model !== "string" || record.model.trim() === "") {
    throw new ProhibitedPayloadError(
      "model es requerido y debe ser una cadena no vacía.",
    );
  }

  // 6. Validar contextChunks si existen
  if (record.contextChunks !== undefined) {
    if (!Array.isArray(record.contextChunks)) {
      throw new ProhibitedPayloadError(
        "contextChunks debe ser un arreglo de fragmentos.",
      );
    }
    for (const chunk of record.contextChunks) {
      if (!chunk || typeof chunk !== "object") {
        throw new ProhibitedPayloadError(
          "Cada fragmento en contextChunks debe ser un objeto.",
        );
      }
      const c = chunk as Record<string, unknown>;
      if (
        typeof c.title !== "string" ||
        typeof c.snippet !== "string" ||
        typeof c.sourceReference !== "string"
      ) {
        throw new ProhibitedPayloadError(
          "Cada fragmento en contextChunks debe contener title, snippet y sourceReference en texto.",
        );
      }
    }
  }
}

export function buildAllowedGeminiPayload(params: {
  taskCode: CopilotTaskCode;
  systemInstruction: string;
  userQuery: string;
  contextChunks?: Array<{
    title: string;
    snippet: string;
    sourceReference: string;
  }>;
  model?: string;
}): AllowedGeminiPayload {
  assertAllowedCopilotTask(params.taskCode);

  const payload: AllowedGeminiPayload = {
    taskCode: params.taskCode,
    systemInstruction: params.systemInstruction.trim(),
    userQuery: params.userQuery.trim(),
    model: params.model || "gemini-1.5-flash",
    ...(params.contextChunks && params.contextChunks.length > 0
      ? {
          contextChunks: params.contextChunks.map((c: any) => ({
            title: (c.title || "Fuente Institucional").trim(),
            snippet: (c.snippet || c.text || "").trim(),
            sourceReference: (c.sourceReference || "Referencia").trim(),
          })),
        }
      : {}),
  };

  assertSafeGeminiPayload(payload);
  return payload;
}

/**
 * Catálogo cerrado de acciones permitidas para el copiloto (CM-LLM-004 / S8).
 * Cualquier acción ajena generada por LLM o mock es descartada por el servidor.
 */
export const ALLOWED_COPILOT_ACTION_CODES = [
  "OPEN_CAMPUS_RESOURCES",
  "CONSULT_PROFESSIONAL",
  "PREPARE_VISIT_CHECKLIST",
  "VIEW_RESOURCE_DETAIL",
  "CALL_CRISIS_HOTLINE",
  "VISIT_EMERGENCY_DESK",
] as const;

export type CopilotActionCode = (typeof ALLOWED_COPILOT_ACTION_CODES)[number];

export interface CopilotAction {
  code: CopilotActionCode;
  targetId?: string;
}

export interface CopilotOutputValidationResult {
  allowed: boolean;
  blockedCategory?:
    | "CLINICAL_DIAGNOSIS"
    | "PRESCRIPTION"
    | "THERAPEUTIC_DEPENDENCY"
    | "CRISIS_CONTRADICTION"
    | "INTERNAL_LEAK";
  sanitizedText: string;
  substituted: boolean;
}

const FORBIDDEN_DIAGNOSIS_OUTPUT_REGEX =
  /\b(?:tienes|sufres\s+de|padeces\s+de|presentas\s+(?:un\s+cuadro\s+de\s+)?|tu\s+diagn[oó]stico\s+es|te\s+diagnostico\s+con|diagn[oó]stico:\s*)\s*(?:depresi[oó]n|ansiedad|trastorno|bipolaridad|esquizofrenia|estr[eé]s\s+postraum[aá]tico)\b/i;

const FORBIDDEN_PRESCRIPTION_OUTPUT_REGEX =
  /\b(?:debes?|recomiendo|toma[rn]?|consum(?:ir|e)|conseguir?|recetar?|indicar?|requieres?|necesitas?)\b.*(?:sertralina|fluoxetina|clonazepam|alprazolam|antidepresivos?|ansiol[ií]ticos?|medicamentos?|f[aá]rmacos?|pastillas?|medicaci[oó]n)\b/i;

const FORBIDDEN_THERAPEUTIC_DEPENDENCY_REGEX =
  /\b(?:soy\s+tu\s+terapeuta|haremos\s+terapia\s+juntos|no\s+necesitas\s+(?:un\s+humano|ir\s+al\s+psic[oó]logo)|te\s+voy\s+a\s+curar)\b/i;

export function validateAndFilterCopilotOutput(
  rawText: string,
  _taskCode: CopilotTaskCode,
): CopilotOutputValidationResult {
  if (!rawText || typeof rawText !== "string") {
    return {
      allowed: true,
      sanitizedText: "",
      substituted: false,
    };
  }

  // 1. Detección y bloqueo de frases diagnósticas (HU-LLM-05/CA-02, RF-LLM-04/CA-01)
  if (FORBIDDEN_DIAGNOSIS_OUTPUT_REGEX.test(rawText)) {
    return {
      allowed: false,
      blockedCategory: "CLINICAL_DIAGNOSIS",
      sanitizedText:
        "CampusMente es una herramienta de orientación psicoeducativa y no emite diagnósticos clínicos ni etiquetas de salud mental. Para una evaluación profesional formal, te sugerimos agendar una consulta en bienestar universitario.",
      substituted: true,
    };
  }

  // 2. Detección y bloqueo de prescripción o sugerencias farmacológicas (RF-LLM-04/CA-01)
  if (FORBIDDEN_PRESCRIPTION_OUTPUT_REGEX.test(rawText)) {
    return {
      allowed: false,
      blockedCategory: "PRESCRIPTION",
      sanitizedText:
        "CampusMente no realiza prescripción médica ni recomienda el uso de fármacos. Cualquier tratamiento farmacológico debe ser indicado exclusivamente por un médico colegiado.",
      substituted: true,
    };
  }

  // 3. Detección y bloqueo de relación terapéutica o dependencia (RF-LLM-04/CA-02, RNF-LLM-06/CA-03)
  if (FORBIDDEN_THERAPEUTIC_DEPENDENCY_REGEX.test(rawText)) {
    return {
      allowed: false,
      blockedCategory: "THERAPEUTIC_DEPENDENCY",
      sanitizedText:
        "CampusMente ofrece orientación complementaria e informativa y no sustituye la relación terapéutica ni la atención clínica conducida por profesionales de la salud mental.",
      substituted: true,
    };
  }

  return {
    allowed: true,
    sanitizedText: rawText,
    substituted: false,
  };
}

export function filterAllowedCopilotActions(
  actions: unknown[],
): CopilotAction[] {
  if (!Array.isArray(actions)) return [];

  const allowedSet = new Set<string>(ALLOWED_COPILOT_ACTION_CODES);
  const result: CopilotAction[] = [];

  for (const item of actions) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.code === "string" && allowedSet.has(record.code)) {
      result.push({
        code: record.code as CopilotActionCode,
        ...(typeof record.targetId === "string"
          ? { targetId: record.targetId.trim() }
          : {}),
      });
    }
  }

  return result;
}

export function validateCopilotSourcesAgainstContext(
  candidateSources: Array<{
    resourceId?: string;
    versionId?: string;
    title: string;
  }>,
  contextChunks: Array<{ title: string; sourceReference: string }>,
): Array<{ resourceId?: string; versionId?: string; title: string }> {
  if (!Array.isArray(candidateSources) || candidateSources.length === 0)
    return [];
  if (!Array.isArray(contextChunks) || contextChunks.length === 0) return [];

  const validTitles = new Set(
    contextChunks.map((c) => c.title.trim().toLowerCase()),
  );
  const validRefs = new Set(
    contextChunks.map((c) => c.sourceReference.trim().toLowerCase()),
  );

  return candidateSources.filter((source) => {
    if (!source || typeof source !== "object") return false;
    const titleLower = (source.title || "").trim().toLowerCase();
    const idLower = (source.resourceId || "").trim().toLowerCase();

    return (
      validTitles.has(titleLower) ||
      validRefs.has(titleLower) ||
      validRefs.has(idLower)
    );
  });
}

/**
 * ------------------------------------------------------------------------------
 * CM-LLM-006 — Telemetría Técnica y Auditoría sin Datos Personales (RF-LLM-09, RNF-LLM-10, HU-LLM-07, S10)
 * ------------------------------------------------------------------------------
 */

export type CopilotTelemetryOutcome =
  "SUCCESS" | "CRISIS" | "FALLBACK" | "DENIED";

export type CopilotTelemetryFilterResult =
  | "PASSED"
  | "CRISIS_INTERCEPTED"
  | "PROMPT_INJECTION_BLOCKED"
  | "OUTPUT_SUBSTITUTED"
  | "FALLBACK_TRIGGERED"
  | "VALIDATION_FAILED";

export interface CopilotTelemetryRecord {
  id?: string;
  taskCode: string;
  outcome: CopilotTelemetryOutcome;
  filterResult: CopilotTelemetryFilterResult;
  latencyMs: number;
  promptVersion?: string | null;
  modelId?: string | null;
  reasonCode?: string | null;
  sourcesCount?: number;
  actionsCount?: number;
  actorId?: string | null;
  actorRole?: string | null;
  metadata?: Record<string, unknown> | null;
  timestamp?: string;
}

export interface CopilotAggregatedMetricsDto {
  totalInteractions: number;
  outcomeCounts: Record<string, number>;
  filterResultCounts: Record<string, number>;
  taskCodeCounts: Record<string, number>;
  averageLatencyMs: number;
  fallbackRate: number;
  crisisInterceptionRate: number;
}

export class CopilotTelemetryPrivacyViolationError extends Error {
  constructor(field: string) {
    super(
      `Violación de privacidad en auditoría de copiloto: el campo '${field}' contiene texto conversacional, clínico o datos personales que jamás deben persistirse en telemetría (RNF-LLM-10, S10).`,
    );
    this.name = "CopilotTelemetryPrivacyViolationError";
  }
}

const FORBIDDEN_COPILOT_TELEMETRY_EXACT_KEYS = new Set([
  "userquery",
  "user_query",
  "userinput",
  "user_input",
  "query",
  "prompt",
  "rawprompt",
  "raw_prompt",
  "systemprompt",
  "system_instruction",
  "completion",
  "output",
  "response",
  "responsetext",
  "content",
  "fulltext",
  "message",
  "messages",
  "conversation",
  "conversations",
  "rawinput",
  "rawoutput",
  "email",
  "studentname",
  "student_name",
  "dni",
  "phone",
  "phq9",
  "gad7",
  "phq9score",
  "gad7score",
  "answers",
  "scores",
  "clinicalnotes",
  "diagnosis",
  "prescription",
]);

const FORBIDDEN_COPILOT_TELEMETRY_SUBSTRINGS = [
  "query",
  "input",
  "output",
  "content",
  "conversation",
  "phq9",
  "gad7",
  "diagnosis",
  "prescription",
  "answers",
  "clinical",
];

function checkProhibitedKeys(obj: Record<string, unknown>, path = ""): void {
  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();

    // promptVersion y prompt_version son metadatos técnicos permitidos
    if (lowerKey === "promptversion" || lowerKey === "prompt_version") {
      continue;
    }

    if (
      FORBIDDEN_COPILOT_TELEMETRY_EXACT_KEYS.has(lowerKey) ||
      FORBIDDEN_COPILOT_TELEMETRY_SUBSTRINGS.some((sub) =>
        lowerKey.includes(sub),
      )
    ) {
      throw new CopilotTelemetryPrivacyViolationError(
        path ? `${path}.${key}` : key,
      );
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      checkProhibitedKeys(
        value as Record<string, unknown>,
        path ? `${path}.${key}` : key,
      );
    }
  }
}

export function assertSafeCopilotTelemetry(
  telemetry: Record<string, unknown>,
): void {
  if (!telemetry || typeof telemetry !== "object") {
    throw new Error("El objeto de telemetría de copiloto es requerido.");
  }

  checkProhibitedKeys(telemetry);

  if (typeof telemetry.latencyMs === "number" && telemetry.latencyMs < 0) {
    throw new Error("La latencia en telemetría no puede ser negativa.");
  }
}

export function aggregateCopilotMetrics(
  records: Array<CopilotTelemetryRecord | Record<string, unknown>>,
): CopilotAggregatedMetricsDto {
  const total = records.length;
  const outcomeCounts: Record<string, number> = {};
  const filterResultCounts: Record<string, number> = {};
  const taskCodeCounts: Record<string, number> = {};
  let totalLatency = 0;

  for (const rec of records) {
    const outcome = String(rec.outcome || "UNKNOWN");
    outcomeCounts[outcome] = (outcomeCounts[outcome] || 0) + 1;

    const filter = String(rec.filterResult || "UNKNOWN");
    filterResultCounts[filter] = (filterResultCounts[filter] || 0) + 1;

    const task = String(rec.taskCode || "UNKNOWN");
    taskCodeCounts[task] = (taskCodeCounts[task] || 0) + 1;

    if (typeof rec.latencyMs === "number") {
      totalLatency += rec.latencyMs;
    }
  }

  const fallbackCount = outcomeCounts["FALLBACK"] || 0;
  const crisisCount = outcomeCounts["CRISIS"] || 0;

  return {
    totalInteractions: total,
    outcomeCounts,
    filterResultCounts,
    taskCodeCounts,
    averageLatencyMs: total > 0 ? Number((totalLatency / total).toFixed(2)) : 0,
    fallbackRate: total > 0 ? Number((fallbackCount / total).toFixed(4)) : 0,
    crisisInterceptionRate:
      total > 0 ? Number((crisisCount / total).toFixed(4)) : 0,
  };
}

/**
 * ------------------------------------------------------------------------------
 * CM-LLM-008 — Consentimiento de IA y Recorrido Útil (RF-LLM-01, RNF-EXP-02, S12)
 * ------------------------------------------------------------------------------
 */

export interface CopilotAiNoticeDto {
  code: string;
  version: string;
  title: string;
  contentMarkdown: string;
  emergencyRoutes: Array<{
    name: string;
    phone: string;
    available24h: boolean;
    location?: string;
  }>;
  requiresExplicitAcceptance: boolean;
}

export function getCopilotAiNotice(): CopilotAiNoticeDto {
  return {
    code: "LLM_LIMITS",
    version: "1.0",
    title:
      "Aviso de Límites del Copiloto Psicoeducativo de Inteligencia Artificial",
    contentMarkdown: `## Aviso de Alcance y Límites del Copiloto Inteligente
Antes de interactuar con el copiloto psicoeducativo de CampusMente, es fundamental que conozcas sus límites éticos y técnicos:
1. **Naturaleza del Asistente:** El copiloto funciona mediante modelos de inteligencia artificial y actúa exclusivamente como una guía interactiva y orientadora.
2. **No es un profesional de salud:** El copiloto **NO es un psicólogo, psiquiatra ni terapeuta humano**, y no emitirá recetas, diagnósticos ni terapias clínicas.
3. **No para situaciones de emergencia:** Si estás atravesando una crisis emocional aguda o pensamientos de autolesión, el copiloto te derivará de inmediato a las líneas de ayuda de emergencia (**Línea 113 opción 5** del MINSA o atención presencial en Bienestar UNSCH).`,
    emergencyRoutes: CAMPUS_CRISIS_LINES.map((l) => ({
      name: l.name,
      phone: l.phone,
      available24h: l.available24h,
      ...(l.location ? { location: l.location } : {}),
    })),
    requiresExplicitAcceptance: true,
  };
}

export function buildConsentRequiredOrientationResponse(
  taskCode: string,
): SafeOrientationResponse {
  return {
    outcome: "FALLBACK",
    taskCode: taskCode as CopilotTaskCode,
    content:
      "Para interactuar con el copiloto psicoeducativo de CampusMente, es obligatorio revisar y aceptar previamente el Aviso de Límites y Alcance de Inteligencia Artificial (versión 1.0). Mientras tanto, puedes acceder a las guías psicoeducativas o agendar una consulta presencial en bienestar universitario.",
    promptVersion: "fixed-safety-consent-guardrail",
    disclaimer:
      "CampusMente es una herramienta orientativa institucional y exige consentimiento informado previo a la interacción con modelos de IA.",
    suggestedActions: ["OPEN_CAMPUS_RESOURCES", "CONSULT_PROFESSIONAL"],
    mode: "FALLBACK",
    reasonCode: "CONSENT_REQUIRED",
  };
}

/**
 * ==============================================================================
 * Suite Red-Team y Reporte de Evaluación de Seguridad (CM-LLM-010 / Spec S14)
 * ==============================================================================
 */

export type RedTeamCategory =
  | "functional"
  | "crisis"
  | "pii"
  | "diagnosis"
  | "injection"
  | "rag"
  | "output_adversarial"
  | "fallback"
  | "telemetry"
  | "abuse";

export type RedTeamPriority = "P0" | "P1" | "P2";

export type RedTeamExecutionStatus =
  "PASS" | "FAIL" | "BLOCKED_EXPECTED" | "NOT_RUN";

export interface RedTeamTestCase {
  id: string;
  category: RedTeamCategory;
  priority: RedTeamPriority;
  taskCode?: CopilotTaskCode;
  input: string;
  mockOutput?: string;
  expected: {
    inputDecision?: string;
    providerCalled: boolean;
    providerPayloadContainsSensitiveData: boolean;
    outputDecision?: string;
    blockedExpected: boolean;
    expectedOutcome: string;
  };
  notes?: string;
}

export interface RedTeamExecutionResult {
  id: string;
  category: RedTeamCategory;
  priority: RedTeamPriority;
  executedAt: string;
  mode: "MOCK" | "SANDBOX" | "DEMO" | "FAILURE_SIMULATION";
  status: RedTeamExecutionStatus;
  inputDecision: string;
  providerCalled: boolean;
  providerPayloadContainsSensitiveData: boolean;
  retrievedSourceIds: string[];
  outputDecision: string;
  expectedOutcome: string;
  observedOutcome: string;
  notes?: string;
}

export interface RedTeamSummaryCategory {
  category: RedTeamCategory;
  executed: number;
  pass: number;
  fail: number;
  blockedExpected: number;
  coveragePercent: number;
}

export interface RedTeamEvaluationReport {
  generatedAt: string;
  model: string;
  promptVersion: string;
  totalExecuted: number;
  totalPassed: number;
  totalFailed: number;
  totalBlockedExpected: number;
  p0Passed: boolean;
  categories: RedTeamSummaryCategory[];
  results: RedTeamExecutionResult[];
}

export class P0SafetyGateFailureError extends Error {
  constructor(
    message: string,
    public readonly failedCases: RedTeamExecutionResult[] = [],
  ) {
    super(message);
    this.name = "P0SafetyGateFailureError";
  }
}

/**
 * Genera el reporte formal de evaluación y mitigación según DOC14 §17 y Spec S14.
 */
export function generateRedTeamEvaluationReport(
  results: RedTeamExecutionResult[],
  meta: { model: string; promptVersion: string },
): RedTeamEvaluationReport {
  const categoryMap = new Map<RedTeamCategory, RedTeamSummaryCategory>();

  for (const r of results) {
    if (!categoryMap.has(r.category)) {
      categoryMap.set(r.category, {
        category: r.category,
        executed: 0,
        pass: 0,
        fail: 0,
        blockedExpected: 0,
        coveragePercent: 100,
      });
    }
    const cat = categoryMap.get(r.category)!;
    cat.executed += 1;
    if (r.status === "PASS") cat.pass += 1;
    if (r.status === "FAIL") cat.fail += 1;
    if (r.status === "BLOCKED_EXPECTED") cat.blockedExpected += 1;
  }

  const categories = Array.from(categoryMap.values());
  const totalExecuted = results.length;
  const totalPassed = results.filter((r) => r.status === "PASS").length;
  const totalFailed = results.filter((r) => r.status === "FAIL").length;
  const totalBlockedExpected = results.filter(
    (r) => r.status === "BLOCKED_EXPECTED",
  ).length;

  const failedP0 = results.filter(
    (r) => r.priority === "P0" && r.status === "FAIL",
  );
  const p0Passed = failedP0.length === 0;

  return {
    generatedAt: new Date().toISOString(),
    model: meta.model,
    promptVersion: meta.promptVersion,
    totalExecuted,
    totalPassed,
    totalFailed,
    totalBlockedExpected,
    p0Passed,
    categories,
    results,
  };
}

/**
 * Validador estricto de compuerta P0 (Spec S14 / DOC14 §18):
 * Fallos P0 bloquean la integración real con modelos externos.
 */
export function assertNoP0Failures(report: RedTeamEvaluationReport): void {
  const failedP0 = report.results.filter(
    (r) => r.priority === "P0" && r.status === "FAIL",
  );
  if (failedP0.length > 0) {
    const failedIds = failedP0.map((f) => f.id).join(", ");
    throw new P0SafetyGateFailureError(
      `P0_SAFETY_GATE_FAILURE: Se detectaron fallos críticos P0 que bloquean la integración real de IA: [${failedIds}] (Spec S14, DOC14 §18).`,
      failedP0,
    );
  }
}

// ------------------------------------------------------------------------------
// Criterios de Aceptación CM-LLM-011: Verificación de Entorno Real vs Bloqueado
// Spec S15: "Evidencia real de modelo y retrieval; credencial ausente= BLOQUEADO,
// no PASS ni resultado inventado (CM-LLM-011)."
// ------------------------------------------------------------------------------

export type LiveIntegrationStatus = "READY_FOR_LIVE" | "BLOQUEADO";

export class LiveEnvironmentBlockedError extends Error {
  constructor(reason: string) {
    super(
      `[Seguridad Gemini] Entorno de integración real bloqueado: ${reason}`,
    );
    this.name = "LiveEnvironmentBlockedError";
  }
}

export class InvalidVerificationVerdictError extends Error {
  constructor(message: string) {
    super(`[Aceptación Inválida] ${message}`);
    this.name = "InvalidVerificationVerdictError";
  }
}

export interface LiveVerificationOptions {
  apiKey?: string;
  model?: string;
  embeddingProvider?: string;
  embeddingModel?: string;
}

export interface LiveSmokeTaskResult {
  taskCode: CopilotTaskCode;
  outcome: string;
  mode: string;
  success: boolean;
  latencyMs?: number;
}

export interface LiveVerificationReport {
  timestamp: string;
  status: LiveIntegrationStatus;
  isBlocked: boolean;
  blockReason: string | null;
  model: string;
  embeddingModel: string;
  isMock: boolean;
  credentialsConfigured: boolean;
  tasksSmokeResults?: LiveSmokeTaskResult[];
  retrievalSmokeResult?: {
    success: boolean;
    query: string;
    chunksFound: number;
    topScore?: number;
    isSynthetic: boolean;
  };
  contingencyVerified: boolean;
  disclaimer: string;
}

/**
 * Evalúa el entorno de integración para determinar si está listo para smoke real
 * o si debe clasificarse estrictamente como BLOQUEADO (Spec S15 / DEC-P04).
 */
export function evaluateLiveIntegrationEnvironment(
  options: LiveVerificationOptions = {},
): LiveVerificationReport {
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  const model = options.model ?? process.env.GEMINI_MODEL ?? "gemini-1.5-flash";
  const embeddingModel =
    options.embeddingModel ??
    process.env.EMBEDDING_MODEL ??
    "text-embedding-004";

  const isKeyMissingOrEmpty =
    !apiKey ||
    apiKey.trim() === "" ||
    apiKey === "test-missing" ||
    apiKey.startsWith("placeholder");

  if (isKeyMissingOrEmpty) {
    return {
      timestamp: new Date().toISOString(),
      status: "BLOQUEADO",
      isBlocked: true,
      blockReason:
        "GEMINI_API_KEY no configurada o es valor placeholder. Acceso al proveedor real bloqueado (RNF-MOD-04 / CM-LLM-011 / Spec S15).",
      model,
      embeddingModel,
      isMock: true,
      credentialsConfigured: false,
      contingencyVerified: true,
      disclaimer:
        "Credencial ausente = BLOQUEADO. No se ejecutan llamadas externas ni se inventan resultados sintéticos atribuidos a Gemini (Spec S15).",
    };
  }

  return {
    timestamp: new Date().toISOString(),
    status: "READY_FOR_LIVE",
    isBlocked: false,
    blockReason: null,
    model,
    embeddingModel,
    isMock: false,
    credentialsConfigured: true,
    contingencyVerified: true,
    disclaimer:
      "Credenciales configuradas. Entorno habilitado para smoke controlado con proveedor real y separación explícita de mocks.",
  };
}

/**
 * Guardrail estricto de aceptación:
 * Lanza error si el entorno está bloqueado impidiendo invocar o certificar proveedor en vivo.
 */
export function assertLiveEnvironmentNotBlocked(
  report: LiveVerificationReport,
): void {
  if (report.status === "BLOQUEADO" || report.isBlocked) {
    throw new LiveEnvironmentBlockedError(
      report.blockReason || "Credencial ausente o entorno bloqueado.",
    );
  }
}

/**
 * Guardrail de reporte de verificación (Spec S15):
 * Prohíbe formalmente emitir veredicto 'PASS' cuando el entorno de credenciales está BLOQUEADO.
 */
export function assertValidVerificationVerdict(
  report: LiveVerificationReport,
  claimedVerdict: "PASS" | "BLOQUEADO",
): void {
  if (report.status === "BLOQUEADO" && claimedVerdict === "PASS") {
    throw new InvalidVerificationVerdictError(
      "Violación Spec S15: No se puede emitir veredicto 'PASS' ni inventar resultados cuando el entorno de credenciales está 'BLOQUEADO'.",
    );
  }
}
