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

// ------------------------------------------------------------------------------
// Contratos de Seeds y Datos Sintéticos (CM-FND-012 / RNF-PRI-08)
// ------------------------------------------------------------------------------

/**
 * Marcador explícito obligatorio para todo dato sintético generado en semillas (ADR-003, RNF-PRI-08).
 * Permite distinguir datos ficticios de demostración de cualquier información operativa.
 */
export const SYNTHETIC_SEED_TAG = "DEMO_SYNTHETIC_UNSCH_2026";

/**
 * Identificadores de módulos de seed organizados por bloques arquitectónicos
 */
export enum SeedModuleId {
  F0_FOUNDATIONS = "F0_FOUNDATIONS",
  F1_IDENTITY = "F1_IDENTITY",
  F2_EVALUATIONS = "F2_EVALUATIONS",
  F3_COPILOT = "F3_COPILOT",
  F4_APPOINTMENTS_PREP = "F4_APPOINTMENTS_PREP",
  F5_QR_PASS = "F5_QR_PASS",
  F6_CONTENT = "F6_CONTENT",
}

/**
 * Resultado individual de la ejecución del seed de un módulo
 */
export interface SeedModuleResult {
  moduleId: SeedModuleId | string;
  created: number;
  updated: number;
  skipped: number;
  durationMs: number;
  details?: Record<string, unknown>;
}

/**
 * Reporte global estructurado tras la ejecución del proceso de semillas
 */
export interface SeedExecutionReport {
  success: boolean;
  timestamp: string;
  databaseName: string;
  isReset: boolean;
  modules: SeedModuleResult[];
  totalCreated: number;
  totalUpdated: number;
  totalSkipped: number;
  durationMs: number;
}

/**
 * Estructura de una configuración sintética para system_settings
 */
export interface SyntheticSettingDefinition {
  key: string;
  scope: "SYSTEM" | "DEMO" | "FEATURE_FLAG";
  value: Record<string, unknown> | string | number | boolean;
  isSensitive?: boolean;
}
