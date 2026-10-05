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

// ------------------------------------------------------------------------------
// Matriz de Seguridad, Ownership Central y Permisos (CM-SEC-001 / RNF-SEC-03, 04)
// ------------------------------------------------------------------------------

/**
 * Recursos protegidos del sistema con políticas de autorización diferenciadas
 */
export enum ResourceKind {
  ASSESSMENT_DRAFT = "ASSESSMENT_DRAFT",
  ASSESSMENT = "ASSESSMENT",
  PREPARATION_SHEET = "PREPARATION_SHEET",
  QR_PASS = "QR_PASS",
  RULE_CONFIGURATION = "RULE_CONFIGURATION",
  CRISIS_PROTOCOL = "CRISIS_PROTOCOL",
  CONTENT_RESOURCE = "CONTENT_RESOURCE",
  ADMIN_SETTINGS = "ADMIN_SETTINGS",
  ADMIN_METRICS = "ADMIN_METRICS",
  USER_ACCOUNT = "USER_ACCOUNT",
  AUDIT_EVENT = "AUDIT_EVENT",
}

/**
 * Acciones de operación sobre recursos
 */
export enum PermissionAction {
  READ = "READ",
  CREATE = "CREATE",
  UPDATE = "UPDATE",
  DELETE = "DELETE",
  REVIEW = "REVIEW",
  EXPORT = "EXPORT",
  MANAGE = "MANAGE",
}

/**
 * Contexto de identidad de un usuario autenticado
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  roles: UserRole[];
  status: AccountStatus;
}

/**
 * Petición de evaluación de acceso
 */
export interface AccessRequest {
  user: AuthenticatedUser;
  action: PermissionAction;
  resource: ResourceKind;
  resourceOwnerId?: string;
  isPublicResource?: boolean;
}

/**
 * Resultado de evaluación de acceso
 */
export interface AccessDecision {
  granted: boolean;
  reason?: string;
}

/**
 * Recursos clínicos individuales prohibidos de forma absoluta para el rol ADMIN no clínico.
 * RNF-SEC-03/CA-02: Un administrador jamás puede consultar respuestas individuales de cuestionarios.
 */
export const ADMIN_PROHIBITED_CLINICAL_RESOURCES: readonly ResourceKind[] = [
  ResourceKind.ASSESSMENT_DRAFT,
  ResourceKind.ASSESSMENT,
  ResourceKind.PREPARATION_SHEET,
];

/**
 * Evaluador de permisos y ownership central (dominio puro, independiente de frameworks).
 * Aplica denegación por defecto, validación de cuenta activa, ownership anti-IDOR y aislamiento clínico.
 */
export function evaluateAccessPermission(
  request: AccessRequest,
): AccessDecision {
  const { user, action, resource, resourceOwnerId } = request;

  // 1. Recursos explícitamente públicos
  if (request.isPublicResource) {
    return { granted: true };
  }

  // 2. Denegación absoluta si la cuenta está suspendida o desactivada
  if (user.status === AccountStatus.SUSPENDED) {
    return { granted: false, reason: "ACCOUNT_SUSPENDED" };
  }
  if (user.status === AccountStatus.DEACTIVATED) {
    return { granted: false, reason: "ACCOUNT_DEACTIVATED" };
  }
  if (user.status === AccountStatus.PENDING_VERIFICATION) {
    return { granted: false, reason: "ACCOUNT_PENDING_VERIFICATION" };
  }

  // 3. Salvaguarda de privacidad clínica (RNF-SEC-03/CA-02):
  // Prohibir al rol ADMIN el acceso a fichas y cuestionarios individuales de estudiantes.
  const isClinicalResource =
    ADMIN_PROHIBITED_CLINICAL_RESOURCES.includes(resource);
  if (isClinicalResource && user.roles.includes(UserRole.ADMIN)) {
    // Solo se permite si el admin es simultáneamente el dueño legítimo de su propio recurso como estudiante
    const isOwnStudentResource =
      user.roles.includes(UserRole.STUDENT) &&
      Boolean(resourceOwnerId) &&
      resourceOwnerId === user.id;

    if (!isOwnStudentResource) {
      return {
        granted: false,
        reason: "ADMIN_CLINICAL_ACCESS_PROHIBITED",
      };
    }
  }

  // 4. Recursos privados de estudiantes (Borradores, Evaluaciones, Fichas de visita)
  if (
    resource === ResourceKind.ASSESSMENT_DRAFT ||
    resource === ResourceKind.ASSESSMENT ||
    resource === ResourceKind.PREPARATION_SHEET
  ) {
    if (!user.roles.includes(UserRole.STUDENT)) {
      return { granted: false, reason: "ROLE_NOT_STUDENT" };
    }
    // Verificación obligatoria de propiedad (RNF-SEC-04 / Anti-IDOR)
    if (resourceOwnerId && resourceOwnerId !== user.id) {
      return { granted: false, reason: "OWNERSHIP_VIOLATION_IDOR" };
    }
    return { granted: true };
  }

  // 5. Pase QR (RNF-SEC-03/CA-03):
  // El estudiante puede ver/gestionar su propio pase.
  // El psicólogo autorizado puede consultar un pase para la atención.
  if (resource === ResourceKind.QR_PASS) {
    if (user.roles.includes(UserRole.STUDENT)) {
      if (resourceOwnerId && resourceOwnerId !== user.id) {
        return { granted: false, reason: "OWNERSHIP_VIOLATION_IDOR" };
      }
      return { granted: true };
    }
    if (user.roles.includes(UserRole.PSYCHOLOGIST)) {
      if (action === PermissionAction.READ) {
        return { granted: true };
      }
    }
    return { granted: false, reason: "QR_PASS_ACCESS_DENIED" };
  }

  // 6. Reglas psicométricas y Protocolos de Crisis (DOC-22):
  // Exclusivo para CLINICAL_REVIEWER
  if (
    resource === ResourceKind.RULE_CONFIGURATION ||
    resource === ResourceKind.CRISIS_PROTOCOL
  ) {
    if (user.roles.includes(UserRole.CLINICAL_REVIEWER)) {
      return { granted: true };
    }
    return { granted: false, reason: "ROLE_NOT_CLINICAL_REVIEWER" };
  }

  // 7. Recursos administrativos (Métricas agregadas, Configuraciones, Auditoría)
  if (
    resource === ResourceKind.ADMIN_METRICS ||
    resource === ResourceKind.ADMIN_SETTINGS ||
    resource === ResourceKind.AUDIT_EVENT
  ) {
    if (user.roles.includes(UserRole.ADMIN)) {
      return { granted: true };
    }
    return { granted: false, reason: "ROLE_NOT_ADMIN" };
  }

  // 8. Cuenta de usuario (Perfil propio o gestión admin)
  if (resource === ResourceKind.USER_ACCOUNT) {
    if (resourceOwnerId && resourceOwnerId === user.id) {
      return { granted: true };
    }
    if (user.roles.includes(UserRole.ADMIN)) {
      // El admin puede gestionar cuentas pero no acceder a datos clínicos (ya protegido en paso 3)
      return { granted: true };
    }
    return { granted: false, reason: "USER_ACCOUNT_ACCESS_DENIED" };
  }

  // 9. Contenido educativo / biblioteca
  if (resource === ResourceKind.CONTENT_RESOURCE) {
    if (action === PermissionAction.READ) {
      return { granted: true };
    }
    if (
      user.roles.includes(UserRole.CLINICAL_REVIEWER) ||
      user.roles.includes(UserRole.ADMIN)
    ) {
      return { granted: true };
    }
    return { granted: false, reason: "CONTENT_MANAGEMENT_DENIED" };
  }

  // 10. Denegación por defecto
  return { granted: false, reason: "DEFAULT_DENY" };
}
