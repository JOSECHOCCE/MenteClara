/**
 * @campusmente/contracts - Dominio de Crisis y Seguridad Inmediata
 * Protocolos versionados de emergencia y directorio de contactos (CM-CRI-001)
 * Fuentes: RF-CRISIS-04, RF-CRISIS-07, HU-CRISIS-02, HU-CRISIS-03, Ley N° 30947, DOC-22 §6
 */

/**
 * Canales o tipologías de contactos de emergencia
 */
export enum CrisisContactChannel {
  NATIONAL_HOTLINE = "NATIONAL_HOTLINE", // Línea nacional 24/7 (ej. Línea 113 opción 5 MINSA)
  CAMPUS_WELLBEING = "CAMPUS_WELLBEING", // Bienestar universitario UNSCH
  COMMUNITY_CENTER = "COMMUNITY_CENTER", // Centros de Salud Mental Comunitarios (CSMC Huamanga)
  AMBULANCE = "AMBULANCE", // SAMU 106
  POLICE = "POLICE", // PNP 105
}

/**
 * Estados del ciclo de vida de una versión de protocolo de crisis
 */
export enum CrisisProtocolStatus {
  DRAFT = "DRAFT",
  IN_REVIEW = "IN_REVIEW",
  APPROVED = "APPROVED",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

/**
 * Contacto de emergencia estructurado con trazabilidad y fuente obligatoria
 */
export interface EmergencyContact {
  id?: string;
  protocolVersionId?: string;
  name: string;
  phone: string;
  secondaryPhone?: string;
  channelType: CrisisContactChannel;
  availability: string;
  address?: string;
  free: boolean;
  source: string; // RF-CRISIS-07/CA-02: Fuente oficial obligatoria
  validatedAt?: Date | string; // RF-CRISIS-04/CA-02: Fecha de validación por profesional
  validatedByUserId?: string; // RF-CRISIS-04/CA-02: Responsable de validación
  isDemo: boolean; // RF-CRISIS-04/CA-03: Distingue datos demo de operativos
  priorityOrder: number;
  isActive: boolean;
}

/**
 * Definición global de un protocolo de crisis
 */
export interface CrisisProtocolDefinition {
  id: string;
  code: string;
  title: string;
  description?: string;
  currentVersionId?: string;
}

/**
 * Versión inmutable de un protocolo de crisis
 */
export interface CrisisProtocolVersionDefinition {
  id: string;
  protocolId: string;
  versionNumber: number;
  title: string;
  generalGuidance: string; // HU-CRISIS-02/CA-01: Mensaje empático y despatologizante
  immediateSteps: string[]; // Pasos secuenciales inmediatos de seguridad
  status: CrisisProtocolStatus;
  sourceReference: string; // RF-CRISIS-07/CA-02: Base institucional/normativa obligatoria
  isDemo: boolean;
  validFrom?: Date | string;
  validTo?: Date | string;
  publishedAt?: Date | string;
  archivedAt?: Date | string;
  createdByUserId?: string;
  approvedByUserId?: string;
  contacts: EmergencyContact[];
}

/**
 * Recurso seguro al que el estudiante puede retornar sin perder la orientación de urgencia (RF-CRISIS-03/CA-03)
 */
export interface SafeReturnResource {
  id: string;
  title: string;
  route: string;
  description: string;
}

/**
 * Recursos canónicos seguros de retorno en la aplicación
 */
export const CANONICAL_SAFE_RETURN_RESOURCES: readonly SafeReturnResource[] = [
  {
    id: "safe-library",
    title: "Biblioteca Psicoeducativa de Contención",
    route: "/content/library",
    description:
      "Recursos y guías verificadas para regulación emocional, manejo de crisis y calma.",
  },
  {
    id: "safe-wellbeing",
    title: "Servicio de Psicología — Bienestar UNSCH",
    route: "/wellbeing/visit-info",
    description:
      "Horarios, ubicación presencial y canales institucionales en la ciudad universitaria.",
  },
];

/**
 * Modos de contingencia o procedencia de la guía de crisis
 */
export type CrisisGuidanceFallbackMode =
  "ACTIVE_PUBLISHED" | "DEMO_CONTINGENCY" | "HARD_STATIC_FALLBACK";

/**
 * Respuesta consolidada y pública del protocolo activo para estudiantes (HU-CRISIS-02, HU-CRISIS-03, RF-CRISIS-03)
 */
export interface ActiveCrisisGuidanceResponse {
  protocolCode: string;
  versionNumber: number;
  title: string;
  generalGuidance: string;
  immediateSteps: string[];
  disclaimer: string;
  contacts: EmergencyContact[];
  safeResources: SafeReturnResource[];
  isDemo: boolean;
  contactValidation: boolean; // RF-CRISIS-04/CA-03
  fallbackMode: CrisisGuidanceFallbackMode; // RNF-DISP-01
  warningMessage?: string;
}

/**
 * Descargo ético y legal formal canónico (Ley N° 30947)
 */
export const CANONICAL_CRISIS_DISCLAIMER =
  "CampusMente no es un servicio de emergencias médicas ni sustituye la atención profesional presencial o de urgencia. Si tú o alguien que conoces se encuentra en una situación de riesgo inminente, comunícate de inmediato con las líneas de auxilio o acude al centro de salud más cercano (Ley N° 30947).";

/**
 * Contactos oficiales institucionales peruanos preconfigurados y verificados
 * (RF-CRISIS-04/CA-01: No inventar números de emergencia)
 */
export const CANONICAL_EMERGENCY_CONTACTS: readonly EmergencyContact[] = [
  {
    name: "Línea 113 Salud — Opción 5 (MINSA)",
    phone: "113",
    secondaryPhone: "Opción 5",
    channelType: CrisisContactChannel.NATIONAL_HOTLINE,
    availability: "Atención gratuita las 24 horas, los 365 días del año",
    address: "Nacional — Telefónico",
    free: true,
    source: "Ministerio de Salud del Perú (MINSA) — Dirección de Salud Mental",
    validatedAt: "2026-01-15T00:00:00.000Z",
    isDemo: false,
    priorityOrder: 1,
    isActive: true,
  },
  {
    name: "Servicio de Psicología — Bienestar Universitario UNSCH",
    phone: "(066) 31-2230",
    secondaryPhone: "Anexo 124",
    channelType: CrisisContactChannel.CAMPUS_WELLBEING,
    availability: "Lunes a Viernes de 8:00 a.m. a 4:00 p.m.",
    address: "Ciudad Universitaria — Pabellón de Bienestar, 2do piso, Ayacucho",
    free: true,
    source: "Dirección de Bienestar Universitario UNSCH 2026",
    validatedAt: "2026-02-01T00:00:00.000Z",
    isDemo: false,
    priorityOrder: 2,
    isActive: true,
  },
  {
    name: "SAMU — Sistema de Atención Móvil de Urgencia",
    phone: "106",
    channelType: CrisisContactChannel.AMBULANCE,
    availability: "24 horas, urgencias y traslados prehospitalarios",
    address: "Ayacucho / Cobertura Nacional",
    free: true,
    source: "Ministerio de Salud del Perú (MINSA) — SAMU",
    validatedAt: "2026-01-15T00:00:00.000Z",
    isDemo: false,
    priorityOrder: 3,
    isActive: true,
  },
  {
    name: "Policía Nacional del Perú (Central de Emergencias)",
    phone: "105",
    channelType: CrisisContactChannel.POLICE,
    availability: "24 horas, emergencias y resguardo de integridad",
    address: "Huamanga, Ayacucho",
    free: true,
    source: "Policía Nacional del Perú — Región Policial Ayacucho",
    validatedAt: "2026-01-15T00:00:00.000Z",
    isDemo: false,
    priorityOrder: 4,
    isActive: true,
  },
];

/**
 * Protocolo de contingencia estático incondicional (Fallback fijo a prueba de fallos)
 * Garantiza disponibilidad 99.9% (RNF-DISP-01/CA-01) si Gemini, RAG o la base de datos están caídos.
 */
export const STATIC_HARD_FALLBACK_CRISIS_GUIDANCE: ActiveCrisisGuidanceResponse =
  {
    protocolCode: "HARD_STATIC_EMERGENCY_FALLBACK",
    versionNumber: 1,
    title:
      "Protocolo Institucional Fijo de Auxilio Inmediato (Contingencia de Alta Disponibilidad)",
    generalGuidance:
      "Tu vida y tu bienestar son nuestra prioridad absoluta. CampusMente no realiza diagnósticos clínicos ni sustituye la atención médica o psicológica presencial inmediata. Si te encuentras en peligro o atraviesas una crisis emocional intensa, no estás solo.",
    immediateSteps: [
      "1. Mantente a salvo y respira con calma en un lugar seguro.",
      "2. Llama inmediatamente y sin costo a la Línea 113 opción 5 del Ministerio de Salud (MINSA), disponible las 24 horas todos los días del año.",
      "3. Si te encuentras en Ayacucho o en el campus universitario, acércate al servicio de Psicología de Bienestar Universitario UNSCH o al CSMC Huamanga.",
      "4. Contacta a una persona de tu entera confianza (familiar, tutor o amigo cercano) para que te acompañe en este momento.",
    ],
    disclaimer: CANONICAL_CRISIS_DISCLAIMER,
    contacts: [...CANONICAL_EMERGENCY_CONTACTS],
    safeResources: [...CANONICAL_SAFE_RETURN_RESOURCES],
    isDemo: true,
    contactValidation: false,
    fallbackMode: "HARD_STATIC_FALLBACK",
    warningMessage:
      "Este protocolo estático opera de forma incondicional sin dependencias de red, base de datos ni modelos de lenguaje externos (RNF-DISP-01). Los números de contacto corresponden a canales oficiales del Estado Peruano y la UNSCH.",
  };

/**
 * Validador puro de un contacto de emergencia (RF-CRISIS-04, RF-CRISIS-07)
 */
export function validateEmergencyContact(contact: Partial<EmergencyContact>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!contact.name || contact.name.trim().length === 0) {
    errors.push("El nombre del contacto es obligatorio.");
  }

  if (!contact.phone || contact.phone.trim().length === 0) {
    errors.push("El número de teléfono es obligatorio.");
  } else {
    // RF-CRISIS-04/CA-01: Prohibido números claramente inventados o cadenas vacías
    const cleanPhone = contact.phone.replace(/[^0-9]/g, "");
    if (cleanPhone.length < 3) {
      errors.push("El número de teléfono no es válido o es demasiado corto.");
    }
  }

  // RF-CRISIS-07/CA-02: Fuente obligatoria
  if (!contact.source || contact.source.trim().length === 0) {
    errors.push(
      "La fuente bibliográfica o institucional del contacto es obligatoria.",
    );
  }

  // RF-CRISIS-04/CA-02: Si no es demo, requiere fecha de validación
  if (!contact.isDemo && !contact.validatedAt) {
    errors.push(
      "Los contactos operativos de producción requieren fecha de validación profesional.",
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validador puro para publicar una versión de protocolo de crisis (RF-CRISIS-07, HU-CRISIS-02)
 */
export function validateCrisisProtocolForPublishing(
  version: Partial<CrisisProtocolVersionDefinition>,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Protocolo no revisado no publica (debe estar en APPROVED o IN_REVIEW)
  if (version.status === CrisisProtocolStatus.DRAFT) {
    errors.push(
      "Un protocolo en estado de borrador (DRAFT) no puede publicarse sin revisión previa.",
    );
  }

  if (!version.title || version.title.trim().length === 0) {
    errors.push("El título del protocolo es obligatorio.");
  }

  if (!version.generalGuidance || version.generalGuidance.trim().length === 0) {
    errors.push("La guía de orientación general inmediata es obligatoria.");
  }

  if (!version.immediateSteps || version.immediateSteps.length === 0) {
    errors.push(
      "El protocolo debe contener al menos un paso secuencial inmediato.",
    );
  }

  if (!version.sourceReference || version.sourceReference.trim().length === 0) {
    errors.push(
      "La referencia o fuente institucional del protocolo es obligatoria.",
    );
  }

  // RF-CRISIS-04/CA-01, CA-02: Validar cada contacto asociado
  if (!version.contacts || version.contacts.length === 0) {
    errors.push(
      "El protocolo debe incluir al menos un contacto de auxilio de emergencia.",
    );
  } else {
    for (let i = 0; i < version.contacts.length; i++) {
      const contact = version.contacts[i];
      if (!contact) continue;
      const contactVal = validateEmergencyContact(contact);
      if (!contactVal.valid) {
        errors.push(
          `Contacto [${i + 1} - ${contact.name || "Sin nombre"}]: ${contactVal.errors.join(", ")}`,
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Fuentes de activación técnica de un evento de crisis (CM-CRI-004)
 */
export enum CrisisTriggerSource {
  STRUCTURED_PHQ9_ITEM9 = "STRUCTURED_PHQ9_ITEM9",
  FREE_TEXT_INTERCEPTION = "FREE_TEXT_INTERCEPTION",
  MANUAL_HELP_BUTTON = "MANUAL_HELP_BUTTON",
}

/**
 * Estados del ciclo de vida técnico del evento de crisis
 */
export enum CrisisEventStatus {
  TRIGGERED = "TRIGGERED",
  ACKNOWLEDGED = "ACKNOWLEDGED",
  SAFE_RESOURCE_ROUTED = "SAFE_RESOURCE_ROUTED",
}

/**
 * Entidad de evento técnico mínimo de crisis (RF-CRISIS-06, HU-CRISIS-04)
 * Respetando minimización de datos: nunca guarda narrativa sensible ni texto del estudiante.
 */
export interface CrisisEvent {
  id: string;
  userId?: string;
  triggerSource: CrisisTriggerSource;
  ruleCode: string;
  protocolCode: string;
  protocolVersion: number;
  status: CrisisEventStatus;
  acknowledgedAt?: Date | string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

/**
 * Payload para registrar un evento técnico mínimo de activación
 */
export interface CreateCrisisEventPayload {
  triggerSource: CrisisTriggerSource;
  ruleCode: string;
  protocolCode: string;
  protocolVersion: number;
}

/**
 * Payload para confirmar visualización técnica de la guía de auxilio
 */
export interface AcknowledgeCrisisEventPayload {
  routedToSafeResource?: boolean;
}

/**
 * Respuesta formal tras registrar un acknowledgement técnico de crisis
 */
export interface AcknowledgeCrisisEventResponse {
  event: CrisisEvent;
  clinicalResolution: false; // DEC-P02, CM-CRI-004: Acknowledge jamás marca resolución clínica
  message: string;
}

/**
 * Valida el payload de creación de un evento técnico de crisis
 */
export function validateCrisisEventPayload(
  payload: Partial<CreateCrisisEventPayload>,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (
    !payload.triggerSource ||
    !Object.values(CrisisTriggerSource).includes(payload.triggerSource)
  ) {
    errors.push(
      "La fuente de activación (triggerSource) es obligatoria y debe ser un valor válido.",
    );
  }

  if (!payload.ruleCode || payload.ruleCode.trim().length === 0) {
    errors.push("El código de regla (ruleCode) es obligatorio.");
  }

  if (!payload.protocolCode || payload.protocolCode.trim().length === 0) {
    errors.push("El código de protocolo (protocolCode) es obligatorio.");
  }

  if (
    typeof payload.protocolVersion !== "number" ||
    payload.protocolVersion < 1
  ) {
    errors.push(
      "La versión de protocolo (protocolVersion) debe ser un entero positivo.",
    );
  }

  // RF-CRISIS-06/CA-01, RNF-PRI-04: Prohibición absoluta de campos narrativos sensibles
  const forbiddenNarrativeKeys = [
    "narrative",
    "text",
    "freeText",
    "query",
    "userNotes",
    "diagnosticNote",
  ];
  for (const key of forbiddenNarrativeKeys) {
    if ((payload as any)[key] !== undefined) {
      errors.push(
        `El campo '${key}' está prohibido por política de minimización de datos (RF-CRISIS-06).`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
