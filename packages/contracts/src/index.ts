/**
 * @campusmente/contracts
 * Contratos de dominio puros e independientes de frameworks o persistencia.
 * Prohibido importar NestJS, Prisma u otras herramientas de infraestructura aquí.
 */

// Roles de usuario del sistema
export enum UserRole {
  STUDENT = "STUDENT",
  PSYCHOLOGIST = "PSYCHOLOGIST",
  ADMIN = "ADMIN",
  CLINICAL_REVIEWER = "CLINICAL_REVIEWER",
}

// Estados de cuenta
export enum AccountStatus {
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
  PENDING_VERIFICATION = "PENDING_VERIFICATION",
  DEACTIVATED = "DEACTIVATED",
}

// Instrumentos psicométricos estructurados autorizados
export enum InstrumentCode {
  PHQ9 = "PHQ9",
  GAD7 = "GAD7",
}

// Clasificación de señales orientativas (NO diagnósticos)
export enum OrientationLevel {
  MINIMAL = "MINIMAL",
  MILD = "MILD",
  MODERATE = "MODERATE",
  HIGH = "HIGH",
  CRITICAL = "CRITICAL",
}

// Los seis únicos códigos autorizados para el copiloto LLM (DOC-10, 11, 14, 22)
export enum CopilotTaskCode {
  UNDERSTAND_ORIENTATION = "UNDERSTAND_ORIENTATION",
  KNOW_VISIT_PROCESS = "KNOW_VISIT_PROCESS",
  PREPARE_VISIT = "PREPARE_VISIT",
  ORGANIZE_QUESTIONS = "ORGANIZE_QUESTIONS",
  EXPLORE_RESOURCE = "EXPLORE_RESOURCE",
  GUIDED_BASIC_EXERCISE = "GUIDED_BASIC_EXERCISE",
}

// Estados del ciclo de vida de contenido versionado y configuraciones
export enum ContentLifecycleStatus {
  DRAFT = "DRAFT",
  IN_REVIEW = "IN_REVIEW",
  APPROVED = "APPROVED",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

// Decisiones de revisión clínica y editorial
export enum ReviewDecision {
  APPROVED = "APPROVED",
  CHANGES_REQUESTED = "CHANGES_REQUESTED",
  REJECTED = "REJECTED",
}

// Estados del pase QR
export enum QrPassStatus {
  ACTIVE = "ACTIVE",
  CONSULTED = "CONSULTED",
  REVOKED = "REVOKED",
  EXPIRED = "EXPIRED",
}

// Campos autorizados que el estudiante puede seleccionar voluntariamente para compartir en el QR
export enum QrShareableField {
  ORIENTATION_LEVEL = "ORIENTATION_LEVEL",
  SELECTED_TOPICS = "SELECTED_TOPICS",
  CONCERNS = "CONCERNS",
  QUESTIONS = "QUESTIONS",
  GOALS = "GOALS",
}

// Formato canónico de error de la API (DOC-22 sección 3)
export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    requestId: string;
    fieldErrors?: Array<{
      field: string;
      code: string;
    }>;
  };
}

// Variante de respuesta especial ante crisis (código HTTP 422 CRISIS_ROUTED)
export interface CrisisGuidance {
  protocolVersionId?: string;
  message: string;
  contacts: Array<{
    label: string;
    value?: string;
    source?: string;
    demo: boolean;
  }>;
  demo: boolean;
  contactValidation: string;
}

export interface CrisisRoutedResponse {
  error: {
    code: "CRISIS_ROUTED";
    message: string;
    requestId: string;
  };
  data: {
    outcome: "CRISIS";
    guidance: CrisisGuidance;
    assessmentId?: string;
  };
}

// Formato de paginación canónico
export interface PaginatedResponse<T> {
  items: T[];
  nextCursor?: string;
  total?: number;
}
