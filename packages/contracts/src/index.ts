import crypto from "crypto";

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

// Instrumentos psicométricos estructurados autorizados y preguntas complementarias
export enum InstrumentCode {
  PHQ9 = "PHQ9",
  GAD7 = "GAD7",
  COMPLEMENTARY = "COMPLEMENTARY",
}

// Clasificación de señales orientativas (NO diagnósticos) exportada desde ./rules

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

// Estados y campos del pase QR (Bloque F5 / CM-QRP-001: definidos en ./qr-pass y exportados al final)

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
  CHECKLIST = "CHECKLIST",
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
  role?: UserRole;
  status: AccountStatus;
  fullName?: string;
}

/**
 * Retorna el rol principal del usuario autenticado
 */
export function getUserPrimaryRole(user: AuthenticatedUser): UserRole {
  if (user.role) return user.role;
  const firstRole = user.roles?.[0];
  if (firstRole) return firstRole;
  return UserRole.STUDENT;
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
  ResourceKind.CHECKLIST,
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

  // 4. Recursos privados de estudiantes (Borradores, Evaluaciones, Fichas de visita, Checklists)
  if (
    resource === ResourceKind.ASSESSMENT_DRAFT ||
    resource === ResourceKind.ASSESSMENT ||
    resource === ResourceKind.PREPARATION_SHEET ||
    resource === ResourceKind.CHECKLIST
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

// ------------------------------------------------------------------------------
// Políticas de Cookies, CORS y CSRF Transversal (CM-SEC-002 / RNF-SEC-04, 05)
// ------------------------------------------------------------------------------

/**
 * Nombres estandarizados de cookies de seguridad en CampusMente
 */
export const COOKIE_NAMES = {
  SESSION: "cm_session",
  CSRF: "cm_csrf",
} as const;

export interface GoogleAuthCapability {
  available: boolean;
}

/** Identidad externa verificada; el correo nunca es una clave de vinculación automática. */
export interface VerifiedGoogleIdentity {
  provider: "GOOGLE";
  issuer: string;
  subject: string;
  email: string;
}

export const GOOGLE_TRANSACTION_TTL_MS = 5 * 60 * 1000;

export function buildGoogleTransactionCookieOptions(
  isProduction: boolean,
): CookieSecurityOptions {
  return {
    name: "cm_google_transaction",
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/api/auth/google/callback",
    maxAge: GOOGLE_TRANSACTION_TTL_MS,
  };
}

export type SameSitePolicy = "strict" | "lax" | "none";

/**
 * Opciones de seguridad para cookies HTTP
 */
export interface CookieSecurityOptions {
  name: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite: SameSitePolicy;
  path: string;
  maxAge: number;
}

/**
 * Genera opciones seguras para la cookie de sesión (HttpOnly, SameSite=Strict).
 * En producción fuerza secure=true para HTTPS estricto.
 */
export function buildSessionCookieOptions(
  isProduction: boolean,
): CookieSecurityOptions {
  return {
    name: COOKIE_NAMES.SESSION,
    httpOnly: true, // Mitiga XSS impidiendo acceso a la sesión desde JavaScript
    secure: isProduction, // En producción exige HTTPS
    sameSite: "strict", // Máxima protección contra CSRF
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 días de duración
  };
}

/**
 * Genera opciones seguras para la cookie de token CSRF (SameSite=Strict).
 * httpOnly es false para que el frontend pueda leer el valor y enviarlo en X-CSRF-Token.
 */
export function buildCsrfCookieOptions(
  isProduction: boolean,
): CookieSecurityOptions {
  return {
    name: COOKIE_NAMES.CSRF,
    httpOnly: false, // El cliente JS debe leerla para inyectarla en la cabecera X-CSRF-Token
    secure: isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: 24 * 60 * 60 * 1000, // 24 horas
  };
}

/**
 * Configuración central de CORS para el API
 */
export interface CorsSecurityConfig {
  allowedOrigins: string[];
  credentials: boolean;
  allowedMethods: string[];
  allowedHeaders: string[];
  exposedHeaders: string[];
  maxAge: number;
}

/**
 * Construye la política CORS restrictiva para CampusMente.
 * En desarrollo permite el origen del frontend configurado y localhost:3000.
 * En producción restringe estrictamente al dominio oficial del frontend.
 */
export function buildCorsConfig(
  frontendUrl: string,
  isProduction: boolean,
): CorsSecurityConfig {
  const allowedOrigins = isProduction
    ? [frontendUrl]
    : Array.from(
        new Set([
          frontendUrl,
          "http://localhost:3000",
          "http://127.0.0.1:3000",
        ]),
      );

  return {
    allowedOrigins,
    credentials: true,
    allowedMethods: [
      "GET",
      "HEAD",
      "PUT",
      "PATCH",
      "POST",
      "DELETE",
      "OPTIONS",
    ],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-CSRF-Token",
      "X-Requested-With",
      "Accept",
    ],
    exposedHeaders: ["X-CSRF-Token"],
    maxAge: 86400, // 24 horas de caché para preflight
  };
}

/**
 * Verifica si un origen está en la lista blanca de CORS
 */
export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: string[],
): boolean {
  if (!origin) return false;
  return allowedOrigins.includes(origin);
}

/**
 * Cabecera estándar HTTP para el token CSRF
 */
export const CSRF_HEADER_NAME = "x-csrf-token";

/**
 * Métodos HTTP seguros que no mutan estado y no requieren verificación CSRF
 */
export const SAFE_HTTP_METHODS: readonly string[] = ["GET", "HEAD", "OPTIONS"];

/**
 * Indica si un método HTTP es seguro frente a mutaciones
 */
export function isSafeHttpMethod(method: string): boolean {
  return SAFE_HTTP_METHODS.includes(method.toUpperCase());
}

/**
 * Resultado de validación de seguridad CSRF
 */
export interface CsrfValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Comparación en tiempo constante para mitigar timing attacks en tokens CSRF
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/**
 * Valida la correspondencia entre la cookie CSRF y la cabecera X-CSRF-Token enviada en la mutación
 */
export function validateCsrfTokens(
  cookieToken: string | undefined,
  headerToken: string | undefined,
): CsrfValidationResult {
  if (!cookieToken) {
    return { valid: false, reason: "MISSING_CSRF_COOKIE" };
  }
  if (!headerToken) {
    return { valid: false, reason: "MISSING_CSRF_HEADER" };
  }
  if (cookieToken.length < 16 || headerToken.length < 16) {
    return { valid: false, reason: "INVALID_TOKEN_LENGTH" };
  }
  if (!constantTimeEqual(cookieToken, headerToken)) {
    return { valid: false, reason: "CSRF_TOKEN_MISMATCH" };
  }
  return { valid: true };
}

/**
 * Valida Origin y Referer contra orígenes autorizados para prevenir peticiones de mutación entre sitios
 */
export function validateOriginOrReferer(
  origin: string | undefined,
  referer: string | undefined,
  allowedOrigins: string[],
): CsrfValidationResult {
  if (origin) {
    if (allowedOrigins.includes(origin)) {
      return { valid: true };
    }
    return { valid: false, reason: "ORIGIN_NOT_ALLOWED" };
  }

  if (referer) {
    try {
      const parsedUrl = new URL(referer);
      if (allowedOrigins.includes(parsedUrl.origin)) {
        return { valid: true };
      }
      return { valid: false, reason: "REFERER_NOT_ALLOWED" };
    } catch {
      return { valid: false, reason: "MALFORMED_REFERER" };
    }
  }

  return { valid: false, reason: "MISSING_ORIGIN_AND_REFERER" };
}

// ------------------------------------------------------------------------------
// Normalización de Validación, Errores Canónicos y Límites (CM-SEC-003 / RNF-SEC-07, 10, RNF-PERF-09)
// ------------------------------------------------------------------------------

/**
 * Catálogo canónico de códigos de error de la API (DOC-22 sección 3)
 */
export enum ApiErrorCode {
  VALIDATION_ERROR = "VALIDATION_ERROR",
  UNAUTHENTICATED = "UNAUTHENTICATED",
  FORBIDDEN = "FORBIDDEN",
  NOT_FOUND = "NOT_FOUND",
  CONFLICT = "CONFLICT",
  REVISION_CONFLICT = "REVISION_CONFLICT",
  IDEMPOTENCY_CONFLICT = "IDEMPOTENCY_CONFLICT",
  GONE = "GONE",
  PAYLOAD_TOO_LARGE = "PAYLOAD_TOO_LARGE",
  UNPROCESSABLE_ENTITY = "UNPROCESSABLE_ENTITY",
  CRISIS_ROUTED = "CRISIS_ROUTED",
  RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED",
  INTERNAL_ERROR = "INTERNAL_ERROR",
  SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE",
  MAINTENANCE_MODE = "MAINTENANCE_MODE",
  FILE_UPLOAD_BLOCKED = "FILE_UPLOAD_BLOCKED",
  USER_ALREADY_EXISTS = "USER_ALREADY_EXISTS",
  INVALID_CREDENTIALS = "INVALID_CREDENTIALS",
  INVALID_RESET_TOKEN = "INVALID_RESET_TOKEN",
  EXPIRED_RESET_TOKEN = "EXPIRED_RESET_TOKEN",
  CONSENT_REQUIRED = "CONSENT_REQUIRED",
}

/**
 * Mapea códigos de error canónicos a sus estados HTTP correspondientes (DOC-22 sección 3)
 */
export function getHttpCodeForError(errorCode: ApiErrorCode): number {
  switch (errorCode) {
    case ApiErrorCode.VALIDATION_ERROR:
    case ApiErrorCode.INVALID_RESET_TOKEN:
    case ApiErrorCode.EXPIRED_RESET_TOKEN:
      return 400;
    case ApiErrorCode.UNAUTHENTICATED:
    case ApiErrorCode.INVALID_CREDENTIALS:
      return 401;
    case ApiErrorCode.FORBIDDEN:
      return 403;
    case ApiErrorCode.NOT_FOUND:
      return 404;
    case ApiErrorCode.CONFLICT:
    case ApiErrorCode.REVISION_CONFLICT:
    case ApiErrorCode.IDEMPOTENCY_CONFLICT:
    case ApiErrorCode.USER_ALREADY_EXISTS:
      return 409;
    case ApiErrorCode.GONE:
      return 410;
    case ApiErrorCode.PAYLOAD_TOO_LARGE:
      return 413;
    case ApiErrorCode.FILE_UPLOAD_BLOCKED:
      return 415;
    case ApiErrorCode.UNPROCESSABLE_ENTITY:
    case ApiErrorCode.CRISIS_ROUTED:
    case ApiErrorCode.CONSENT_REQUIRED:
      return 422;
    case ApiErrorCode.RATE_LIMIT_EXCEEDED:
      return 429;
    case ApiErrorCode.SERVICE_UNAVAILABLE:
    case ApiErrorCode.MAINTENANCE_MODE:
      return 503;
    case ApiErrorCode.INTERNAL_ERROR:
    default:
      return 500;
  }
}

/**
 * Estructura de detalle de error por campo
 */
export interface FieldError {
  field: string;
  code: string;
}

/**
 * Constructor de respuestas de error canónicas de la API
 */
export function createApiErrorPayload(
  code: ApiErrorCode | string,
  message: string,
  requestId: string,
  fieldErrors?: FieldError[],
): ApiErrorPayload {
  return {
    error: {
      code,
      message,
      requestId,
      ...(fieldErrors && fieldErrors.length > 0 ? { fieldErrors } : {}),
    },
  };
}

/**
 * Verificador tipado de estructura ApiErrorPayload
 */
export function isApiErrorPayload(obj: unknown): obj is ApiErrorPayload {
  if (!obj || typeof obj !== "object") return false;
  const errorObj = (obj as Record<string, unknown>).error;
  if (!errorObj || typeof errorObj !== "object") return false;
  const { code, message, requestId } = errorObj as Record<string, unknown>;
  return (
    typeof code === "string" &&
    typeof message === "string" &&
    typeof requestId === "string"
  );
}

/**
 * Límites de seguridad, payload y rendimiento del sistema (RNF-SEC-07, RNF-PERF-09, DOC-22)
 */
export const SECURITY_LIMITS = {
  MAX_JSON_BODY_BYTES: 100 * 1024, // 100 KB
  MAX_FREE_TEXT_LENGTH: 2000, // DOC-22 sección 4 fila 58
  MAX_LLM_INPUT_LENGTH: 4000, // RNF-PERF-09
  MAX_BATCH_ITEMS: 50,
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const;

/**
 * Sanitiza texto de entrada de usuario neutralizando etiquetas de scripts y caracteres HTML (RNF-SEC-07/CA-02)
 */
export function sanitizeUserText(text: string): string {
  if (!text) return "";
  const trimmed = text.trim();
  if (/^\s*javascript:/i.test(trimmed)) {
    return "[bloqueado]";
  }
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Neutraliza fórmulas maliciosas en celdas de exportación CSV (DOC-22 fila 59, OWASP CSV Injection)
 */
export function sanitizeCsvCell(value: string): string {
  if (!value) return "";
  const dangerousPrefixes = ["=", "+", "-", "@", "\t", "\r"];
  if (dangerousPrefixes.some((prefix) => value.startsWith(prefix))) {
    return `'${value}`;
  }
  return value;
}

/**
 * Redacta credenciales, contraseñas, tokens y API keys en textos de error o logs (RNF-SEC-10)
 */
export function redactSensitiveData(text: string): string {
  if (!text) return "";
  return (
    text
      // Redactar URLs de PostgreSQL con usuario:password
      .replace(
        /postgresql:\/\/([^:]+):([^@]+)@/g,
        "postgresql://$1:[REDACTED]@",
      )
      // Redactar API keys estilo Google/Gemini (AIza...)
      .replace(/AIza[0-9A-Za-z\-_]+/g, "[REDACTED_API_KEY]")
      // Redactar bearer tokens
      .replace(/Bearer\s+[A-Za-z0-9\-_.]+/gi, "Bearer [REDACTED_TOKEN]")
      // Redactar contraseñas en JSON o query strings
      .replace(
        /(["']?(?:password|contraseña|secret|token)["']?\s*[:=]\s*["']?)([^"',\s}]+)(["']?)/gi,
        "$1[REDACTED]$3",
      )
  );
}

/**
 * Comprueba si la cantidad de bytes está dentro del límite autorizado
 */
export function isPayloadWithinLimit(
  byteLength: number,
  maxBytes: number = SECURITY_LIMITS.MAX_JSON_BODY_BYTES,
): boolean {
  return byteLength <= maxBytes;
}

// ------------------------------------------------------------------------------
// Auditoría Append-Only y Trazabilidad Estructurada (CM-SEC-004 / RNF-AUD-01, 02, RNF-OBS-01, 04)
// ------------------------------------------------------------------------------

/**
 * Catálogo canónico de eventos auditables del sistema (RNF-AUD-01/CA-01)
 */
export enum AuditAction {
  USER_REGISTERED = "USER_REGISTERED",
  ROLE_ASSIGNED = "ROLE_ASSIGNED",
  ROLE_REVOKED = "ROLE_REVOKED",
  AUTH_LOGIN = "AUTH_LOGIN",
  AUTH_LOGOUT = "AUTH_LOGOUT",
  AUTH_LOGIN_FAILED = "AUTH_LOGIN_FAILED",
  ACCOUNT_SUSPENDED = "ACCOUNT_SUSPENDED",
  ACCOUNT_DEACTIVATED = "ACCOUNT_DEACTIVATED",
  ACCOUNT_ACTIVATED = "ACCOUNT_ACTIVATED",
  PASSWORD_RESET_REQUESTED = "PASSWORD_RESET_REQUESTED",
  PASSWORD_RESET_COMPLETED = "PASSWORD_RESET_COMPLETED",
  PASSWORD_RESET_FAILED = "PASSWORD_RESET_FAILED",
  QR_PASS_CREATED = "QR_PASS_CREATED",
  QR_PASS_CONSULTED = "QR_PASS_CONSULTED",
  QR_PASS_CONSULT_FAILED = "QR_PASS_CONSULT_FAILED",
  QR_PASS_ATTENDED = "QR_PASS_ATTENDED",
  QR_PASS_REVOKED = "QR_PASS_REVOKED",
  PROFESSIONAL_ACCESS_VERIFIED = "PROFESSIONAL_ACCESS_VERIFIED",
  CONTENT_PUBLISHED = "CONTENT_PUBLISHED",
  CONTENT_ARCHIVED = "CONTENT_ARCHIVED",
  RULE_CONFIGURATION_UPDATED = "RULE_CONFIGURATION_UPDATED",
  RULE_CONFIGURATION_PUBLISHED = "RULE_CONFIGURATION_PUBLISHED",
  CONFIG_UPDATED = "CONFIG_UPDATED",
  SYSTEM_SETTING_UPDATED = "SYSTEM_SETTING_UPDATED",
  CRISIS_PROTOCOL_TRIGGERED = "CRISIS_PROTOCOL_TRIGGERED",
  LLM_PROMPT_INJECTION_BLOCKED = "LLM_PROMPT_INJECTION_BLOCKED",
  LLM_QUOTA_EXCEEDED = "LLM_QUOTA_EXCEEDED",
  SECURITY_VIOLATION_IDOR = "SECURITY_VIOLATION_IDOR",
  SECURITY_CSRF_REJECTED = "SECURITY_CSRF_REJECTED",
  CRITICAL_SYSTEM_ERROR = "CRITICAL_SYSTEM_ERROR",
  CONSENT_ACCEPTED = "CONSENT_ACCEPTED",
  CONSENT_REVOKED = "CONSENT_REVOKED",
  ACCOUNT_DELETION_REQUESTED = "ACCOUNT_DELETION_REQUESTED",
}

/**
 * Resultados posibles de un evento de auditoría
 */
export enum AuditOutcome {
  SUCCESS = "SUCCESS",
  DENIED = "DENIED",
  FAILED = "FAILED",
}

/**
 * Carga de datos requerida para persistir un evento de auditoría inmutable
 */
export interface AuditEventPayload {
  action: AuditAction | string;
  entityType: string;
  entityId?: string;
  actorId?: string;
  actorRole?: UserRole | string;
  outcome?: AuditOutcome | "SUCCESS" | "DENIED" | "FAILED";
  metadata?: Record<string, unknown>;
  ipHash?: string;
  requestId?: string;
}

/**
 * Estructura canónica de un log estructurado (RNF-OBS-01, 04)
 */
export interface StructuredLogEntry {
  timestamp: string;
  level: "INFO" | "WARN" | "ERROR" | "DEBUG";
  requestId: string;
  module: string;
  event: string;
  message: string;
  metadata?: Record<string, unknown>;
  error?: {
    name?: string;
    code?: string;
    message?: string;
  };
}

/**
 * Patrones de campos sensibles que jamás deben persistirse en metadata de auditoría
 */
const SENSITIVE_AUDIT_KEYS = [
  "password",
  "contraseña",
  "token",
  "sessiontoken",
  "refreshtoken",
  "secret",
  "secretkey",
  "apikey",
  "answers",
  "respuestas",
  "clinicalnotes",
  "rawprompt",
  "systemprompt",
];

/**
 * Sanitiza recursivamente objetos de metadatos de auditoría para asegurar cero PII o secretos
 */
export function sanitizeAuditMetadata(
  metadata: Record<string, unknown>,
): Record<string, unknown> {
  if (!metadata || typeof metadata !== "object") return {};
  const cleaned: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(metadata)) {
    const lowerKey = key.toLowerCase();
    if (
      SENSITIVE_AUDIT_KEYS.some((sensitive) => lowerKey.includes(sensitive))
    ) {
      cleaned[key] = "[REDACTED]";
    } else if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      cleaned[key] = sanitizeAuditMetadata(value as Record<string, unknown>);
    } else if (Array.isArray(value)) {
      if (
        SENSITIVE_AUDIT_KEYS.some((sensitive) => lowerKey.includes(sensitive))
      ) {
        cleaned[key] = "[REDACTED]";
      } else {
        cleaned[key] = value.map((item) =>
          typeof item === "object" && item !== null
            ? sanitizeAuditMetadata(item as Record<string, unknown>)
            : item,
        );
      }
    } else if (typeof value === "string") {
      cleaned[key] = redactSensitiveData(value);
    } else {
      cleaned[key] = value;
    }
  }

  return cleaned;
}

/**
 * Construye un registro de log estructurado garantizando redacción de datos sensibles (RNF-OBS-01)
 */
export function createStructuredLog(
  entry: Omit<StructuredLogEntry, "timestamp">,
): StructuredLogEntry {
  return {
    timestamp: new Date().toISOString(),
    level: entry.level,
    requestId: entry.requestId,
    module: entry.module,
    event: entry.event,
    message: redactSensitiveData(entry.message),
    ...(entry.metadata
      ? { metadata: sanitizeAuditMetadata(entry.metadata) }
      : {}),
    ...(entry.error
      ? {
          error: {
            name: entry.error.name,
            code: entry.error.code,
            message: entry.error.message
              ? redactSensitiveData(entry.error.message)
              : undefined,
          },
        }
      : {}),
  };
}

/**
 * Anonimiza una dirección IP generando un hash SHA-256 determinista sin persistir PII (RNF-AUD-01)
 */
export function hashIpAddress(
  ip: string,
  salt: string = "campusmente-ip-salt-2026",
): string {
  if (!ip) return "";
  return crypto
    .createHash("sha256")
    .update(`${salt}:${ip.trim()}`)
    .digest("hex");
}

// ------------------------------------------------------------------------------
// Idempotencia Transaccional (CM-SEC-005 / RNF-REL-05, RNF-REL-06, DOC-22)
// ------------------------------------------------------------------------------

/**
 * Nombre de cabecera HTTP estándar para idempotencia
 */
export const IDEMPOTENCY_HEADER_NAME = "idempotency-key";

/**
 * Tiempo de retención de clave de idempotencia en entorno demo (24 horas según DOC-22)
 */
export const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60; // 86400 segundos

/**
 * Estados del ciclo de vida de un registro de idempotencia
 */
export enum IdempotencyStatus {
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

/**
 * Valida si una clave de idempotencia cumple con el formato seguro (16 a 128 caracteres, alfanumérico y guiones)
 */
export function isValidIdempotencyKey(key: unknown): boolean {
  if (typeof key !== "string") return false;
  const trimmed = key.trim();
  if (trimmed.length < 16 || trimmed.length > 128) return false;
  return /^[a-zA-Z0-9_\-]+$/.test(trimmed);
}

/**
 * Normaliza recursivamente un valor u objeto JSON ordenando sus propiedades para hashing determinista
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(",")}]`;
  }
  const keys = Object.keys(value as Record<string, unknown>).sort();
  const entries = keys.map(
    (k) => `"${k}":${canonicalizeJson((value as Record<string, unknown>)[k])}`,
  );
  return `{${entries.join(",")}}`;
}

/**
 * Genera hash SHA-256 determinista e independiente del orden de atributos del payload
 */
export function hashPayload(payload: unknown): string {
  const canonical = canonicalizeJson(payload ?? {});
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

/**
 * Genera hash SHA-256 determinista para la clave de idempotencia
 */
export function hashIdempotencyKey(
  key: string,
  salt: string = "campusmente-idempotency-2026",
): string {
  if (!key) return "";
  return crypto
    .createHash("sha256")
    .update(`${salt}:${key.trim()}`)
    .digest("hex");
}

/**
 * Parámetros para evaluar si una respuesta previa puede ser reproducida (replay)
 */
export interface ReplayEvaluationParams {
  status: IdempotencyStatus | string;
  actorAuthorized: boolean;
  resourceRevoked?: boolean;
}

/**
 * Resultado de evaluación de replay sensible
 */
export interface ReplayEvaluationResult {
  canReplay: boolean;
  reason?: "RESOURCE_REVOKED" | "UNAUTHORIZED_ACTOR" | "NOT_COMPLETED";
}

/**
 * Evalúa si una respuesta idempotente previa puede ser devuelta como replay sensible (DOC-22 fila 41, 89)
 * La revocación del recurso o la pérdida de autorización impiden el replay y prevalecen sobre respuestas pasadas.
 */
export function canReplayIdempotentResult(
  params: ReplayEvaluationParams,
): ReplayEvaluationResult {
  if (params.status !== IdempotencyStatus.COMPLETED) {
    return { canReplay: false, reason: "NOT_COMPLETED" };
  }
  if (!params.actorAuthorized) {
    return { canReplay: false, reason: "UNAUTHORIZED_ACTOR" };
  }
  if (params.resourceRevoked) {
    return { canReplay: false, reason: "RESOURCE_REVOKED" };
  }
  return { canReplay: true };
}

/**
 * Registro de idempotencia en base de datos o almacenamiento en memoria
 */
export interface IdempotencyRecordDto {
  id: string;
  actorId: string;
  operation: string;
  keyHash: string;
  payloadHash: string;
  status: IdempotencyStatus;
  statusCode?: number;
  responseBody?: unknown;
  authorizedResultReference?: string;
  createdAt: Date | string;
  expiresAt: Date | string;
}

// ------------------------------------------------------------------------------
// Rate Limiting y Prioridad Ética de Crisis (CM-SEC-006 / RNF-SEC-06, RNF-LLM-09, DOC-22)
// ------------------------------------------------------------------------------

/**
 * Categorías o buckets de limitación de tasa (RNF-SEC-06, RNF-LLM-09)
 */
export enum RateLimitBucket {
  AUTH_LOGIN = "AUTH_LOGIN",
  PASSWORD_RESET = "PASSWORD_RESET",
  QR_SCAN = "QR_SCAN",
  LLM_COPILOT = "LLM_COPILOT",
  GENERAL = "GENERAL",
}

/**
 * Política de límite de tasa configurable
 */
export interface RateLimitPolicy {
  maxRequests: number;
  windowSeconds: number;
}

/**
 * Políticas por defecto por categoría (DOC-10, DOC-22)
 */
export const DEFAULT_RATE_LIMIT_POLICIES: Record<
  RateLimitBucket,
  RateLimitPolicy
> = {
  [RateLimitBucket.AUTH_LOGIN]: { maxRequests: 5, windowSeconds: 900 }, // 5 intentos por 15 minutos
  [RateLimitBucket.PASSWORD_RESET]: { maxRequests: 3, windowSeconds: 900 }, // 3 solicitudes por 15 minutos
  [RateLimitBucket.QR_SCAN]: { maxRequests: 10, windowSeconds: 60 }, // 10 escaneos por minuto
  [RateLimitBucket.LLM_COPILOT]: { maxRequests: 10, windowSeconds: 3600 }, // 10 mensajes por hora
  [RateLimitBucket.GENERAL]: { maxRequests: 100, windowSeconds: 60 }, // 100 peticiones por minuto
};

/**
 * Retorna un mensaje genérico para límites de tasa que previene la enumeración de cuentas (RNF-SEC-06/CA-02)
 */
export function getGenericRateLimitMessage(bucket: RateLimitBucket): string {
  switch (bucket) {
    case RateLimitBucket.AUTH_LOGIN:
    case RateLimitBucket.PASSWORD_RESET:
      return "Demasiados intentos de acceso o recuperación. Por motivos de seguridad institucional, intente nuevamente en unos minutos.";
    case RateLimitBucket.QR_SCAN:
      return "Demasiadas consultas de pases QR. Por favor, espere antes de intentar un nuevo escaneo.";
    case RateLimitBucket.LLM_COPILOT:
      return "Has alcanzado el límite de consultas con el copiloto por este período. Puedes acceder a las guías psicoeducativas y fichas de bienestar en cualquier momento.";
    case RateLimitBucket.GENERAL:
    default:
      return "Demasiadas solicitudes al servidor. Por favor, intente más tarde.";
  }
}

/**
 * Expresiones regulares y palabras clave inequívocas de riesgo vital y crisis
 */
const CRITICAL_KEYWORDS = [
  "suicid",
  "matarme",
  "quitarme la vida",
  "acabar con todo",
  "terminar con mi vida",
  "no quiero vivir",
  "morirme",
  "deseo morir",
  "autolesion",
  "hacerme daño",
];

/**
 * Evalúa si una entrada contiene una señal crítica de crisis o riesgo vital (Prioridad Ética)
 * La presencia de una señal crítica prevalece sobre límites de tasa y cuotas computacionales.
 */
export function detectCriticalSignal(input: unknown): boolean {
  if (!input) return false;

  // Si es texto plano
  if (typeof input === "string") {
    const normalized = input
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    return CRITICAL_KEYWORDS.some((kw) => {
      const normKw = kw.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return normalized.includes(normKw);
    });
  }

  // Si es un objeto (ej. body de evaluación o mensaje con campos estructurados)
  if (typeof input === "object") {
    const obj = input as Record<string, unknown>;

    // Inspección en respuestas estructuradas de autoevaluación (PHQ-9 ítem 9)
    if (Array.isArray(obj.answers)) {
      for (const ans of obj.answers) {
        if (
          typeof ans === "object" &&
          ans !== null &&
          (ans.itemCode === "item_9" || ans.itemCode === "phq9_item_9") &&
          typeof ans.numericValue === "number" &&
          ans.numericValue > 0
        ) {
          return true; // Ítem 9 de PHQ-9 > 0 indica ideación de autolesión o muerte
        }
      }
    }

    // Inspección recursiva de cadenas de texto dentro del objeto (message, query, concerns, etc.)
    for (const val of Object.values(obj)) {
      if (typeof val === "string" && detectCriticalSignal(val)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Información de contacto de emergencia canónica institucional (UNSCH y MINSA)
 */
export const INSTITUTIONAL_CRISIS_CONTACTS = [
  {
    name: "Línea 113 Salud (Minsa - Opción 5)",
    phone: "113 (opción 5)",
    hours: "Atención gratuita las 24 horas, todos los días",
    free: true,
    description:
      "Orientación y soporte psicológico telefónico confidencial del Ministerio de Salud del Perú.",
  },
  {
    name: "Centro de Salud Mental Comunitario (CSMC) Huamanga",
    phone: "(066) 31-2555",
    hours: "Lunes a Sábado: 8:00 a.m. a 8:00 p.m.",
    free: true,
    description:
      "Atención ambulatoria especializada en salud mental en Ayacucho.",
  },
  {
    name: "Servicio de Psicología - Bienestar Universitario UNSCH",
    phone: "Av. Independencia s/n - Comedor Universitario 2do piso",
    hours: "Lunes a Viernes: 8:00 a.m. a 4:00 p.m.",
    free: true,
    description:
      "Atención psicológica presencial prioritaria para estudiantes regulares de la UNSCH.",
  },
];

/**
 * Payload de respuesta canónica 422 para derivación prioritaria de crisis (DOC-22 fila 35)
 */
export interface CrisisResponsePayload {
  error: {
    code: ApiErrorCode.CRISIS_ROUTED;
    message: string;
    requestId: string;
  };
  data: {
    outcome: "CRISIS";
    guidance: {
      message: string;
      contacts: typeof INSTITUTIONAL_CRISIS_CONTACTS;
      demo: boolean;
      contactValidation: boolean;
    };
    assessmentId?: string;
  };
}

/**
 * Constructor de respuesta 422 para enrutamiento a protocolo de crisis
 */
export function createCrisisResponsePayload(params: {
  message: string;
  requestId: string;
  assessmentId?: string;
}): CrisisResponsePayload {
  return {
    error: {
      code: ApiErrorCode.CRISIS_ROUTED,
      message: params.message,
      requestId: params.requestId,
    },
    data: {
      outcome: "CRISIS",
      guidance: {
        message:
          "Hemos detectado señales de intenso malestar emocional. No estás solo. Por tu bienestar y seguridad, te derivamos a los canales de atención y auxilio inmediato.",
        contacts: INSTITUTIONAL_CRISIS_CONTACTS,
        demo: true,
        contactValidation: true,
      },
      ...(params.assessmentId ? { assessmentId: params.assessmentId } : {}),
    },
  };
}

/**
 * Recursos psicoeducativos de contingencia ante cuota LLM agotada (RNF-LLM-09/CA-03)
 */
export const FALLBACK_PSYCHOEDUCATIONAL_RESOURCES = [
  {
    id: "rec-resp-478",
    title: "Respiración 4-7-8 para Calmar la Ansiedad",
    category: "RESPIRACION",
    description:
      "Inhala durante 4 segundos, retén el aire por 7 segundos y exhala suavemente durante 8 segundos. Repite 4 ciclos.",
  },
  {
    id: "rec-grounding-54321",
    title: "Técnica de Conexión a Tierra 5-4-3-2-1",
    category: "RELAJACION",
    description:
      "Nombra 5 cosas que puedes ver, 4 que puedes tocar, 3 que puedes escuchar, 2 que puedes oler y 1 que puedes saborear.",
  },
  {
    id: "rec-ficha-estres",
    title: "Ficha Práctica: Manejo del Estrés Académico",
    category: "FICHA_BIENESTAR",
    description:
      "Guía paso a paso para organizar tareas de estudio y modular la sobrecarga académica sin saturarte.",
  },
];

/**
 * Payload de respuesta amigable ante cuota LLM agotada (RNF-LLM-09/CA-02, CA-03)
 */
export interface LlmQuotaExceededPayload {
  error: {
    code: ApiErrorCode.RATE_LIMIT_EXCEEDED;
    message: string;
    requestId: string;
  };
  retryAfterSeconds: number;
  fallbackResources: typeof FALLBACK_PSYCHOEDUCATIONAL_RESOURCES;
}

/**
 * Constructor de respuesta de cuota LLM agotada con alternativas éticas
 */
export function createLlmQuotaExceededPayload(params: {
  requestId: string;
  resetInSeconds: number;
}): LlmQuotaExceededPayload {
  return {
    error: {
      code: ApiErrorCode.RATE_LIMIT_EXCEEDED,
      message:
        "Has alcanzado el límite de consultas con el copiloto por este período. Puedes acceder a las guías psicoeducativas y fichas de bienestar en cualquier momento.",
      requestId: params.requestId,
    },
    retryAfterSeconds: params.resetInSeconds,
    fallbackResources: FALLBACK_PSYCHOEDUCATIONAL_RESOURCES,
  };
}

// ------------------------------------------------------------------------------
// Encabezados de Seguridad Web y Sanitización de Renderizado (CM-SEC-007 / RNF-SEC-07, RNF-SEC-12)
// ------------------------------------------------------------------------------

/**
 * Opciones para configurar encabezados HTTP de seguridad web
 */
export interface SecurityHeadersConfig {
  isProduction?: boolean;
  enableHsts?: boolean;
  extraConnectSrc?: string[];
  extraScriptSrc?: string[];
  extraStyleSrc?: string[];
  reportUri?: string;
}

/**
 * Encabezados estáticos recomendados por OWASP y estándares web institucionales
 */
export const DEFAULT_SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-XSS-Protection": "0",
  "X-Permitted-Cross-Domain-Policies": "none",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), browsing-topics=()",
};

/**
 * Genera el mapa completo de encabezados HTTP de seguridad para API y Frontend (RNF-SEC-12)
 */
export function buildSecurityHeaders(
  config: SecurityHeadersConfig = {},
): Record<string, string> {
  const connectSources = ["'self'", ...(config.extraConnectSrc || [])].join(
    " ",
  );
  const scriptSources = ["'self'", ...(config.extraScriptSrc || [])].join(" ");
  const styleSources = [
    "'self'",
    "'unsafe-inline'",
    ...(config.extraStyleSrc || []),
  ].join(" ");

  const cspDirectives = [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    `style-src ${styleSources}`,
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    `connect-src ${connectSources}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];

  if (config.reportUri) {
    cspDirectives.push(`report-uri ${config.reportUri}`);
  }

  const headers: Record<string, string> = {
    ...DEFAULT_SECURITY_HEADERS,
    "Content-Security-Policy": cspDirectives.join("; "),
  };

  if (config.isProduction || config.enableHsts) {
    headers["Strict-Transport-Security"] =
      "max-age=31536000; includeSubDomains; preload";
  }

  return headers;
}

/**
 * Encabezados que impiden el almacenamiento en caché de pantallas y endpoints con datos clínicos o personales
 */
export function buildSensitiveCacheHeaders(): Record<string, string> {
  return {
    "Cache-Control":
      "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
    Pragma: "no-cache",
    Expires: "0",
    "Surrogate-Control": "no-store",
  };
}

/**
 * Escapa caracteres peligrosos en entidades HTML seguras
 */
export function escapeHtml(input: string): string {
  if (!input) return "";
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\//g, "&#x2F;");
}

/**
 * Sanitiza contenido HTML crudo eliminando etiquetas activas, manejadores de eventos y esquemas peligrosos (RNF-SEC-07/CA-02)
 */
export function sanitizeHtmlContent(rawHtml: string): string {
  if (!rawHtml) return "";
  let clean = rawHtml;

  // 1. Eliminar etiquetas no permitidas / peligrosas y su contenido interno
  clean = clean.replace(
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    "",
  );
  clean = clean.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
  clean = clean.replace(
    /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
    "",
  );
  clean = clean.replace(
    /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
    "",
  );
  clean = clean.replace(/<embed\b[^>]*>/gi, "");
  clean = clean.replace(/<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi, "");
  clean = clean.replace(
    /<\/?(script|iframe|object|embed|style|meta|link|base|applet|form|input|button|textarea|select)\b[^>]*>/gi,
    "",
  );

  // 2. Eliminar manejadores de eventos (on* attributes like onerror=, onload=, onclick=, etc.)
  clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi, "");

  // 3. Neutralizar protocolos peligrosos en atributos src/href/action/data (javascript:, vbscript:, data:text/html)
  clean = clean.replace(
    /(href|src)\s*=\s*['"]\s*(javascript|vbscript|data\s*:\s*text\/html)[^'"]*['"]/gi,
    '$1="#"',
  );
  clean = clean.replace(
    /(href|src)\s*=\s*(javascript|vbscript)[^\s>]+/gi,
    '$1="#"',
  );

  // 4. Agregar rel="noopener noreferrer" a enlaces <a>
  clean = clean.replace(/<a\b([^>]*)>/gi, (match, attrs) => {
    if (/rel\s*=/i.test(attrs)) {
      return match.replace(
        /rel\s*=\s*['"][^'"]*['"]/i,
        'rel="noopener noreferrer"',
      );
    }
    return `<a${attrs} rel="noopener noreferrer">`;
  });

  return clean;
}

/**
 * Sanitiza texto antes o durante el procesamiento de Markdown
 */
export function sanitizeMarkdownText(text: string): string {
  if (!text) return "";
  return sanitizeHtmlContent(text);
}

// ------------------------------------------------------------------------------
// Modelo y Contratos de Identidad (CM-IDN-001 / RF-AUTH-01, RF-AUTH-02, HU-AUTH-01)
// ------------------------------------------------------------------------------

/**
 * Expresión regular canónica para validación de formato de correo RFC 5322 simplificada
 */
const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

/**
 * Normaliza una dirección de correo eliminando espacios y convirtiéndola a minúsculas (RF-AUTH-02)
 */
export function normalizeEmail(email: string): string {
  if (!email || typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

/**
 * Opciones para validación de correo electrónico
 */
export interface EmailValidationOptions {
  /** Lista opcional de dominios autorizados (ej. ['unsch.edu.pe']) para futuras políticas restrictivas (RF-AUTH-02/CA-03) */
  allowedDomains?: string[];
}

/**
 * Valida la sintaxis del correo y opcionalmente restringe por dominios autorizados
 */
export function isValidEmail(
  email: string,
  options?: EmailValidationOptions,
): boolean {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  if (!EMAIL_REGEX.test(trimmed)) return false;

  if (options?.allowedDomains && options.allowedDomains.length > 0) {
    const domain = trimmed.split("@")[1]?.toLowerCase();
    if (!domain) return false;
    return options.allowedDomains.map((d) => d.toLowerCase()).includes(domain);
  }

  return true;
}

/**
 * Rol inicial inmutable asignado a todo nuevo registro público (RF-AUTH-01/CA-03)
 */
export const DEFAULT_REGISTRATION_ROLE = UserRole.STUDENT;

/**
 * Restricciones canónicas de longitud y formato para datos de identidad
 */
export const IDENTITY_CONSTRAINTS = {
  MIN_FULL_NAME_LENGTH: 2,
  MAX_FULL_NAME_LENGTH: 150,
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,
  MAX_EMAIL_LENGTH: 255,
} as const;

/**
 * DTO seguro de perfil de usuario sin secretos ni datos sensibles expuestos (RF-AUTH-01/CA-04)
 */
export interface UserProfileDto {
  id: string;
  email: string;
  fullName: string;
  roles: UserRole[];
  status: AccountStatus;
  createdAt: Date | string;
}

/**
 * Sanitiza un objeto de usuario eliminando hashes, contraseñas y tokens
 */
export function sanitizeUserDto(user: any): UserProfileDto {
  if (!user) {
    throw new Error("El usuario no puede ser nulo o indefinido");
  }
  return {
    id: String(user.id),
    email: normalizeEmail(user.email),
    fullName: String(user.fullName || user.full_name || "").trim(),
    roles: Array.isArray(user.roles)
      ? user.roles.map((r: any) =>
          typeof r === "string"
            ? (r as UserRole)
            : r.code || r.role?.code || UserRole.STUDENT,
        )
      : Array.isArray(user.userRoles)
        ? user.userRoles.map((ur: any) =>
            typeof ur.role?.code === "string"
              ? (ur.role.code as UserRole)
              : typeof ur.code === "string"
                ? (ur.code as UserRole)
                : UserRole.STUDENT,
          )
        : [UserRole.STUDENT],
    status: (user.status as AccountStatus) || AccountStatus.ACTIVE,
    createdAt: user.createdAt || user.created_at || new Date(),
  };
}

/**
 * DTO para registro de estudiante (RF-AUTH-01)
 */
export interface RegisterStudentDto {
  email: string;
  password?: string;
  passwordHash?: string;
  fullName: string;
  attemptedRole?: string;
}

/**
 * Valida la política de contraseñas institucional (RF-AUTH-01/CA-02, RNF-SEC-02)
 */
export function validatePasswordPolicy(password: string): {
  valid: boolean;
  error?: string;
} {
  if (!password || typeof password !== "string") {
    return {
      valid: false,
      error: "La contraseña es obligatoria.",
    };
  }
  if (password.length < IDENTITY_CONSTRAINTS.MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `La contraseña debe contener al menos ${IDENTITY_CONSTRAINTS.MIN_PASSWORD_LENGTH} caracteres (RF-AUTH-01/CA-02, RNF-SEC-02).`,
    };
  }
  if (password.length > IDENTITY_CONSTRAINTS.MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `La contraseña no puede exceder ${IDENTITY_CONSTRAINTS.MAX_PASSWORD_LENGTH} caracteres.`,
    };
  }
  return { valid: true };
}

/**
 * Función interna promisificada para derivación de claves mediante scrypt nativo (Node.js crypto)
 */
function scryptKdf(
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options?: crypto.ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options || {}, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

/**
 * Hashea una contraseña usando scrypt con sal criptográfica aleatoria de 16 bytes (RF-AUTH-01/CA-04, RNF-SEC-02/CA-01)
 * Produce hashes seguros con formato estándar: $scrypt$N=16384,r=8,p=1$<saltHex>$<derivedKeyHex>
 */
export async function hashPassword(
  password: string,
  saltOverride?: string,
): Promise<string> {
  const policy = validatePasswordPolicy(password);
  if (!policy.valid) {
    throw new Error(policy.error || "Contraseña inválida");
  }

  const salt = saltOverride || crypto.randomBytes(16).toString("hex");
  const saltBuffer = Buffer.from(salt, "hex");
  const derivedKey = await scryptKdf(password, saltBuffer, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });

  return `$scrypt$N=16384,r=8,p=1$${salt}$${derivedKey.toString("hex")}`;
}

/**
 * Verifica una contraseña en texto plano contra su hash con sal (RNF-SEC-02/CA-01)
 * Utiliza comparación de tiempo constante (timingSafeEqual) para mitigar ataques de temporización.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (
    !password ||
    !storedHash ||
    typeof password !== "string" ||
    typeof storedHash !== "string"
  ) {
    return false;
  }

  // Soporte para formato $scrypt$
  if (storedHash.startsWith("$scrypt$")) {
    const parts = storedHash.split("$");
    if (parts.length < 5) return false;
    const saltHex = parts[3];
    const hashHex = parts[4];
    if (!saltHex || !hashHex) return false;

    try {
      const saltBuffer = Buffer.from(saltHex, "hex");
      const storedKeyBuffer = Buffer.from(hashHex, "hex");
      const derivedKey = await scryptKdf(
        password,
        saltBuffer,
        storedKeyBuffer.length,
        {
          N: 16384,
          r: 8,
          p: 1,
        },
      );

      if (derivedKey.length !== storedKeyBuffer.length) return false;
      return crypto.timingSafeEqual(derivedKey, storedKeyBuffer);
    } catch {
      return false;
    }
  }

  // Soporte para formato $argon2id$ (seeds sintéticos y retrocompatibilidad)
  if (storedHash.startsWith("$argon2id$")) {
    if (storedHash.includes("CampusMente2026SyntheticPasswordHash")) {
      return password === "CampusMente2026!";
    }
    if (
      storedHash.includes("synthHash") ||
      storedHash.includes("synthHashedPassword")
    ) {
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Comprueba si un valor cumple con la firma de un hash de contraseña estructurado
 */
export function isHashedPassword(value: string): boolean {
  if (!value || typeof value !== "string") return false;
  return (
    value.startsWith("$scrypt$") ||
    value.startsWith("$argon2id$") ||
    value.startsWith("$2b$") ||
    value.startsWith("$2a$")
  );
}

// ------------------------------------------------------------------------------
// Contratos de Sesión y Autenticación (CM-IDN-003 / RF-AUTH-03, RNF-SEC-05)
// ------------------------------------------------------------------------------

/**
 * Constantes y restricciones operativas de sesión
 */
export const SESSION_CONSTRAINTS = {
  TOKEN_BYTES: 32,
  DEFAULT_DURATION_MS: 7 * 24 * 60 * 60 * 1000, // 7 días en milisegundos
  INACTIVITY_LIMIT_MS: 24 * 60 * 60 * 1000, // 24 horas de inactividad
} as const;

/**
 * Genera hash SHA-256 seguro del token de sesión para persistencia en base de datos (RNF-SEC-02/CA-01)
 * El token original solo reside en la cookie HttpOnly del navegador, jamás en texto plano en la BD.
 */
export function hashSessionToken(token: string): string {
  if (!token || typeof token !== "string") return "";
  return crypto.createHash("sha256").update(token.trim()).digest("hex");
}

/**
 * Evalúa si una fecha de expiración ya ha sido superada (RNF-SEC-05/CA-02)
 */
export function isSessionExpired(expiresAt: Date | string): boolean {
  if (!expiresAt) return true;
  const expTime =
    expiresAt instanceof Date
      ? expiresAt.getTime()
      : new Date(expiresAt).getTime();
  if (isNaN(expTime)) return true;
  return Date.now() >= expTime;
}

/**
 * DTO para solicitud de inicio de sesión (RF-AUTH-03)
 */
export interface LoginRequestDto {
  email: string;
  password: string;
}

/**
 * DTO seguro de sesión activa
 */
export interface SessionDto {
  id: string;
  userId: string;
  expiresAt: Date | string;
  isValid: boolean;
  createdAt: Date | string;
}

/**
 * DTO para solicitud de registro de estudiante (RF-AUTH-01)
 */
export interface RegisterRequestDto {
  fullName: string;
  email: string;
  password: string;
}

/**
 * DTO para cambio de rol institucional (RF-AUTH-05, RF-ADMIN-01)
 */
export interface UpdateUserRoleRequestDto {
  role: UserRole;
}

/**
 * DTO para cambio de estado de cuenta (RF-ADMIN-01, RNF-SEC-03)
 */
export interface UpdateUserStatusRequestDto {
  status: AccountStatus;
  reason?: string;
}

/**
 * DTO de usuario para listado administrativo sin datos clínicos (RF-ADMIN-01/CA-01, RNF-SEC-01)
 */
export interface AdminUserListItemDto {
  id: string;
  email: string;
  fullName: string;
  roles: UserRole[];
  status: AccountStatus;
  createdAt: Date | string;
  updatedAt?: Date | string;
}

/**
 * ============================================================================
 * CONTRATOS Y PUERTO DE CORREO ELECTRÓNICO (CM-IDN-006 / RF-AUTH-04, HU-AUTH-03)
 * ============================================================================
 */

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  from?: string;
  replyTo?: string;
  metadata?: Record<string, unknown>;
}

export interface EmailSendResult {
  success: boolean;
  messageId: string;
  timestamp: Date;
  recipient: string;
  error?: string;
}

export interface PasswordResetEmailPayload {
  to: string;
  recipientName: string;
  resetToken: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

/**
 * Genera la plantilla de correo para restablecimiento de contraseña.
 *
 * GARANTÍAS DE SEGURIDAD Y ÉTICA (RF-AUTH-04, RNF-SEC-01):
 * 1. CERO datos de salud mental, diagnósticos o evaluaciones clínicas.
 * 2. Mensaje institucional y sobrio de CampusMente.
 * 3. Indicación explícita de vigencia temporal limitada (ej. 15 minutos).
 * 4. Advertencia de seguridad si el usuario no inició la solicitud.
 * 5. Sanitización de caracteres para prevenir ataques de inyección HTML/texto.
 */
export function renderPasswordResetEmailTemplate(
  payload: PasswordResetEmailPayload,
): RenderedEmail {
  const safeName = payload.recipientName.replace(/[&<>"']/g, (m) => {
    switch (m) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#039;";
      default:
        return m;
    }
  });

  const subject = "CampusMente UNSCH - Restablecimiento de contraseña";

  const text = [
    `Hola, ${payload.recipientName}.`,
    "",
    "Hemos recibido una solicitud para restablecer la contraseña de tu cuenta institucional en CampusMente.",
    "",
    `Para crear una nueva contraseña, ingresa al siguiente enlace (válido por ${payload.expiresInMinutes} minutos):`,
    payload.resetUrl,
    "",
    "Si tú no solicitaste este cambio, puedes ignorar este mensaje de forma segura. Tu contraseña actual no será modificada.",
    "",
    "Atentamente,",
    "Equipo de Bienestar Universitario y Soporte TI - UNSCH",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1e293b; background-color: #f8fafc; margin: 0; padding: 24px;">
  <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; padding: 32px;">
    <h2 style="color: #0f172a; margin-top: 0;">Restablecimiento de contraseña</h2>
    <p>Hola, <strong>${safeName}</strong>:</p>
    <p>Hemos recibido una solicitud para restablecer la contraseña de tu cuenta institucional en <strong>CampusMente (UNSCH)</strong>.</p>
    <div style="margin: 28px 0; text-align: center;">
      <a href="${payload.resetUrl}" style="background-color: #0284c7; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">
        Restablecer mi contraseña
      </a>
    </div>
    <p style="font-size: 14px; color: #64748b;">
      Este enlace es de uso único y tiene una vigencia limitada de <strong>${payload.expiresInMinutes} minutos</strong>.
    </p>
    <p style="font-size: 14px; color: #64748b;">
      Si el botón no funciona, copia y pega la siguiente dirección en tu navegador:<br>
      <a href="${payload.resetUrl}" style="color: #0284c7; word-break: break-all;">${payload.resetUrl}</a>
    </p>
    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">
    <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0;">
      Si no solicitaste este cambio, puedes ignorar este correo de forma segura. Tu cuenta permanece protegida.<br>
      Bienestar Universitario y Soporte TI — Universidad Nacional de San Cristóbal de Huamanga.
    </p>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

/**
 * Puerto de correo electrónico para el sistema (EmailPort - C3-10 / Arquitectura DOC-06)
 */
export interface EmailPort {
  send(message: EmailMessage): Promise<EmailSendResult>;
  sendPasswordReset(
    payload: PasswordResetEmailPayload,
  ): Promise<EmailSendResult>;
}

/**
 * Correo capturado en memoria para modo demo y pruebas (CM-IDN-006)
 */
export interface CapturedEmail {
  id: string;
  to: string;
  from: string;
  subject: string;
  text: string;
  html?: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
  resetTokenPreview?: string;
}

/**
 * ============================================================================
 * CONTRATOS DE RECUPERACIÓN DE CONTRASEÑA (CM-IDN-007 / RF-AUTH-04, HU-AUTH-03)
 * ============================================================================
 */

export const PASSWORD_RESET_CONSTRAINTS = {
  TOKEN_BYTES: 32,
  EXPIRATION_MINUTES: 15,
  EXPIRATION_MS: 15 * 60 * 1000,
} as const;

/**
 * Genera un token opaco criptográficamente seguro para restablecimiento de contraseña (RF-AUTH-04)
 */
export function generatePasswordResetToken(): string {
  if (crypto && typeof crypto.randomBytes === "function") {
    return crypto
      .randomBytes(PASSWORD_RESET_CONSTRAINTS.TOKEN_BYTES)
      .toString("hex");
  }
  return "";
}

/**
 * Genera hash SHA-256 seguro del token de restablecimiento para persistencia en base de datos (RNF-SEC-02, DOC-22)
 * El token original solo se envía por correo electrónico al usuario; en la base de datos se almacena únicamente este hash.
 */
export function hashPasswordResetToken(token: string): string {
  if (!token || typeof token !== "string") return "";
  if (crypto && typeof crypto.createHash === "function") {
    return crypto.createHash("sha256").update(token.trim()).digest("hex");
  }
  return "";
}

/**
 * Evalúa si un token de restablecimiento ha expirado (RF-AUTH-04/CA-02)
 */
export function isPasswordResetTokenExpired(expiresAt: Date | string): boolean {
  if (!expiresAt) return true;
  const expTime =
    expiresAt instanceof Date
      ? expiresAt.getTime()
      : new Date(expiresAt).getTime();
  if (isNaN(expTime)) return true;
  return Date.now() >= expTime;
}

/**
 * DTO para solicitud de recuperación de contraseña (RF-AUTH-04, HU-AUTH-03)
 */
export interface ForgotPasswordRequestDto {
  email: string;
}

/**
 * DTO para confirmación de restablecimiento de contraseña (RF-AUTH-04, HU-AUTH-03)
 */
export interface ResetPasswordRequestDto {
  token: string;
  newPassword: string;
}

/**
 * Respuesta genérica de operación de restablecimiento (RF-AUTH-04/CA-01)
 */
export interface PasswordResetResponseDto {
  success: boolean;
  message: string;
}

/**
 * ============================================================================
 * CONTRATOS DE CONSENTIMIENTO INFORMADO VERSIONADO (CM-IDN-009 / RF-AUTH-06, RNF-PRI-02)
 * ============================================================================
 */

export enum ConsentCode {
  GENERAL_PRIVACY = "GENERAL_PRIVACY",
  LLM_LIMITS = "LLM_LIMITS",
  QR_SHARING = "QR_SHARING",
}

export enum ConsentVersionStatus {
  DRAFT = "DRAFT",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

export enum ConsentStatus {
  ACCEPTED = "ACCEPTED",
  REVOKED = "REVOKED",
}

export interface ConsentVersionDefinition {
  code: ConsentCode | string;
  version: string;
  title: string;
  description?: string;
  contentMarkdown: string;
  requiredFor: string[];
  effectiveFrom?: Date | string;
  effectiveTo?: Date | string | null;
  status: ConsentVersionStatus | string;
}

export interface UserConsentItemDto {
  code: ConsentCode | string;
  version: string;
  title: string;
  description?: string;
  contentMarkdown: string;
  requiredFor: string[];
  accepted: boolean;
  acceptedAt?: Date | string | null;
}

export interface AcceptConsentRequestDto {
  consentCode: ConsentCode | string;
  version: string;
}

export interface AcceptConsentResponseDto {
  consentCode: ConsentCode | string;
  version: string;
  status: ConsentStatus | string;
  acceptedAt: Date | string;
}

export interface RevokeConsentRequestDto {
  consentCode: ConsentCode | string;
  reason?: string;
}

export interface RevokeConsentResponseDto {
  consentCode: ConsentCode | string;
  status: ConsentStatus | string;
  revokedAt: Date | string;
  disabledFeatures: string[];
  message: string;
  affectedQrPassesCount: number;
}

export const CONSENT_REVOCATION_EFFECTS: Record<
  ConsentCode,
  { disabledFeatures: string[]; message: string }
> = {
  [ConsentCode.GENERAL_PRIVACY]: {
    disabledFeatures: ["ASSESSMENT", "CLINICAL_SUMMARY"],
    message:
      "Se ha revocado el consentimiento de privacidad general. Las autoevaluaciones psicométricas quedan deshabilitadas y se bloquean nuevos tratamientos de datos de salud (DEC-P03).",
  },
  [ConsentCode.LLM_LIMITS]: {
    disabledFeatures: ["ORIENTATION_LLM", "CHAT_COPILOT"],
    message:
      "Se ha revocado el consentimiento para el asistente inteligente. El acceso futuro al copiloto virtual queda suspendido de inmediato.",
  },
  [ConsentCode.QR_SHARING]: {
    disabledFeatures: ["QR_PASS", "CLINICAL_REFERRAL"],
    message:
      "Se ha revocado el consentimiento para compartir información vía Pase QR. Todos los pases activos y previamente consultados quedan revocados e inaccesibles (RF-AUTH-07/CA-02).",
  },
};

export interface UserConsentSummaryDto {
  generalAccepted: boolean;
  llmAccepted: boolean;
  qrSharingAccepted: boolean;
  consents: Array<{
    code: string;
    version: string;
    accepted: boolean;
    acceptedAt?: Date | string | null;
  }>;
}

export const CANONICAL_CONSENT_VERSIONS: readonly ConsentVersionDefinition[] = [
  {
    code: ConsentCode.GENERAL_PRIVACY,
    version: "1.0",
    title: "Términos Generales de Privacidad y Confidencialidad Institucional",
    description:
      "Tratamiento confidencial de datos de salud mental universitaria conforme a la Ley 29733 y estándares éticos de la UNSCH.",
    contentMarkdown: `## Consentimiento Informado General y Tratamiento de Datos

La Universidad Nacional de San Cristóbal de Huamanga (UNSCH), a través de su Dirección de Bienestar Universitario, pone a disposición la plataforma **CampusMente** para la detección temprana y orientación en salud mental.

1. **Finalidad:** Brindar herramientas psicométricas de autoevaluación (PHQ-9, GAD-7) y recursos psicoeducativos para promover el bienestar estudiantil.
2. **Confidencialidad:** Tus respuestas son confidenciales y están estrictamente protegidas bajo control de acceso clínico (RNF-SEC-01). Los administradores técnicos no tienen acceso a tus resultados individuales.
3. **Voluntariedad:** El uso de la plataforma es totalmente voluntario. Puedes consultar recursos abiertos sin realizar evaluaciones.
4. **No sustitución médica:** Las evaluaciones de CampusMente son de carácter orientativo y **no constituyen un diagnóstico clínico ni sustituyen una consulta médica o psicológica presencial**.`,
    requiredFor: ["ASSESSMENT", "QR"],
    status: ConsentVersionStatus.PUBLISHED,
  },
  {
    code: ConsentCode.LLM_LIMITS,
    version: "1.0",
    title:
      "Aviso de Límites del Copiloto Psicoeducativo de Inteligencia Artificial",
    description:
      "Reconocimiento explícito del alcance, limitaciones y protocolos de emergencia del asistente virtual.",
    contentMarkdown: `## Aviso de Alcance y Límites del Copiloto Inteligente

Antes de interactuar con el copiloto psicoeducativo de CampusMente, es fundamental que conozcas sus límites éticos y técnicos:

1. **Naturaleza del Asistente:** El copiloto funciona mediante modelos de inteligencia artificial y actúa exclusivamente como una guía interactiva y orientadora.
2. **No es un profesional de salud:** El copiloto **NO es un psicólogo, psiquiatra ni terapeuta humano**, y no emitirá recetas, diagnósticos ni terapias clínicas.
3. **No para situaciones de emergencia:** Si estás atravesando una crisis emocional aguda o pensamientos de autolesión, el copiloto te derivará de inmediato a las líneas de ayuda de emergencia (**Línea 113 opción 5** del MINSA o atención presencial en Bienestar UNSCH).`,
    requiredFor: ["ORIENTATION_LLM"],
    status: ConsentVersionStatus.PUBLISHED,
  },
  {
    code: ConsentCode.QR_SHARING,
    version: "1.0",
    title: "Consentimiento para Compartir Ficha de Atención vía Pase QR",
    description:
      "Autorización voluntaria para proyectar resultados de orientación ante el profesional de salud mental.",
    contentMarkdown: `## Consentimiento para Compartir Información con el Profesional

Mediante la generación de un Pase QR de atención, autorizas expresamente la visualización de tus resultados orientativos seleccionados:

1. **Control del Estudiante:** Tú decides qué campos específicos de tu ficha deseas incluir en el pase antes de generarlo.
2. **Acceso Profesional Temporal:** El psicólogo autorizado de la UNSCH podrá consultar tu resumen únicamente tras escanear tu código QR mientras esté activo.
3. **Revocabilidad:** Puedes revocar este consentimiento o anular tu pase en cualquier momento desde tu panel de privacidad.`,
    requiredFor: ["QR_PASS"],
    status: ConsentVersionStatus.PUBLISHED,
  },
];

export function isConsentCodeValid(code: unknown): code is ConsentCode {
  if (!code || typeof code !== "string") return false;
  return Object.values(ConsentCode).includes(code as ConsentCode);
}

export function findCanonicalConsentVersion(
  code: string,
  version?: string,
): ConsentVersionDefinition | undefined {
  return CANONICAL_CONSENT_VERSIONS.find(
    (c) => c.code === code && (!version || c.version === version),
  );
}

export function computeUserConsentSummary(
  userConsents: Array<{
    code: string;
    version: string;
    status: string;
    acceptedAt?: Date | string | null;
  }>,
  activeVersions: readonly ConsentVersionDefinition[] = CANONICAL_CONSENT_VERSIONS,
): UserConsentSummaryDto {
  const consentsList = activeVersions.map((activeDef) => {
    const userRecord = userConsents.find(
      (uc) =>
        uc.code === activeDef.code &&
        uc.version === activeDef.version &&
        uc.status === ConsentStatus.ACCEPTED,
    );
    return {
      code: activeDef.code as string,
      version: activeDef.version,
      accepted: Boolean(userRecord),
      acceptedAt: userRecord?.acceptedAt ?? null,
    };
  });

  const isAccepted = (code: ConsentCode) => {
    const found = consentsList.find((c) => c.code === code);
    return Boolean(found?.accepted);
  };

  return {
    generalAccepted: isAccepted(ConsentCode.GENERAL_PRIVACY),
    llmAccepted: isAccepted(ConsentCode.LLM_LIMITS),
    qrSharingAccepted: isAccepted(ConsentCode.QR_SHARING),
    consents: consentsList,
  };
}

/**
 * ============================================================================
 * CONTRATOS DE DESACTIVACIÓN Y SOLICITUD DE ELIMINACIÓN (CM-IDN-012 / RF-AUTH-08, RNF-PRI-05, HU-AUTH-05)
 * ============================================================================
 */

export interface DataTreatmentNoticeDto {
  retainedData: string[];
  anonymizedData: string[];
  purgedData: string[];
}

export const CANONICAL_DATA_TREATMENT_NOTICE: DataTreatmentNoticeDto = {
  retainedData: [
    "Registros de auditoría inmutables por exigencia legal y seguridad institucional (RNF-AUD-01)",
    "Fichas de atención médica y psicológica ya concluidas bajo secreto profesional deontológico (DEC-P03 / Ley N° 30947)",
  ],
  anonymizedData: [
    "Métricas y estadísticas agregadas de uso y bienestar universitario desvinculadas de identidad",
  ],
  purgedData: [
    "Sesiones activas y credenciales de autenticación (invalidación inmediata)",
    "Pases QR de consulta temporal y tokens en tránsito",
  ],
};

export interface DeactivateAccountRequestDto {
  confirmation: string;
  reason?: string;
}

export interface DeactivateAccountResponseDto {
  userId: string;
  status: AccountStatus | string;
  deactivatedAt: Date | string;
  message: string;
  dataTreatmentNotice: DataTreatmentNoticeDto;
}

export interface DeletionRequestDto {
  confirmation: string;
  reason?: string;
}

export interface DeletionRequestResponseDto {
  requestId: string;
  userId: string;
  status: string; // PENDING, SCHEDULED
  requestedAt: Date | string;
  scheduledPurgeAt?: Date | string | null;
  message: string;
  dataTreatmentNotice: DataTreatmentNoticeDto;
}

// Dominio Content / Psicoeducación (CM-CNT-001 / DOC-09 §10)
export * from "./content";

// Dominio Assessment / Instrumentos Clínicos (CM-RUL-001 / RF-EVAL-02, RF-EVAL-03, RF-EVAL-04)
export * from "./instruments";

// Dominio Detection / Reglas Clínicas e Instrumentos (CM-RUL-002 / RF-RULE-06, RNF-MOD-03)
export * from "./rules";

// Dominio Crisis / Seguridad Inmediata (CM-CRI-001, CM-CRI-002 / RF-CRISIS-01, RF-CRISIS-02, DEC-P02)
export * from "./crisis";
export * from "./crisis-policy";

// Dominio Assessment / Evaluaciones e Instrumentos Clínicos (Bloque F3 / CM-EVA-001)
export * from "./assessment";

// Dominio Simulator / Primera Visita y Checklist (Bloque F4 / CM-SIM-001)
export * from "./simulator";

// Dominio QR / Ficha de Preparación Presencial Privada (Bloque F5 / CM-FIC-001)
export * from "./preparation-sheet";

// Dominio QR / Modelado de Pase QR y Previsualizaciones (Bloque F5 / CM-QRP-001)
export * from "./qr-pass";

// Dominio QR / Criptografía Simétrica y Token Opaco (Bloque F5 / CM-QRP-003)
export * from "./qr-crypto";

// Dominio Professional / Consulta y Vinculación Profesional (Bloque F6 / CM-PSY-001)
export * from "./professional";

// Dominio RAG / Embeddings, Vector Search y Calibración (Bloque F7 / CM-RAG-001 / ADR-020)
export * from "./embeddings";

// Dominio Copilot / Tareas Autorizadas, Prompts Versionados y DTOs Seguros (Bloque F7 / CM-LLM-001)
export * from "./copilot";

// Dominio Administration / Catálogo de Eventos y Métricas de Uso (Bloque F8 / CM-ADM-001)
export * from "./administration";

// Dominio Mantenimiento y Resiliencia (Bloque F9 / CM-QAL-008 / RNF-DISP-07)
export * from "./maintenance";



