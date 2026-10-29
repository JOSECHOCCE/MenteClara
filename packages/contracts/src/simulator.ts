/**
 * ==============================================================================
 * Dominio Simulator / Primera Visita — Contratos Puros (CM-SIM-001 / DOC-09 §8)
 * ==============================================================================
 */

/**
 * Códigos estandarizados de las etapas del recorrido presencial de primera visita.
 * RF-SIM-01, RF-SIM-02, HU-SIM-02/CA-01: Orden estricto del flujo presencial institucional.
 */
export enum SimulatorStageCode {
  REGISTRATION = "REGISTRATION",
  NURSING_TRIAGE = "NURSING_TRIAGE",
  WAITING_ROOM = "WAITING_ROOM",
  PSYCHOLOGY_CONSULTATION = "PSYCHOLOGY_CONSULTATION",
}

/**
 * Orden canónico institucional de las etapas del simulador de primera visita.
 */
export const SIMULATOR_STAGE_ORDER: readonly SimulatorStageCode[] = [
  SimulatorStageCode.REGISTRATION,
  SimulatorStageCode.NURSING_TRIAGE,
  SimulatorStageCode.WAITING_ROOM,
  SimulatorStageCode.PSYCHOLOGY_CONSULTATION,
] as const;

/**
 * Códigos de escenarios mínimos de incertidumbre y preocupación frecuente del estudiante.
 * RF-SIM-03: Mínimo 5 escenarios interactivos documentados.
 */
export enum SimulatorScenarioCode {
  EMBARRASSMENT_REQUESTING_HELP = "EMBARRASSMENT_REQUESTING_HELP",
  DONT_KNOW_WHAT_TO_SAY = "DONT_KNOW_WHAT_TO_SAY",
  DONT_KNOW_NURSING_PROCESS = "DONT_KNOW_NURSING_PROCESS",
  FEAR_OF_BEING_JUDGED = "FEAR_OF_BEING_JUDGED",
  DONT_KNOW_HOW_TO_START_WITH_PSYCHOLOGIST = "DONT_KNOW_HOW_TO_START_WITH_PSYCHOLOGIST",
}

/**
 * Estados del ciclo de vida editorial del simulador.
 */
export enum SimulatorStatus {
  DRAFT = "DRAFT",
  IN_REVIEW = "IN_REVIEW",
  APPROVED = "APPROVED",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

/**
 * Descargo ético y legal institucional para el simulador de primera visita.
 * RF-SIM-01/CA-01, RF-SIM-01/CA-02, HU-SIM-02/CA-02, Ley N° 30947.
 */
export const CANONICAL_SIMULATOR_DISCLAIMER =
  "El Simulador de Primera Visita es una herramienta interactiva y psicoeducativa diseñada para reducir la incertidumbre ante el proceso presencial de atención. " +
  "No constituye una agenda digital de citas ni una cola virtual de atención médica; la atención en el servicio de bienestar universitario se realiza estrictamente de forma manual y presencial por orden de llegada. " +
  "La atención psicológica profesional respeta el secreto profesional y la confidencialidad según la Ley N° 30947, con excepciones ético-legales estrictas en casos de riesgo inminente para la vida o la integridad de la persona o de terceros.";

/**
 * Estructura de un escenario interactivo del simulador.
 */
export interface SimulatorScenarioItem {
  id: string;
  stageId?: string;
  code: SimulatorScenarioCode | string;
  title: string;
  promptMarkdown: string;
  guidanceMarkdown: string;
  suggestedPhrase?: string | null;
  isSuggestedPhraseOptional: boolean;
  displayOrder: number;
  status: SimulatorStatus | string;
  isInstitutionalValidationPending: boolean;
  hasConfidentialityLimitsDisclaimer: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

/**
 * Estructura de una etapa del recorrido presencial del simulador.
 */
export interface SimulatorStageItem {
  id: string;
  code: SimulatorStageCode | string;
  title: string;
  descriptionMarkdown: string;
  displayOrder: number;
  status: SimulatorStatus | string;
  contentVersion: string;
  sourceReference?: string | null;
  isInstitutionalValidationPending: boolean;
  requiresInPersonRegistration: boolean;
  hasDigitalBooking: boolean;
  scenarios: SimulatorScenarioItem[];
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

/**
 * Respuesta completa del recorrido del simulador.
 */
export interface SimulatorStagesResponseDto {
  stages: SimulatorStageItem[];
  disclaimer: string;
  version: string;
}

/**
 * Validador puro: verifica que las etapas sigan el orden institucional estricto.
 */
export function validateSimulatorStageOrder(
  stages: { code: string; displayOrder: number }[]
): boolean {
  if (!stages || stages.length !== SIMULATOR_STAGE_ORDER.length) {
    return false;
  }
  const sorted = [...stages].sort((a, b) => a.displayOrder - b.displayOrder);
  for (let i = 0; i < SIMULATOR_STAGE_ORDER.length; i++) {
    const stage = sorted[i];
    const expectedCode = SIMULATOR_STAGE_ORDER[i];
    if (!stage || stage.code !== expectedCode || stage.displayOrder !== i + 1) {
      return false;
    }
  }
  return true;
}

/**
 * Validador puro: confirma que ninguna etapa promete una agenda digital inexistente.
 * RF-SIM-01/CA-01, HU-SIM-02/CA-02.
 */
export function assertNoDigitalBooking(stage: {
  hasDigitalBooking?: boolean;
  requiresInPersonRegistration?: boolean;
}): boolean {
  if (stage.hasDigitalBooking === true) {
    throw new Error(
      "VIOLATION_RF_SIM_01: El simulador no debe ofrecer una agenda digital inexistente."
    );
  }
  if (stage.requiresInPersonRegistration === false) {
    throw new Error(
      "VIOLATION_RF_SIM_01: Toda etapa presencial debe requerir registro presencial manual."
    );
  }
  return true;
}

/**
 * Validador puro: filtro de publicación activa (excluye borradores, revisiones y archivados).
 * CM-SIM-001 Verificación de aceptación: Lectura excluye contenido viejo / no publicado.
 */
export function isStagePublishedAndActive(stage: { status: string }): boolean {
  return stage.status === SimulatorStatus.PUBLISHED;
}

/**
 * Validador puro: navegación libre e independiente por etapa.
 * RF-SIM-03/CA-03, HU-SIM-05/CA-01: El estudiante puede acceder a cualquier etapa directamente
 * y volver al recorrido sin prerequisitos ni bloqueos.
 */
export function canNavigateDirectlyToStage(
  targetCode: SimulatorStageCode | string,
  availableStages: { code: string; status: string }[]
): boolean {
  const match = availableStages.find(
    (s) => s.code === targetCode && isStagePublishedAndActive(s)
  );
  return Boolean(match);
}

/**
 * Validador puro: verificación de descargo de confidencialidad con límites legales.
 * RF-SIM-03/CA-02, RF-SIM-05/CA-03: No prometer confidencialidad absoluta si existen excepciones de ley.
 */
export function validateConfidentialityDisclaimer(scenario: {
  code: string;
  hasConfidentialityLimitsDisclaimer: boolean;
  guidanceMarkdown: string;
}): boolean {
  if (!scenario.hasConfidentialityLimitsDisclaimer) {
    return false;
  }
  const text = scenario.guidanceMarkdown.toLowerCase();
  const hasLegalLimits =
    text.includes("30947") ||
    text.includes("límite") ||
    text.includes("limite") ||
    text.includes("excepción") ||
    text.includes("excepcion") ||
    text.includes("riesgo vital") ||
    text.includes("secreto profesional");

  const avoidsAbsolutePromise =
    !text.includes("confidencialidad absoluta") &&
    !text.includes("100% secreto sin excepción");

  return hasLegalLimits && avoidsAbsolutePromise;
}

/**
 * Validador puro: frases sugeridas son estrictamente opcionales y no coercitivas.
 * RF-SIM-04/CA-01, RF-SIM-04/CA-02, HU-SIM-03/CA-01.
 */
export function validateSuggestedPhraseIsOptional(scenario: {
  suggestedPhrase?: string | null;
  isSuggestedPhraseOptional: boolean;
}): boolean {
  if (!scenario.isSuggestedPhraseOptional) {
    return false;
  }
  return true;
}

/**
 * Datos canónicos de referencia institucional para el simulador (4 etapas y 5 escenarios mínimos).
 */
export const CANONICAL_SIMULATOR_STAGES_SEED: SimulatorStageItem[] = [
  {
    id: "stage-01-reg",
    code: SimulatorStageCode.REGISTRATION,
    title: "Mesa de Partes y Registro Presencial",
    descriptionMarkdown:
      "Al ingresar al área de Bienestar Universitario, acércate a la ventanilla de atención o recepción. Solicita atención psicológica indicando que deseas orientación o una primera cita. El encargado te solicitará tus datos básicos (código de estudiante y facultad) y registrará tu orden de llegada en el cuaderno institucional manual. No existe una cola virtual ni una agenda en línea: el registro se realiza exclusivamente de forma presencial.",
    displayOrder: 1,
    status: SimulatorStatus.PUBLISHED,
    contentVersion: "1.0.0",
    sourceReference: "Protocolo de Atención en Salud Mental UNMSM/UNSCH - Dirección de Bienestar",
    isInstitutionalValidationPending: false,
    requiresInPersonRegistration: true,
    hasDigitalBooking: false,
    scenarios: [
      {
        id: "scen-01-embarrassment",
        stageId: "stage-01-reg",
        code: SimulatorScenarioCode.EMBARRASSMENT_REQUESTING_HELP,
        title: "Me da vergüenza solicitar atención en recepción",
        promptMarkdown:
          "Temo que otras personas en la fila escuchen que voy al psicólogo o que el encargado me pregunte cosas íntimas en voz alta.",
        guidanceMarkdown:
          "El personal administrativo está instruido para respetar la privacidad de los usuarios. Solo necesitas pedir una consulta general o decir que vas a orientación psicológica; no tienes obligación de explicar los motivos de tu consulta en ventanilla.",
        suggestedPhrase: "Buenos días, quisiera registrarme para una orientación psicológica por favor.",
        isSuggestedPhraseOptional: true,
        displayOrder: 1,
        status: SimulatorStatus.PUBLISHED,
        isInstitutionalValidationPending: false,
        hasConfidentialityLimitsDisclaimer: true,
      },
      {
        id: "scen-02-dont-know-say",
        stageId: "stage-01-reg",
        code: SimulatorScenarioCode.DONT_KNOW_WHAT_TO_SAY,
        title: "No sé qué decir al encargado de ventanilla",
        promptMarkdown:
          "Siento que me voy a bloquear al momento de hablar con el personal de recepción.",
        guidanceMarkdown:
          "No necesitas dar discursos elaborados ni justificar tu estado de ánimo ante recepción. Una frase breve y directa es suficiente para registrar tu turno.",
        suggestedPhrase: "Hola, deseo inscribirme para atención con el profesional de psicología.",
        isSuggestedPhraseOptional: true,
        displayOrder: 2,
        status: SimulatorStatus.PUBLISHED,
        isInstitutionalValidationPending: false,
        hasConfidentialityLimitsDisclaimer: true,
      },
    ],
  },
  {
    id: "stage-02-nursing",
    code: SimulatorStageCode.NURSING_TRIAGE,
    title: "Enfermería y Triaje Institucional",
    descriptionMarkdown:
      "Luego del registro, serás derivado al módulo de enfermería o triaje. El personal de enfermería te tomará las funciones vitales (presión arterial, frecuencia cardíaca, peso y temperatura). Este paso forma parte del protocolo general de salud física y mental para descartar afecciones orgánicas antes de la consulta especializada.",
    displayOrder: 2,
    status: SimulatorStatus.PUBLISHED,
    contentVersion: "1.0.0",
    sourceReference: "Manual de Procedimientos de Triaje en Servicios Médicos Universitarios",
    isInstitutionalValidationPending: false,
    requiresInPersonRegistration: true,
    hasDigitalBooking: false,
    scenarios: [
      {
        id: "scen-03-nursing-process",
        stageId: "stage-02-nursing",
        code: SimulatorScenarioCode.DONT_KNOW_NURSING_PROCESS,
        title: "No sé qué ocurrirá en enfermería o por qué me miden la presión",
        promptMarkdown:
          "Si vengo por un tema emocional o estrés, ¿por qué tengo que pasar por enfermería y pesaje?",
        guidanceMarkdown:
          "El triaje físico es rutinario y obligatorio para todo paciente que ingresa a los consultorios de bienestar. Permite comprobar que tus síntomas físicos (como taquicardias o mareos por ansiedad) no tengan un origen biológico agudo. Dura usualmente menos de 5 minutos.",
        suggestedPhrase: "Vengo derivado de recepción para el triaje antes de psicología.",
        isSuggestedPhraseOptional: true,
        displayOrder: 1,
        status: SimulatorStatus.PUBLISHED,
        isInstitutionalValidationPending: false,
        hasConfidentialityLimitsDisclaimer: true,
      },
    ],
  },
  {
    id: "stage-03-waiting",
    code: SimulatorStageCode.WAITING_ROOM,
    title: "Sala de Espera y Preparación Personal",
    descriptionMarkdown:
      "Una vez completado el triaje, pasarás a la sala de espera frente a los consultorios de psicología. El llamado se realiza de forma ordenada según el orden de llegada registrado. Puedes aprovechar estos minutos para repasar tu checklist personal o tus notas voluntarias si decidiste prepararlas.",
    displayOrder: 3,
    status: SimulatorStatus.PUBLISHED,
    contentVersion: "1.0.0",
    sourceReference: "Guía de Acogida y Confort en Salas de Espera Institucionales",
    isInstitutionalValidationPending: false,
    requiresInPersonRegistration: true,
    hasDigitalBooking: false,
    scenarios: [
      {
        id: "scen-04-fear-judged",
        stageId: "stage-03-waiting",
        code: SimulatorScenarioCode.FEAR_OF_BEING_JUDGED,
        title: "Tengo miedo de que me juzguen o me consideren débil",
        promptMarkdown:
          "Estando en la sala de espera me pregunto si es un error estar aquí o si el psicólogo pensará mal de mí.",
        guidanceMarkdown:
          "El espacio psicológico es estrictamente no punitivo y desestigmatizante. El profesional está capacitado para escucharte sin juzgar tus experiencias, creencias u orientación. Conforme a la Ley N° 30947, tus datos de salud están amparados por el secreto profesional; las únicas excepciones legales ocurren si existe un riesgo inminente de daño para tu vida o la de terceras personas.",
        suggestedPhrase: null,
        isSuggestedPhraseOptional: true,
        displayOrder: 1,
        status: SimulatorStatus.PUBLISHED,
        isInstitutionalValidationPending: false,
        hasConfidentialityLimitsDisclaimer: true,
      },
    ],
  },
  {
    id: "stage-04-psychology",
    code: SimulatorStageCode.PSYCHOLOGY_CONSULTATION,
    title: "Atención y Consulta con el Psicólogo",
    descriptionMarkdown:
      "El profesional de psicología te llamará a su consultorio privado. Durante esta primera visita presencial, explorarán conjuntamente lo que te ocurre, resolverán dudas inmediatas y acordarán los pasos siguientes. No estás obligado a responder preguntas que te incomoden ni a compartir información que prefieras reservar.",
    displayOrder: 4,
    status: SimulatorStatus.PUBLISHED,
    contentVersion: "1.0.0",
    sourceReference: "Código de Ética del Colegio de Psicólogos del Perú y Ley de Salud Mental N° 30947",
    isInstitutionalValidationPending: false,
    requiresInPersonRegistration: true,
    hasDigitalBooking: false,
    scenarios: [
      {
        id: "scen-05-start-psychologist",
        stageId: "stage-04-psychology",
        code: SimulatorScenarioCode.DONT_KNOW_HOW_TO_START_WITH_PSYCHOLOGIST,
        title: "No sé cómo empezar a hablar con el psicólogo",
        promptMarkdown:
          "Siento que tengo muchos problemas acumulados y no sabré por cuál comenzar.",
        guidanceMarkdown:
          "El psicólogo guiará la conversación con preguntas sencillas para ayudarte a ordenar tus pensamientos. Puedes empezar simplemente diciendo cómo te has sentido en los últimos días o qué situación reciente te motivó a acudir.",
        suggestedPhrase: "No sé muy bien por dónde empezar, pero últimamente me he sentido muy abrumado con los estudios.",
        isSuggestedPhraseOptional: true,
        displayOrder: 1,
        status: SimulatorStatus.PUBLISHED,
        isInstitutionalValidationPending: false,
        hasConfidentialityLimitsDisclaimer: true,
      },
    ],
  },
];
