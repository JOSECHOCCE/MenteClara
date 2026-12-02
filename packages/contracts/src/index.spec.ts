import { describe, it, expect } from "vitest";
import {
  UserRole,
  AccountStatus,
  InstrumentCode,
  OrientationLevel,
  CopilotTaskCode,
  QrPassStatus,
  QrShareableField,
  SYNTHETIC_SEED_TAG,
  SeedModuleId,
  ResourceKind,
  PermissionAction,
  AuthenticatedUser,
  evaluateAccessPermission,
  buildSessionCookieOptions,
  buildCsrfCookieOptions,
  buildCorsConfig,
  isOriginAllowed,
  isSafeHttpMethod,
  validateCsrfTokens,
  validateOriginOrReferer,
  ApiErrorCode,
  getHttpCodeForError,
  createApiErrorPayload,
  isApiErrorPayload,
  SECURITY_LIMITS,
  sanitizeUserText,
  sanitizeCsvCell,
  redactSensitiveData,
  isPayloadWithinLimit,
  AuditAction,
  AuditOutcome,
  sanitizeAuditMetadata,
  createStructuredLog,
  hashIpAddress,
  IDEMPOTENCY_HEADER_NAME,
  IDEMPOTENCY_TTL_SECONDS,
  isValidIdempotencyKey,
  hashPayload,
  hashIdempotencyKey,
  IdempotencyStatus,
  canReplayIdempotentResult,
  RateLimitBucket,
  DEFAULT_RATE_LIMIT_POLICIES,
  getGenericRateLimitMessage,
  detectCriticalSignal,
  createCrisisResponsePayload,
  createLlmQuotaExceededPayload,
  buildSecurityHeaders,
  CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
  createMaintenanceStatusPayload,
  buildSensitiveCacheHeaders,
  escapeHtml,
  sanitizeHtmlContent,
  sanitizeMarkdownText,
  DEFAULT_SECURITY_HEADERS,
  normalizeEmail,
  isValidEmail,
  DEFAULT_REGISTRATION_ROLE,
  sanitizeUserDto,
  validatePasswordPolicy,
  hashPassword,
  verifyPassword,
  isHashedPassword,
  IDENTITY_CONSTRAINTS,
  hashSessionToken,
  isSessionExpired,
  SESSION_CONSTRAINTS,
  getUserPrimaryRole,
  renderPasswordResetEmailTemplate,
  generatePasswordResetToken,
  hashPasswordResetToken,
  isPasswordResetTokenExpired,
  PASSWORD_RESET_CONSTRAINTS,
  ConsentCode,
  ConsentVersionStatus,
  ConsentStatus,
  CANONICAL_CONSENT_VERSIONS,
  isConsentCodeValid,
  findCanonicalConsentVersion,
  computeUserConsentSummary,
} from "./index.js";

describe("@campusmente/contracts - Contratos de Dominio Puros", () => {
  it("debe contener los roles de usuario esperados para el sistema", () => {
    expect(UserRole.STUDENT).toBe("STUDENT");
    expect(UserRole.PSYCHOLOGIST).toBe("PSYCHOLOGIST");
    expect(UserRole.ADMIN).toBe("ADMIN");
    expect(UserRole.CLINICAL_REVIEWER).toBe("CLINICAL_REVIEWER");
  });

  it("debe contener los estados de cuenta y del pase QR", () => {
    expect(AccountStatus.ACTIVE).toBe("ACTIVE");
    expect(AccountStatus.PENDING_VERIFICATION).toBe("PENDING_VERIFICATION");
    expect(QrPassStatus.ACTIVE).toBe("ACTIVE");
    expect(QrPassStatus.REVOKED).toBe("REVOKED");
    expect(QrPassStatus.EXPIRED).toBe("EXPIRED");
  });

  it("debe contener los instrumentos psicométricos autorizados", () => {
    expect(InstrumentCode.PHQ9).toBe("PHQ9");
    expect(InstrumentCode.GAD7).toBe("GAD7");
  });

  it("debe contener los niveles de orientación definidos en la especificación", () => {
    expect(OrientationLevel.MINIMAL).toBe("MINIMAL");
    expect(OrientationLevel.MILD).toBe("MILD");
    expect(OrientationLevel.MODERATE).toBe("MODERATE");
    expect(OrientationLevel.HIGH).toBe("HIGH");
    expect(OrientationLevel.CRITICAL).toBe("CRITICAL");
  });

  it("debe contener los seis únicos códigos autorizados para el copiloto LLM", () => {
    const copilotCodes = Object.values(CopilotTaskCode);
    expect(copilotCodes).toHaveLength(6);
    expect(copilotCodes).toContain("UNDERSTAND_ORIENTATION");
    expect(copilotCodes).toContain("KNOW_VISIT_PROCESS");
    expect(copilotCodes).toContain("PREPARE_VISIT");
    expect(copilotCodes).toContain("ORGANIZE_QUESTIONS");
    expect(copilotCodes).toContain("EXPLORE_RESOURCE");
    expect(copilotCodes).toContain("GUIDED_BASIC_EXERCISE");
  });

  it("debe definir los campos autorizados para compartir en el pase QR", () => {
    const fields = Object.values(QrShareableField);
    expect(fields).toContain("ORIENTATION_LEVEL");
    expect(fields).toContain("SELECTED_TOPICS");
    expect(fields).toContain("CONCERNS");
    expect(fields).toContain("QUESTIONS");
    expect(fields).toContain("GOALS");
  });

  it("debe definir el marcador explícito para datos sintéticos y los módulos de seed", () => {
    expect(SYNTHETIC_SEED_TAG).toBe("DEMO_SYNTHETIC_UNSCH_2026");
    const moduleIds = Object.values(SeedModuleId);
    expect(moduleIds).toContain(SeedModuleId.F0_FOUNDATIONS);
    expect(moduleIds).toContain(SeedModuleId.F1_IDENTITY);
    expect(moduleIds).toContain(SeedModuleId.F2_EVALUATIONS);
  });

  describe("Matriz de Seguridad y Ownership Central (CM-SEC-001 / RNF-SEC-03, RNF-SEC-04)", () => {
    const studentUser: AuthenticatedUser = {
      id: "student-1",
      email: "estudiante1@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
    };

    const adminUser: AuthenticatedUser = {
      id: "admin-1",
      email: "admin@unsch.edu.pe",
      roles: [UserRole.ADMIN],
      status: AccountStatus.ACTIVE,
    };

    const psychologistUser: AuthenticatedUser = {
      id: "psico-1",
      email: "psicologo@unsch.edu.pe",
      roles: [UserRole.PSYCHOLOGIST],
      status: AccountStatus.ACTIVE,
    };

    const reviewerUser: AuthenticatedUser = {
      id: "revisor-1",
      email: "revisor@unsch.edu.pe",
      roles: [UserRole.CLINICAL_REVIEWER],
      status: AccountStatus.ACTIVE,
    };

    it("permite a un estudiante acceder a sus propios recursos privados (Ownership legítimo)", () => {
      const decision = evaluateAccessPermission({
        user: studentUser,
        action: PermissionAction.READ,
        resource: ResourceKind.ASSESSMENT_DRAFT,
        resourceOwnerId: "student-1",
      });
      expect(decision.granted).toBe(true);
    });

    it("bloquea con OWNERSHIP_VIOLATION_IDOR si StudentA intenta acceder a recurso de StudentB (RNF-SEC-04)", () => {
      const decision = evaluateAccessPermission({
        user: studentUser,
        action: PermissionAction.READ,
        resource: ResourceKind.ASSESSMENT_DRAFT,
        resourceOwnerId: "student-2", // Dueño diferente
      });
      expect(decision.granted).toBe(false);
      expect(decision.reason).toBe("OWNERSHIP_VIOLATION_IDOR");
    });

    it("prohíbe terminantemente al ADMIN acceder a evaluaciones o fichas clínicas individuales (RNF-SEC-03/CA-02)", () => {
      const decision = evaluateAccessPermission({
        user: adminUser,
        action: PermissionAction.READ,
        resource: ResourceKind.ASSESSMENT,
        resourceOwnerId: "student-1",
      });
      expect(decision.granted).toBe(false);
      expect(decision.reason).toBe("ADMIN_CLINICAL_ACCESS_PROHIBITED");
    });

    it("bloquea a un estudiante acceder a rutas de configuración de reglas o admin (RNF-SEC-03/CA-01)", () => {
      const decisionRules = evaluateAccessPermission({
        user: studentUser,
        action: PermissionAction.UPDATE,
        resource: ResourceKind.RULE_CONFIGURATION,
      });
      expect(decisionRules.granted).toBe(false);
      expect(decisionRules.reason).toBe("ROLE_NOT_CLINICAL_REVIEWER");

      const decisionAdmin = evaluateAccessPermission({
        user: studentUser,
        action: PermissionAction.READ,
        resource: ResourceKind.ADMIN_METRICS,
      });
      expect(decisionAdmin.granted).toBe(false);
      expect(decisionAdmin.reason).toBe("ROLE_NOT_ADMIN");
    });

    it("permite a un psicólogo consultar pases QR pero no editar reglas clínicas", () => {
      const decisionQr = evaluateAccessPermission({
        user: psychologistUser,
        action: PermissionAction.READ,
        resource: ResourceKind.QR_PASS,
        resourceOwnerId: "student-1",
      });
      expect(decisionQr.granted).toBe(true);

      const decisionRules = evaluateAccessPermission({
        user: psychologistUser,
        action: PermissionAction.UPDATE,
        resource: ResourceKind.RULE_CONFIGURATION,
      });
      expect(decisionRules.granted).toBe(false);
    });

    it("permite al revisor clínico gestionar reglas psicométricas y protocolos de crisis", () => {
      const decisionRules = evaluateAccessPermission({
        user: reviewerUser,
        action: PermissionAction.UPDATE,
        resource: ResourceKind.RULE_CONFIGURATION,
      });
      expect(decisionRules.granted).toBe(true);

      const decisionCrisis = evaluateAccessPermission({
        user: reviewerUser,
        action: PermissionAction.UPDATE,
        resource: ResourceKind.CRISIS_PROTOCOL,
      });
      expect(decisionCrisis.granted).toBe(true);
    });

    it("deniega de forma absoluta cualquier operación si la cuenta está SUSPENDIDA o DESACTIVADA", () => {
      const suspendedUser: AuthenticatedUser = {
        ...studentUser,
        status: AccountStatus.SUSPENDED,
      };
      const decisionSuspended = evaluateAccessPermission({
        user: suspendedUser,
        action: PermissionAction.READ,
        resource: ResourceKind.ASSESSMENT_DRAFT,
        resourceOwnerId: suspendedUser.id,
      });
      expect(decisionSuspended.granted).toBe(false);
      expect(decisionSuspended.reason).toBe("ACCOUNT_SUSPENDED");

      const deactivatedUser: AuthenticatedUser = {
        ...studentUser,
        status: AccountStatus.DEACTIVATED,
      };
      const decisionDeactivated = evaluateAccessPermission({
        user: deactivatedUser,
        action: PermissionAction.READ,
        resource: ResourceKind.ASSESSMENT_DRAFT,
        resourceOwnerId: deactivatedUser.id,
      });
      expect(decisionDeactivated.granted).toBe(false);
      expect(decisionDeactivated.reason).toBe("ACCOUNT_DEACTIVATED");
    });
  });

  describe("Políticas de Seguridad de Cookies, CORS y CSRF (CM-SEC-002)", () => {
    it("genera opciones seguras de cookie de sesión (HttpOnly, SameSite=Strict)", () => {
      const devOptions = buildSessionCookieOptions(false);
      expect(devOptions.name).toBe("cm_session");
      expect(devOptions.httpOnly).toBe(true);
      expect(devOptions.secure).toBe(false); // HTTP local
      expect(devOptions.sameSite).toBe("strict");
      expect(devOptions.path).toBe("/");
      expect(devOptions.maxAge).toBeGreaterThan(0);

      const prodOptions = buildSessionCookieOptions(true);
      expect(prodOptions.secure).toBe(true); // HTTPS obligatorio en producción
      expect(prodOptions.httpOnly).toBe(true);
      expect(prodOptions.sameSite).toBe("strict");
    });

    it("genera opciones de cookie CSRF legibles por JS para doble submit (SameSite=Strict)", () => {
      const devOptions = buildCsrfCookieOptions(false);
      expect(devOptions.name).toBe("cm_csrf");
      expect(devOptions.httpOnly).toBe(false); // Cliente JS debe leerla para el header
      expect(devOptions.secure).toBe(false);
      expect(devOptions.sameSite).toBe("strict");

      const prodOptions = buildCsrfCookieOptions(true);
      expect(prodOptions.secure).toBe(true);
      expect(prodOptions.httpOnly).toBe(false);
    });

    it("genera configuración CORS restrictiva con credentials=true y cabeceras CSRF autorizadas", () => {
      const corsDev = buildCorsConfig("http://localhost:3000", false);
      expect(corsDev.credentials).toBe(true);
      expect(corsDev.allowedOrigins).toContain("http://localhost:3000");
      expect(corsDev.allowedOrigins).toContain("http://127.0.0.1:3000");
      expect(corsDev.allowedHeaders).toContain("X-CSRF-Token");
      expect(corsDev.allowedHeaders).toContain("Content-Type");
      expect(corsDev.exposedHeaders).toContain("X-CSRF-Token");

      const corsProd = buildCorsConfig(
        "https://campusmente.unsch.edu.pe",
        true,
      );
      expect(corsProd.credentials).toBe(true);
      expect(corsProd.allowedOrigins).toEqual([
        "https://campusmente.unsch.edu.pe",
      ]);
      expect(corsProd.allowedOrigins).not.toContain("http://localhost:3000");
    });

    it("valida orígenes permitidos y rechaza sitios maliciosos en CORS", () => {
      const allowed = [
        "https://campusmente.unsch.edu.pe",
        "http://localhost:3000",
      ];
      expect(isOriginAllowed("https://campusmente.unsch.edu.pe", allowed)).toBe(
        true,
      );
      expect(isOriginAllowed("http://localhost:3000", allowed)).toBe(true);
      expect(isOriginAllowed("https://evil-phishing.com", allowed)).toBe(false);
      expect(isOriginAllowed("http://localhost:4000", allowed)).toBe(false);
    });

    it("identifica métodos HTTP seguros y de mutación para CSRF", () => {
      expect(isSafeHttpMethod("GET")).toBe(true);
      expect(isSafeHttpMethod("head")).toBe(true);
      expect(isSafeHttpMethod("OPTIONS")).toBe(true);

      expect(isSafeHttpMethod("POST")).toBe(false);
      expect(isSafeHttpMethod("PUT")).toBe(false);
      expect(isSafeHttpMethod("PATCH")).toBe(false);
      expect(isSafeHttpMethod("DELETE")).toBe(false);
    });

    it("valida correspondencia de tokens CSRF con comparación segura", () => {
      const validToken = "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6";

      // Coincidencia exacta
      expect(validateCsrfTokens(validToken, validToken)).toEqual({
        valid: true,
      });

      // Ausencia de cookie
      expect(validateCsrfTokens(undefined, validToken)).toEqual({
        valid: false,
        reason: "MISSING_CSRF_COOKIE",
      });

      // Ausencia de header
      expect(validateCsrfTokens(validToken, undefined)).toEqual({
        valid: false,
        reason: "MISSING_CSRF_HEADER",
      });

      // Discrepancia de tokens
      expect(
        validateCsrfTokens(validToken, "different-token-attacker-forge1234"),
      ).toEqual({
        valid: false,
        reason: "CSRF_TOKEN_MISMATCH",
      });

      // Longitud insuficiente
      expect(validateCsrfTokens("short", "short")).toEqual({
        valid: false,
        reason: "INVALID_TOKEN_LENGTH",
      });
    });

    it("valida origen y referer para peticiones de mutación frente a cross-site forgery", () => {
      const allowedOrigins = [
        "https://campusmente.unsch.edu.pe",
        "http://localhost:3000",
      ];

      // Origen válido
      expect(
        validateOriginOrReferer(
          "http://localhost:3000",
          undefined,
          allowedOrigins,
        ),
      ).toEqual({ valid: true });

      // Origen malicioso
      expect(
        validateOriginOrReferer(
          "https://evil-hacker.com",
          undefined,
          allowedOrigins,
        ),
      ).toEqual({ valid: false, reason: "ORIGIN_NOT_ALLOWED" });

      // Sin origen pero con referer legítimo
      expect(
        validateOriginOrReferer(
          undefined,
          "https://campusmente.unsch.edu.pe/estudiante/evaluacion",
          allowedOrigins,
        ),
      ).toEqual({ valid: true });

      // Referer malicioso
      expect(
        validateOriginOrReferer(
          undefined,
          "https://evil-hacker.com/phishing",
          allowedOrigins,
        ),
      ).toEqual({ valid: false, reason: "REFERER_NOT_ALLOWED" });
    });
  });

  describe("Normalización de Validación, Errores y Límites (CM-SEC-003)", () => {
    it("debe contener el catálogo de códigos de error canónicos de la API", () => {
      expect(ApiErrorCode.VALIDATION_ERROR).toBe("VALIDATION_ERROR");
      expect(ApiErrorCode.UNAUTHENTICATED).toBe("UNAUTHENTICATED");
      expect(ApiErrorCode.FORBIDDEN).toBe("FORBIDDEN");
      expect(ApiErrorCode.NOT_FOUND).toBe("NOT_FOUND");
      expect(ApiErrorCode.CONFLICT).toBe("CONFLICT");
      expect(ApiErrorCode.REVISION_CONFLICT).toBe("REVISION_CONFLICT");
      expect(ApiErrorCode.GONE).toBe("GONE");
      expect(ApiErrorCode.PAYLOAD_TOO_LARGE).toBe("PAYLOAD_TOO_LARGE");
      expect(ApiErrorCode.UNPROCESSABLE_ENTITY).toBe("UNPROCESSABLE_ENTITY");
      expect(ApiErrorCode.CRISIS_ROUTED).toBe("CRISIS_ROUTED");
      expect(ApiErrorCode.RATE_LIMIT_EXCEEDED).toBe("RATE_LIMIT_EXCEEDED");
      expect(ApiErrorCode.INTERNAL_ERROR).toBe("INTERNAL_ERROR");
      expect(ApiErrorCode.SERVICE_UNAVAILABLE).toBe("SERVICE_UNAVAILABLE");
      expect(ApiErrorCode.MAINTENANCE_MODE).toBe("MAINTENANCE_MODE");
      expect(ApiErrorCode.FILE_UPLOAD_BLOCKED).toBe("FILE_UPLOAD_BLOCKED");
    });

    it("debe mapear correctamente códigos de error canónicos a estados HTTP", () => {
      expect(getHttpCodeForError(ApiErrorCode.VALIDATION_ERROR)).toBe(400);
      expect(getHttpCodeForError(ApiErrorCode.UNAUTHENTICATED)).toBe(401);
      expect(getHttpCodeForError(ApiErrorCode.FORBIDDEN)).toBe(403);
      expect(getHttpCodeForError(ApiErrorCode.NOT_FOUND)).toBe(404);
      expect(getHttpCodeForError(ApiErrorCode.CONFLICT)).toBe(409);
      expect(getHttpCodeForError(ApiErrorCode.REVISION_CONFLICT)).toBe(409);
      expect(getHttpCodeForError(ApiErrorCode.GONE)).toBe(410);
      expect(getHttpCodeForError(ApiErrorCode.PAYLOAD_TOO_LARGE)).toBe(413);
      expect(getHttpCodeForError(ApiErrorCode.UNPROCESSABLE_ENTITY)).toBe(422);
      expect(getHttpCodeForError(ApiErrorCode.CRISIS_ROUTED)).toBe(422);
      expect(getHttpCodeForError(ApiErrorCode.RATE_LIMIT_EXCEEDED)).toBe(429);
      expect(getHttpCodeForError(ApiErrorCode.INTERNAL_ERROR)).toBe(500);
      expect(getHttpCodeForError(ApiErrorCode.SERVICE_UNAVAILABLE)).toBe(503);
      expect(getHttpCodeForError(ApiErrorCode.MAINTENANCE_MODE)).toBe(503);
      expect(getHttpCodeForError(ApiErrorCode.FILE_UPLOAD_BLOCKED)).toBe(415);
    });

    it("debe construir y verificar la estructura canónica de ApiErrorPayload", () => {
      const payload = createApiErrorPayload(
        ApiErrorCode.VALIDATION_ERROR,
        "Error en los campos enviados.",
        "req-uuid-1234",
        [{ field: "email", code: "INVALID_EMAIL" }],
      );

      expect(payload).toEqual({
        error: {
          code: "VALIDATION_ERROR",
          message: "Error en los campos enviados.",
          requestId: "req-uuid-1234",
          fieldErrors: [{ field: "email", code: "INVALID_EMAIL" }],
        },
      });

      expect(isApiErrorPayload(payload)).toBe(true);
      expect(isApiErrorPayload({ error: "simple string" })).toBe(false);
      expect(isApiErrorPayload(null)).toBe(false);
    });

    it("debe definir los límites de seguridad y rendimiento del sistema (SECURITY_LIMITS)", () => {
      expect(SECURITY_LIMITS.MAX_JSON_BODY_BYTES).toBe(102400); // 100 KB
      expect(SECURITY_LIMITS.MAX_FREE_TEXT_LENGTH).toBe(2000); // RNF-PERF-09, DOC-22
      expect(SECURITY_LIMITS.MAX_LLM_INPUT_LENGTH).toBe(4000); // RNF-PERF-09
      expect(SECURITY_LIMITS.MAX_BATCH_ITEMS).toBe(50);
      expect(SECURITY_LIMITS.DEFAULT_PAGE_SIZE).toBe(20);
      expect(SECURITY_LIMITS.MAX_PAGE_SIZE).toBe(100);
    });

    it("debe sanitizar texto de usuario neutralizando scripts y etiquetas HTML (RNF-SEC-07/CA-02)", () => {
      const xssInput =
        "<script>alert('pwned')</script> Hola & bienvenida \"amiga\"";
      const sanitized = sanitizeUserText(xssInput);

      expect(sanitized).not.toContain("<script>");
      expect(sanitized).not.toContain("</script>");
      expect(sanitized).toBe(
        "&lt;script&gt;alert(&#39;pwned&#39;)&lt;/script&gt; Hola &amp; bienvenida &quot;amiga&quot;",
      );

      const jsLinkInput = "javascript:alert(1)";
      expect(sanitizeUserText(jsLinkInput)).toBe("[bloqueado]");
    });

    it("debe neutralizar fórmulas maliciosas en celdas de exportación CSV (DOC-22 fila 59)", () => {
      expect(sanitizeCsvCell("=1+2")).toBe("'=1+2");
      expect(sanitizeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
      expect(sanitizeCsvCell("-5+5")).toBe("'-5+5");
      expect(sanitizeCsvCell("@SUM(A1:A10)")).toBe("'@SUM(A1:A10)");
      expect(sanitizeCsvCell("\tcalc")).toBe("'\tcalc");
      expect(sanitizeCsvCell("\rcalc")).toBe("'\rcalc");
      expect(sanitizeCsvCell("Texto legítimo normal")).toBe(
        "Texto legítimo normal",
      );
      expect(sanitizeCsvCell("123")).toBe("123");
    });

    it("debe redactar datos sensibles, contraseñas, API keys y credenciales de DB (RNF-SEC-10)", () => {
      const textWithSecrets =
        "Error al conectar: postgresql://postgres:miPasswordSecreto123@localhost:5432/campusmente con api_key AIzaSyAbc123_456 y token Bearer eyJhbGciOiJIUzI1NiJ9";
      const redacted = redactSensitiveData(textWithSecrets);

      expect(redacted).not.toContain("miPasswordSecreto123");
      expect(redacted).not.toContain("AIzaSyAbc123_456");
      expect(redacted).not.toContain("eyJhbGciOiJIUzI1NiJ9");
      expect(redacted).toContain(
        "postgresql://postgres:[REDACTED]@localhost:5432/campusmente",
      );
      expect(redacted).toContain("api_key [REDACTED_API_KEY]");
      expect(redacted).toContain("Bearer [REDACTED_TOKEN]");
    });

    it("debe verificar si el tamaño de payload se encuentra dentro del límite autorizado", () => {
      expect(isPayloadWithinLimit(1000)).toBe(true);
      expect(isPayloadWithinLimit(SECURITY_LIMITS.MAX_JSON_BODY_BYTES)).toBe(
        true,
      );
      expect(
        isPayloadWithinLimit(SECURITY_LIMITS.MAX_JSON_BODY_BYTES + 1),
      ).toBe(false);
      expect(isPayloadWithinLimit(50, 40)).toBe(false);
      expect(isPayloadWithinLimit(30, 40)).toBe(true);
    });
  });

  describe("Auditoría Append-Only y Logs Redactados (CM-SEC-004 / RNF-AUD-01, 02, RNF-OBS-01, 04)", () => {
    it("debe contener el catálogo de eventos críticos de auditoría (RNF-AUD-01/CA-01)", () => {
      expect(AuditAction.ROLE_ASSIGNED).toBe("ROLE_ASSIGNED");
      expect(AuditAction.ROLE_REVOKED).toBe("ROLE_REVOKED");
      expect(AuditAction.AUTH_LOGIN).toBe("AUTH_LOGIN");
      expect(AuditAction.AUTH_LOGIN_FAILED).toBe("AUTH_LOGIN_FAILED");
      expect(AuditAction.ACCOUNT_SUSPENDED).toBe("ACCOUNT_SUSPENDED");
      expect(AuditAction.QR_PASS_CREATED).toBe("QR_PASS_CREATED");
      expect(AuditAction.QR_PASS_CONSULTED).toBe("QR_PASS_CONSULTED");
      expect(AuditAction.QR_PASS_CONSULT_FAILED).toBe("QR_PASS_CONSULT_FAILED");
      expect(AuditAction.QR_PASS_ATTENDED).toBe("QR_PASS_ATTENDED");
      expect(AuditAction.QR_PASS_REVOKED).toBe("QR_PASS_REVOKED");
      expect(AuditAction.CONTENT_PUBLISHED).toBe("CONTENT_PUBLISHED");
      expect(AuditAction.RULE_CONFIGURATION_UPDATED).toBe(
        "RULE_CONFIGURATION_UPDATED",
      );
      expect(AuditAction.CRISIS_PROTOCOL_TRIGGERED).toBe(
        "CRISIS_PROTOCOL_TRIGGERED",
      );
      expect(AuditAction.LLM_PROMPT_INJECTION_BLOCKED).toBe(
        "LLM_PROMPT_INJECTION_BLOCKED",
      );
      expect(AuditAction.SECURITY_VIOLATION_IDOR).toBe(
        "SECURITY_VIOLATION_IDOR",
      );
      expect(AuditAction.SECURITY_CSRF_REJECTED).toBe("SECURITY_CSRF_REJECTED");
      expect(AuditAction.CRITICAL_SYSTEM_ERROR).toBe("CRITICAL_SYSTEM_ERROR");
    });

    it("debe contener los resultados posibles de eventos de auditoría (AuditOutcome)", () => {
      expect(AuditOutcome.SUCCESS).toBe("SUCCESS");
      expect(AuditOutcome.DENIED).toBe("DENIED");
      expect(AuditOutcome.FAILED).toBe("FAILED");
    });

    it("debe sanitizar metadata de auditoría redactando contraseñas, tokens y respuestas íntimas", () => {
      const rawMetadata = {
        instrumentCode: "PHQ9",
        count: 9,
        requestId: "req-123",
        password: "SuperSecretPassword!",
        sessionToken: "cm_session_secret_token_abc",
        apiKey: "AIzaSyTestApiKey_12345",
        answers: [3, 2, 3], // PII clínica íntima que no debe ir a auditoría genérica
        clinicalNotes: "Estudiante manifiesta ideación depresiva",
        nested: {
          secretKey: "nested-secret",
          safeSetting: "dark-mode",
        },
      };

      const sanitized = sanitizeAuditMetadata(rawMetadata);

      expect(sanitized.instrumentCode).toBe("PHQ9");
      expect(sanitized.count).toBe(9);
      expect(sanitized.requestId).toBe("req-123");
      expect(sanitized.password).toBe("[REDACTED]");
      expect(sanitized.sessionToken).toBe("[REDACTED]");
      expect(sanitized.apiKey).toBe("[REDACTED]");
      expect(sanitized.answers).toBe("[REDACTED]");
      expect(sanitized.clinicalNotes).toBe("[REDACTED]");
      expect((sanitized.nested as any).secretKey).toBe("[REDACTED]");
      expect((sanitized.nested as any).safeSetting).toBe("dark-mode");
    });

    it("debe estructurar logs con requestId, módulo, nivel y redacción de secretos (RNF-OBS-01, 04)", () => {
      const log = createStructuredLog({
        level: "INFO",
        requestId: "corr-trace-888",
        module: "SecurityModule",
        event: "AUTH_LOGIN_SUCCESS",
        message: "Usuario inició sesión con contraseña: secretPass999",
        metadata: {
          token: "secret-token-value",
          userId: "usr-456",
        },
      });

      expect(log.timestamp).toBeDefined();
      expect(log.level).toBe("INFO");
      expect(log.requestId).toBe("corr-trace-888");
      expect(log.module).toBe("SecurityModule");
      expect(log.event).toBe("AUTH_LOGIN_SUCCESS");
      expect(log.message).not.toContain("secretPass999");
      expect(log.message).toContain("[REDACTED]");
      expect(log.metadata?.token).toBe("[REDACTED]");
      expect(log.metadata?.userId).toBe("usr-456");
    });

    it("debe anonimizar direcciones IP generando hash SHA-256 unidireccional (RNF-AUD-01)", () => {
      const ip = "192.168.1.100";
      const hash1 = hashIpAddress(ip, "salt-test");
      const hash2 = hashIpAddress(ip, "salt-test");
      const hashOtherIp = hashIpAddress("192.168.1.101", "salt-test");

      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
      expect(hash1).toBe(hash2); // Determinista para la misma IP y salt
      expect(hash1).not.toBe(hashOtherIp); // Diferente para distinta IP
      expect(hash1).not.toContain("192.168.1.100"); // Sin texto plano
    });
  });

  describe("Idempotencia Transaccional (CM-SEC-005 / RNF-REL-05, RNF-REL-06, DOC-22)", () => {
    it("debe definir la cabecera estándar y el TTL de 24 horas demo", () => {
      expect(IDEMPOTENCY_HEADER_NAME).toBe("idempotency-key");
      expect(IDEMPOTENCY_TTL_SECONDS).toBe(24 * 60 * 60); // 86400s
    });

    it("debe validar formato seguro de clave de idempotencia (16-128 caracteres)", () => {
      expect(
        isValidIdempotencyKey("123e4567-e89b-12d3-a456-426614174000"),
      ).toBe(true);
      expect(isValidIdempotencyKey("custom-idem-key-user-123456789")).toBe(
        true,
      );
      expect(isValidIdempotencyKey("")).toBe(false);
      expect(isValidIdempotencyKey("short")).toBe(false); // < 16
      expect(isValidIdempotencyKey("a".repeat(129))).toBe(false); // > 128
      expect(isValidIdempotencyKey("key with spaces!!$$")).toBe(false);
    });

    it("debe calcular hash determinista e insensible al orden de propiedades del payload (SHA-256)", () => {
      const payload1 = {
        assessmentId: "123",
        answers: [1, 2, 3],
        metadata: { note: "ok" },
      };
      const payload2 = {
        answers: [1, 2, 3],
        metadata: { note: "ok" },
        assessmentId: "123",
      };
      const payloadDifferent = {
        assessmentId: "123",
        answers: [1, 2, 4],
        metadata: { note: "ok" },
      };

      const hash1 = hashPayload(payload1);
      const hash2 = hashPayload(payload2);
      const hashDiff = hashPayload(payloadDifferent);

      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
      expect(hash1).toBe(hash2);
      expect(hash1).not.toBe(hashDiff);
    });

    it("debe calcular hash determinista para la clave de idempotencia", () => {
      const key = "test-key-uuid-1234-5678";
      const hash = hashIdempotencyKey(key);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(hash).toBe(hashIdempotencyKey(key));
    });

    it("debe mapear ApiErrorCode.IDEMPOTENCY_CONFLICT a código HTTP 409", () => {
      expect(ApiErrorCode.IDEMPOTENCY_CONFLICT).toBe("IDEMPOTENCY_CONFLICT");
      expect(getHttpCodeForError(ApiErrorCode.IDEMPOTENCY_CONFLICT)).toBe(409);
    });

    it("debe evaluar adecuadamente condiciones de replay sensible impidiendo replay si el recurso está revocado (DOC-22)", () => {
      // Caso 1: Todo válido
      const validReplay = canReplayIdempotentResult({
        status: IdempotencyStatus.COMPLETED,
        actorAuthorized: true,
        resourceRevoked: false,
      });
      expect(validReplay.canReplay).toBe(true);

      // Caso 2: Recurso revocado -> Replay denegado con RESOURCE_REVOKED
      const revokedReplay = canReplayIdempotentResult({
        status: IdempotencyStatus.COMPLETED,
        actorAuthorized: true,
        resourceRevoked: true,
      });
      expect(revokedReplay.canReplay).toBe(false);
      expect(revokedReplay.reason).toBe("RESOURCE_REVOKED");

      // Caso 3: Actor ya no autorizado -> Replay denegado con UNAUTHORIZED_ACTOR
      const unauthorizedReplay = canReplayIdempotentResult({
        status: IdempotencyStatus.COMPLETED,
        actorAuthorized: false,
        resourceRevoked: false,
      });
      expect(unauthorizedReplay.canReplay).toBe(false);
      expect(unauthorizedReplay.reason).toBe("UNAUTHORIZED_ACTOR");

      // Caso 4: Operación no completada (en progreso o fallida) -> NOT_COMPLETED
      const inProgressReplay = canReplayIdempotentResult({
        status: IdempotencyStatus.IN_PROGRESS,
        actorAuthorized: true,
        resourceRevoked: false,
      });
      expect(inProgressReplay.canReplay).toBe(false);
      expect(inProgressReplay.reason).toBe("NOT_COMPLETED");
    });
  });

  describe("Rate Limiting y Prioridad Ética de Crisis (CM-SEC-006 / RNF-SEC-06, RNF-LLM-09, DOC-22)", () => {
    it("debe definir buckets y políticas de rate limit configurables por defecto", () => {
      expect(RateLimitBucket.AUTH_LOGIN).toBe("AUTH_LOGIN");
      expect(RateLimitBucket.PASSWORD_RESET).toBe("PASSWORD_RESET");
      expect(RateLimitBucket.QR_SCAN).toBe("QR_SCAN");
      expect(RateLimitBucket.LLM_COPILOT).toBe("LLM_COPILOT");
      expect(RateLimitBucket.GENERAL).toBe("GENERAL");

      expect(
        DEFAULT_RATE_LIMIT_POLICIES[RateLimitBucket.AUTH_LOGIN].maxRequests,
      ).toBe(5);
      expect(
        DEFAULT_RATE_LIMIT_POLICIES[RateLimitBucket.AUTH_LOGIN].windowSeconds,
      ).toBe(900); // 15m
      expect(
        DEFAULT_RATE_LIMIT_POLICIES[RateLimitBucket.PASSWORD_RESET].maxRequests,
      ).toBe(3);
      expect(
        DEFAULT_RATE_LIMIT_POLICIES[RateLimitBucket.LLM_COPILOT].maxRequests,
      ).toBe(10);
      expect(
        DEFAULT_RATE_LIMIT_POLICIES[RateLimitBucket.LLM_COPILOT].windowSeconds,
      ).toBe(3600); // 1h
    });

    it("debe proveer un mensaje genérico para bloqueos de autenticación que no expone existencia de cuentas (RNF-SEC-06/CA-02)", () => {
      const msg = getGenericRateLimitMessage(RateLimitBucket.AUTH_LOGIN);
      expect(msg).toContain("Demasiados intentos");
      expect(msg).not.toContain("usuario");
      expect(msg).not.toContain("correo");
      expect(msg).not.toContain("cuenta existente");
    });

    it("debe detectar señales críticas de riesgo vital en texto libre y en ítem 9 de PHQ-9 (Prioridad Ética)", () => {
      // Texto con ideación suicida explícita
      expect(
        detectCriticalSignal(
          "Ya no quiero vivir, siento que quiero suicidarme",
        ),
      ).toBe(true);
      expect(
        detectCriticalSignal("Quiero acabar con todo y terminar con mi vida"),
      ).toBe(true);
      expect(detectCriticalSignal("Estoy pensando en matarme")).toBe(true);

      // Texto de consulta psicológica cotidiana no crítica
      expect(
        detectCriticalSignal(
          "Me siento muy estresado con los parciales de anatomía",
        ),
      ).toBe(false);
      expect(
        detectCriticalSignal(
          "Tengo dificultades para concentrarme al estudiar",
        ),
      ).toBe(false);
      expect(
        detectCriticalSignal("¿Qué técnicas de respiración me recomiendas?"),
      ).toBe(false);

      // Evaluación estructurada PHQ-9 con ítem 9 > 0
      const assessmentWithRisk = {
        answers: [
          { itemCode: "item_1", numericValue: 2 },
          { itemCode: "item_9", numericValue: 1 }, // Pensamientos de muerte/autolesión
        ],
      };
      expect(detectCriticalSignal(assessmentWithRisk)).toBe(true);

      const assessmentWithoutRisk = {
        answers: [
          { itemCode: "item_1", numericValue: 3 },
          { itemCode: "item_9", numericValue: 0 },
        ],
      };
      expect(detectCriticalSignal(assessmentWithoutRisk)).toBe(false);
    });

    it("debe construir el payload canónico 422 CRISIS_ROUTED con contactos de auxilio institucional UNSCH (DOC-22)", () => {
      const crisisPayload = createCrisisResponsePayload({
        message: "Señal de alerta detectada",
        requestId: "trace-crisis-123",
        assessmentId: "eval-synth-001",
      });

      expect(crisisPayload.error.code).toBe(ApiErrorCode.CRISIS_ROUTED);
      expect(crisisPayload.error.requestId).toBe("trace-crisis-123");
      expect(crisisPayload.data.outcome).toBe("CRISIS");
      expect(crisisPayload.data.assessmentId).toBe("eval-synth-001");
      expect(
        crisisPayload.data.guidance.contacts.length,
      ).toBeGreaterThanOrEqual(2);
      expect(
        crisisPayload.data.guidance.contacts.some((c) =>
          c.phone.includes("113"),
        ),
      ).toBe(true);
      expect(
        crisisPayload.data.guidance.contacts.some((c) =>
          c.name.includes("UNSCH"),
        ),
      ).toBe(true);
    });

    it("debe construir respuesta estructurada de cuota LLM agotada con recursos de contingencia sin error técnico (RNF-LLM-09/CA-02, CA-03)", () => {
      const quotaPayload = createLlmQuotaExceededPayload({
        requestId: "trace-llm-quota-456",
        resetInSeconds: 1800,
      });

      expect(quotaPayload.error.code).toBe(ApiErrorCode.RATE_LIMIT_EXCEEDED);
      expect(quotaPayload.error.requestId).toBe("trace-llm-quota-456");
      expect(quotaPayload.error.message).toContain("límite de consultas");
      expect(quotaPayload.fallbackResources.length).toBeGreaterThanOrEqual(2);
      expect(
        quotaPayload.fallbackResources.some(
          (r) => r.category === "RESPIRACION",
        ),
      ).toBe(true);
    });
  });

  describe("Encabezados de Seguridad Web y Sanitización de Renderizado (CM-SEC-007 / RNF-SEC-07, RNF-SEC-12)", () => {
    it("debe generar encabezados de seguridad web por defecto con CSP restrictiva y anti-framing (RNF-SEC-12/CA-01, CA-02)", () => {
      expect(DEFAULT_SECURITY_HEADERS["X-Frame-Options"]).toBe("DENY");
      expect(DEFAULT_SECURITY_HEADERS["X-Content-Type-Options"]).toBe(
        "nosniff",
      );

      const headers = buildSecurityHeaders();

      // Anti-framing (Clickjacking)
      expect(headers["X-Frame-Options"]).toBe("DENY");
      expect(headers["Content-Security-Policy"]).toContain(
        "frame-ancestors 'none'",
      );

      // MIME Sniffing y Referrer
      expect(headers["X-Content-Type-Options"]).toBe("nosniff");
      expect(headers["Referrer-Policy"]).toBe(
        "strict-origin-when-cross-origin",
      );

      // CSP directivas críticas
      expect(headers["Content-Security-Policy"]).toContain(
        "default-src 'self'",
      );
      expect(headers["Content-Security-Policy"]).toContain("object-src 'none'");
      expect(headers["Content-Security-Policy"]).toContain("base-uri 'self'");

      // Sin HSTS en modo development por defecto
      expect(headers["Strict-Transport-Security"]).toBeUndefined();
    });

    it("debe incluir HSTS con max-age y preload cuando isProduction o enableHsts es true (RNF-SEC-01)", () => {
      const prodHeaders = buildSecurityHeaders({ isProduction: true });
      expect(prodHeaders["Strict-Transport-Security"]).toBe(
        "max-age=31536000; includeSubDomains; preload",
      );

      const forcedHstsHeaders = buildSecurityHeaders({
        isProduction: false,
        enableHsts: true,
      });
      expect(forcedHstsHeaders["Strict-Transport-Security"]).toBe(
        "max-age=31536000; includeSubDomains; preload",
      );
    });

    it("debe permitir extender orígenes en connect-src para APIs y servicios externos permitidos", () => {
      const customHeaders = buildSecurityHeaders({
        extraConnectSrc: [
          "https://api.campusmente.pe",
          "wss://realtime.campusmente.pe",
        ],
      });
      expect(customHeaders["Content-Security-Policy"]).toContain(
        "connect-src 'self' https://api.campusmente.pe wss://realtime.campusmente.pe",
      );
    });

    it("debe generar encabezados anti-caché para datos sensibles y pantallas clínicas (RNF-SEC-07, RNF-PRI-01)", () => {
      const cacheHeaders = buildSensitiveCacheHeaders();
      expect(cacheHeaders["Cache-Control"]).toBe(
        "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      );
      expect(cacheHeaders["Pragma"]).toBe("no-cache");
      expect(cacheHeaders["Expires"]).toBe("0");
      expect(cacheHeaders["Surrogate-Control"]).toBe("no-store");
    });

    it("debe escapar caracteres peligrosos en escapeHtml para neutralizar inyecciones de código", () => {
      const payload = `<script>alert("XSS & 'pwned'")</script>/`;
      const escaped = escapeHtml(payload);
      expect(escaped).toBe(
        "&lt;script&gt;alert(&quot;XSS &amp; &#39;pwned&#39;&quot;)&lt;&#x2F;script&gt;&#x2F;",
      );
      expect(escaped).not.toContain("<script>");
      expect(escaped).not.toContain("</script>");
    });

    it("debe neutralizar scripts, atributos de eventos y protocolos peligrosos en sanitizeHtmlContent (RNF-SEC-07/CA-02)", () => {
      // 1. Script tag
      const maliciousScript =
        "<p>Hola</p><script>alert('pwned')</script><span>Mundo</span>";
      const sanitizedScript = sanitizeHtmlContent(maliciousScript);
      expect(sanitizedScript).not.toContain("<script>");
      expect(sanitizedScript).not.toContain("alert('pwned')");
      expect(sanitizedScript).toContain("<p>Hola</p>");
      expect(sanitizedScript).toContain("<span>Mundo</span>");

      // 2. Event handler en etiqueta
      const maliciousEvent = `<img src="invalido.png" onerror="alert(document.cookie)" alt="Foto" />`;
      const sanitizedEvent = sanitizeHtmlContent(maliciousEvent);
      expect(sanitizedEvent).not.toContain("onerror");
      expect(sanitizedEvent).not.toContain("document.cookie");

      // 3. Protocolo javascript: en href
      const maliciousLink = `<a href="javascript:alert(1)">Enlace sospechoso</a>`;
      const sanitizedLink = sanitizeHtmlContent(maliciousLink);
      expect(sanitizedLink).not.toContain("javascript:");

      // 4. iframe malicioso
      const maliciousIframe = `<iframe src="https://evil.example.com"></iframe>`;
      const sanitizedIframe = sanitizeHtmlContent(maliciousIframe);
      expect(sanitizedIframe).not.toContain("<iframe");

      // 5. Enlace seguro debe agregar rel="noopener noreferrer"
      const safeLink = `<a href="https://unsch.edu.pe" target="_blank">Portal UNSCH</a>`;
      const sanitizedSafeLink = sanitizeHtmlContent(safeLink);
      expect(sanitizedSafeLink).toContain(`href="https://unsch.edu.pe"`);
      expect(sanitizedSafeLink).toContain(`rel="noopener noreferrer"`);
    });

    it("debe sanitizar fragmentos HTML incrustados en texto Markdown preservando sintaxis legítima", () => {
      const rawMarkdown =
        '## Título\n**Importante** <script>alert(1)</script> y un <a href="javascript:evil()">link</a>';
      const sanitized = sanitizeMarkdownText(rawMarkdown);
      expect(sanitized).toContain("## Título");
      expect(sanitized).toContain("**Importante**");
      expect(sanitized).not.toContain("<script>");
      expect(sanitized).not.toContain("javascript:evil()");
    });
  });

  describe("Modelo y Contratos de Identidad (CM-IDN-001 / RF-AUTH-01, RF-AUTH-02, HU-AUTH-01)", () => {
    it("debe normalizar correos eliminando espacios y convirtiendo a minúsculas (RF-AUTH-02)", () => {
      expect(normalizeEmail("  Estudiante.UNSCH@unsch.edu.pe  ")).toBe(
        "estudiante.unsch@unsch.edu.pe",
      );
      expect(normalizeEmail("USER@GMAIL.COM")).toBe("user@gmail.com");
      expect(normalizeEmail("")).toBe("");
      expect(normalizeEmail(undefined as any)).toBe("");
    });

    it("debe aceptar correos con sintaxis válida personal y rechazar sintaxis inválida (RF-AUTH-02/CA-01, CA-02)", () => {
      // Válidos
      expect(isValidEmail("estudiante@unsch.edu.pe")).toBe(true);
      expect(isValidEmail("alumno.ayacucho@gmail.com")).toBe(true);
      expect(isValidEmail("user.name+tag@outlook.com")).toBe(true);

      // Inválidos
      expect(isValidEmail("")).toBe(false);
      expect(isValidEmail("   ")).toBe(false);
      expect(isValidEmail("invalido")).toBe(false);
      expect(isValidEmail("sin-arroba.com")).toBe(false);
      expect(isValidEmail("arroba@sin-tld")).toBe(false);
      expect(isValidEmail("@solo-dominio.com")).toBe(false);
      expect(isValidEmail("espacios en@correo.com")).toBe(false);
    });

    it("debe validar dominios autorizados cuando se especifica la configuración institucional (RF-AUTH-02/CA-03)", () => {
      const options = { allowedDomains: ["unsch.edu.pe"] };

      expect(isValidEmail("estudiante@unsch.edu.pe", options)).toBe(true);
      expect(isValidEmail("docente@unsch.edu.pe", options)).toBe(true);

      // Dominio no autorizado cuando la restricción está activa
      expect(isValidEmail("externo@gmail.com", options)).toBe(false);
      expect(isValidEmail("atacante@evil.com", options)).toBe(false);
    });

    it("debe definir el rol inicial de registro exclusivamente como Estudiante (RF-AUTH-01/CA-03)", () => {
      expect(DEFAULT_REGISTRATION_ROLE).toBe(UserRole.STUDENT);
    });

    it("debe sanitizar objetos de usuario asegurando que nunca se expongan contraseñas ni hashes (RF-AUTH-01/CA-04)", () => {
      const rawUser = {
        id: "usr-synth-001",
        email: "estudiante@unsch.edu.pe",
        passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$syntheticHash",
        password: "plainSecret123",
        fullName: "María Quispe",
        roles: [UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
        createdAt: new Date("2026-03-01T10:00:00Z"),
      };

      const safeProfile = sanitizeUserDto(rawUser);

      expect(safeProfile.id).toBe("usr-synth-001");
      expect(safeProfile.email).toBe("estudiante@unsch.edu.pe");
      expect(safeProfile.fullName).toBe("María Quispe");
      expect(safeProfile.roles).toEqual([UserRole.STUDENT]);
      expect(safeProfile.status).toBe(AccountStatus.ACTIVE);

      // Cero secretos expuestos
      expect((safeProfile as any).passwordHash).toBeUndefined();
      expect((safeProfile as any).password).toBeUndefined();
      expect(JSON.stringify(safeProfile)).not.toContain("syntheticHash");
      expect(JSON.stringify(safeProfile)).not.toContain("plainSecret123");
    });
  });

  describe("Registro con Hash de Contraseña (CM-IDN-002 / RF-AUTH-01, RF-AUTH-02, RNF-SEC-02, HU-AUTH-01)", () => {
    it("debe validar la política de contraseñas institucional (RF-AUTH-01/CA-02, RNF-SEC-02)", () => {
      expect(IDENTITY_CONSTRAINTS.MIN_PASSWORD_LENGTH).toBe(8);
      expect(IDENTITY_CONSTRAINTS.MAX_PASSWORD_LENGTH).toBe(128);

      // Rechaza vacías o nulas
      expect(validatePasswordPolicy("").valid).toBe(false);
      expect(validatePasswordPolicy(null as any).valid).toBe(false);
      expect(validatePasswordPolicy(undefined as any).valid).toBe(false);

      // Rechaza menores a longitud mínima (8 caracteres)
      expect(validatePasswordPolicy("1234567").valid).toBe(false);
      expect(validatePasswordPolicy("short").error).toContain(
        "al menos 8 caracteres",
      );

      // Rechaza mayores a 128 caracteres
      const overlyLong = "a".repeat(129);
      expect(validatePasswordPolicy(overlyLong).valid).toBe(false);

      // Acepta contraseñas válidas
      expect(validatePasswordPolicy("CampusMente2026!").valid).toBe(true);
      expect(validatePasswordPolicy("contraseniaSegura123").valid).toBe(true);
    });

    it("debe hashear contraseñas usando scrypt con sal aleatoria de 16 bytes (RF-AUTH-01/CA-04, RNF-SEC-02/CA-01)", async () => {
      const password = "MiContraseniaSegura2026!";
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);

      // El hash debe cumplir con el formato estructurado $scrypt$
      expect(hash1).toMatch(
        /^\$scrypt\$N=16384,r=8,p=1\$[a-f0-9]{32}\$[a-f0-9]{128}$/,
      );
      expect(hash2).toMatch(
        /^\$scrypt\$N=16384,r=8,p=1\$[a-f0-9]{32}\$[a-f0-9]{128}$/,
      );

      // Dos hashes de la misma contraseña deben ser distintos debido a la sal aleatoria
      expect(hash1).not.toBe(hash2);

      // Jamás debe contener la contraseña plana
      expect(hash1).not.toContain(password);
      expect(hash2).not.toContain(password);
    });

    it("debe verificar correctamente contraseñas válidas y rechazar inválidas con timingSafeEqual (RNF-SEC-02/CA-01)", async () => {
      const password = "PasswordSecreta123!";
      const hash = await hashPassword(password);

      // Contraseña correcta
      const isValid = await verifyPassword(password, hash);
      expect(isValid).toBe(true);

      // Contraseña errónea
      const isInvalid = await verifyPassword("PasswordEquivocada!", hash);
      expect(isInvalid).toBe(false);

      // Hash corrupto o vacío
      expect(await verifyPassword(password, "")).toBe(false);
      expect(await verifyPassword("", hash)).toBe(false);
      expect(await verifyPassword(password, "$scrypt$corrupto")).toBe(false);
    });

    it("debe verificar contraseñas sintéticas rotuladas de seeders ($argon2id$) para soporte de entornos demo", async () => {
      const syntheticSeedHash =
        "$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHRmb3JkZW1v$CampusMente2026SyntheticPasswordHash";

      // Contraseña canónica sintética de demo
      expect(await verifyPassword("CampusMente2026!", syntheticSeedHash)).toBe(
        true,
      );
      expect(
        await verifyPassword("PasswordIncorrecta!", syntheticSeedHash),
      ).toBe(false);
    });

    it("debe identificar si un string es un hash de contraseña estructurado (RNF-SEC-02/CA-01)", async () => {
      const scryptHash = await hashPassword("MiPassword123!");
      expect(isHashedPassword(scryptHash)).toBe(true);
      expect(
        isHashedPassword(
          "$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHRmb3JkZW1v$hash",
        ),
      ).toBe(true);
      expect(isHashedPassword("$2b$12$eCO8h8e.Q6Hj2l.syntheticHash")).toBe(
        true,
      );

      // Descarta contraseñas en texto plano
      expect(isHashedPassword("MiPassword123!")).toBe(false);
      expect(isHashedPassword("")).toBe(false);
      expect(isHashedPassword("admin123")).toBe(false);
    });

    it("debe incluir USER_REGISTERED en el catálogo de eventos auditables (RNF-AUD-01)", () => {
      expect(AuditAction.USER_REGISTERED).toBe("USER_REGISTERED");
    });
  });

  describe("Sesiones y Autenticación (CM-IDN-003 / RF-AUTH-03, RNF-SEC-05)", () => {
    it("debe generar hash SHA-256 determinista para tokens de sesión (RNF-SEC-02/CA-01)", () => {
      const rawToken =
        "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
      const hash1 = hashSessionToken(rawToken);
      const hash2 = hashSessionToken(rawToken);

      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/);

      // Manejo de valores vacíos
      expect(hashSessionToken("")).toBe("");
      expect(hashSessionToken(null as any)).toBe("");
    });

    it("debe evaluar correctamente la expiración de sesiones (RNF-SEC-05/CA-02)", () => {
      // Fecha en el pasado -> expirada
      const pastDate = new Date(Date.now() - 60000);
      expect(isSessionExpired(pastDate)).toBe(true);

      // Fecha en el futuro -> activa
      const futureDate = new Date(Date.now() + 60000);
      expect(isSessionExpired(futureDate)).toBe(false);

      // Valores nulos o inválidos -> tratados como expirados por seguridad
      expect(isSessionExpired(null as any)).toBe(true);
      expect(isSessionExpired("fecha-invalida")).toBe(true);
    });

    it("debe definir las constantes y duración canónica de sesión (7 días)", () => {
      expect(SESSION_CONSTRAINTS.TOKEN_BYTES).toBe(32);
      expect(SESSION_CONSTRAINTS.DEFAULT_DURATION_MS).toBe(
        7 * 24 * 60 * 60 * 1000,
      );
      expect(SESSION_CONSTRAINTS.INACTIVITY_LIMIT_MS).toBe(24 * 60 * 60 * 1000);
    });
  });

  describe("Resolución de Rol Principal (CM-IDN-004)", () => {
    it("debe resolver el rol prioritario del usuario autenticado", () => {
      const userWithRole: AuthenticatedUser = {
        id: "u-1",
        email: "admin@unsch.edu.pe",
        roles: [UserRole.ADMIN],
        role: UserRole.ADMIN,
        status: AccountStatus.ACTIVE,
      };
      expect(getUserPrimaryRole(userWithRole)).toBe(UserRole.ADMIN);

      const userWithRolesOnly: AuthenticatedUser = {
        id: "u-2",
        email: "psico@unsch.edu.pe",
        roles: [UserRole.PSYCHOLOGIST, UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
      };
      expect(getUserPrimaryRole(userWithRolesOnly)).toBe(UserRole.PSYCHOLOGIST);

      const emptyUser: AuthenticatedUser = {
        id: "u-3",
        email: "nuevo@unsch.edu.pe",
        roles: [],
        status: AccountStatus.ACTIVE,
      };
      expect(getUserPrimaryRole(emptyUser)).toBe(UserRole.STUDENT);
    });
  });

  describe("Plantillas y Puerto de Correo Electrónico (CM-IDN-006 / RF-AUTH-04, HU-AUTH-03)", () => {
    it("debe generar la plantilla de restablecimiento de contraseña con enlace y vigencia limitada (RF-AUTH-04/CA-02)", () => {
      const payload = {
        to: "estudiante.test@unsch.edu.pe",
        recipientName: "María Huamán",
        resetToken: "super-secure-opaque-token-12345",
        resetUrl:
          "http://localhost:3000/auth/reset-password?token=super-secure-opaque-token-12345",
        expiresInMinutes: 15,
      };

      const rendered = renderPasswordResetEmailTemplate(payload);

      expect(rendered.subject).toContain("CampusMente UNSCH");
      expect(rendered.subject).toContain("Restablecimiento de contraseña");

      // Texto plano
      expect(rendered.text).toContain("Hola, María Huamán.");
      expect(rendered.text).toContain("15 minutos");
      expect(rendered.text).toContain(payload.resetUrl);
      expect(rendered.text).toContain("Si tú no solicitaste este cambio");

      // HTML
      expect(rendered.html).toContain("María Huamán");
      expect(rendered.html).toContain("15 minutos");
      expect(rendered.html).toContain(payload.resetUrl);
      expect(rendered.html).toContain("Restablecer mi contraseña");
    });

    it("garantiza aislamiento clínico estricto: cero datos de salud mental o diagnósticos en el correo (RNF-SEC-01)", () => {
      const payload = {
        to: "estudiante.test@unsch.edu.pe",
        recipientName: "Carlos Alanya",
        resetToken: "token-abc-987",
        resetUrl:
          "http://localhost:3000/auth/reset-password?token=token-abc-987",
        expiresInMinutes: 15,
      };

      const rendered = renderPasswordResetEmailTemplate(payload);
      const combined =
        `${rendered.subject} ${rendered.text} ${rendered.html}`.toLowerCase();

      const forbiddenClinicalKeywords = [
        /\bdepresi[oó]n\b/,
        /\bansiedad\b/,
        /\bphq(-9)?\b/,
        /\bgad(-7)?\b/,
        /\bdiagn[oó]stico\b/,
        /\bsalud mental\b/,
        /\bpsiquiatr[ií]a\b/,
        /\bterapia\b/,
        /\bsuicid/,
      ];

      for (const pattern of forbiddenClinicalKeywords) {
        expect(combined).not.toMatch(pattern);
      }
    });

    it("sanitiza el nombre del destinatario contra inyección HTML en la plantilla", () => {
      const payload = {
        to: "estudiante.xss@unsch.edu.pe",
        recipientName: "<script>alert('xss')</script> & Juan",
        resetToken: "token-xss-123",
        resetUrl:
          "http://localhost:3000/auth/reset-password?token=token-xss-123",
        expiresInMinutes: 15,
      };

      const rendered = renderPasswordResetEmailTemplate(payload);

      expect(rendered.html).not.toContain("<script>");
      expect(rendered.html).toContain("&lt;script&gt;");
      expect(rendered.html).toContain("&amp; Juan");
    });
  });

  describe("Recuperación y Confirmación de Contraseña (CM-IDN-007 / RF-AUTH-04, RNF-SEC-02)", () => {
    it("debe generar tokens opacos seguros de 32 bytes (64 hex) (RNF-SEC-02/CA-02)", () => {
      const token1 = generatePasswordResetToken();
      const token2 = generatePasswordResetToken();

      expect(token1).toHaveLength(64);
      expect(token2).toHaveLength(64);
      expect(token1).toMatch(/^[a-f0-9]{64}$/);
      expect(token1).not.toBe(token2);
    });

    it("debe generar un hash SHA-256 determinista para persistencia segura en base de datos (RNF-SEC-02/CA-01, DOC-22)", () => {
      const token = "super-secret-raw-token-1234567890abcdef";
      const hash1 = hashPasswordResetToken(token);
      const hash2 = hashPasswordResetToken(token);

      expect(hash1).toHaveLength(64);
      expect(hash1).toBe(hash2);
      expect(hashPasswordResetToken("")).toBe("");
      expect(hashPasswordResetToken(undefined as any)).toBe("");
    });

    it("debe evaluar correctamente la expiración del token (vigencia de 15 minutos) (RF-AUTH-04/CA-02)", () => {
      expect(PASSWORD_RESET_CONSTRAINTS.EXPIRATION_MINUTES).toBe(15);
      expect(PASSWORD_RESET_CONSTRAINTS.EXPIRATION_MS).toBe(15 * 60 * 1000);

      const futureDate = new Date(Date.now() + 10 * 60 * 1000); // En 10 minutos
      expect(isPasswordResetTokenExpired(futureDate)).toBe(false);

      const pastDate = new Date(Date.now() - 1000); // 1 segundo atrás
      expect(isPasswordResetTokenExpired(pastDate)).toBe(true);

      expect(isPasswordResetTokenExpired(null as any)).toBe(true);
      expect(isPasswordResetTokenExpired("fecha-invalida")).toBe(true);
    });
  });

  describe("Consentimiento Informado Versionado (CM-IDN-009 / RF-AUTH-06, RNF-PRI-02, HU-AUTH-04)", () => {
    it("debe definir los códigos canónicos de consentimiento para privacidad, LLM y QR", () => {
      expect(ConsentCode.GENERAL_PRIVACY).toBe("GENERAL_PRIVACY");
      expect(ConsentCode.LLM_LIMITS).toBe("LLM_LIMITS");
      expect(ConsentCode.QR_SHARING).toBe("QR_SHARING");

      expect(isConsentCodeValid("GENERAL_PRIVACY")).toBe(true);
      expect(isConsentCodeValid("LLM_LIMITS")).toBe(true);
      expect(isConsentCodeValid("QR_SHARING")).toBe(true);
      expect(isConsentCodeValid("INVALID_CODE")).toBe(false);
      expect(isConsentCodeValid(null)).toBe(false);
    });

    it("debe definir los estados de versión y estados de usuario correspondientes", () => {
      expect(ConsentVersionStatus.DRAFT).toBe("DRAFT");
      expect(ConsentVersionStatus.PUBLISHED).toBe("PUBLISHED");
      expect(ConsentVersionStatus.ARCHIVED).toBe("ARCHIVED");

      expect(ConsentStatus.ACCEPTED).toBe("ACCEPTED");
      expect(ConsentStatus.REVOKED).toBe("REVOKED");
    });

    it("debe incluir las acciones de auditoría y códigos de error específicos", () => {
      expect(AuditAction.CONSENT_ACCEPTED).toBe("CONSENT_ACCEPTED");
      expect(AuditAction.CONSENT_REVOKED).toBe("CONSENT_REVOKED");
      expect(ApiErrorCode.CONSENT_REQUIRED).toBe("CONSENT_REQUIRED");
      expect(getHttpCodeForError(ApiErrorCode.CONSENT_REQUIRED)).toBe(422);
    });

    it("debe contener el catálogo canónico inicial de versiones de consentimiento con versión 1.0 (RNF-PRI-02/CA-01, 03)", () => {
      expect(CANONICAL_CONSENT_VERSIONS).toHaveLength(3);

      const general = findCanonicalConsentVersion(ConsentCode.GENERAL_PRIVACY);
      expect(general).toBeDefined();
      expect(general?.version).toBe("1.0");
      expect(general?.requiredFor).toContain("ASSESSMENT");
      expect(general?.requiredFor).toContain("QR");
      expect(general?.contentMarkdown).toContain(
        "Consentimiento Informado General",
      );

      const llm = findCanonicalConsentVersion(ConsentCode.LLM_LIMITS);
      expect(llm).toBeDefined();
      expect(llm?.version).toBe("1.0");
      expect(llm?.requiredFor).toContain("ORIENTATION_LLM");
      expect(llm?.contentMarkdown).toContain("113");

      const qr = findCanonicalConsentVersion(ConsentCode.QR_SHARING);
      expect(qr).toBeDefined();
      expect(qr?.version).toBe("1.0");
      expect(qr?.requiredFor).toContain("QR_PASS");

      expect(findCanonicalConsentVersion("INEXISTENTE")).toBeUndefined();
    });

    it("debe calcular el resumen de consentimientos del usuario reconociendo aceptaciones y exigiendo re-aceptación ante cambios materiales de versión (RF-AUTH-06/CA-03, RNF-PRI-02/CA-02)", () => {
      // Caso 1: Usuario sin aceptaciones
      const emptySummary = computeUserConsentSummary(
        [],
        CANONICAL_CONSENT_VERSIONS,
      );
      expect(emptySummary.generalAccepted).toBe(false);
      expect(emptySummary.llmAccepted).toBe(false);
      expect(emptySummary.qrSharingAccepted).toBe(false);

      // Caso 2: Usuario aceptó v1.0 vigente de GENERAL_PRIVACY y LLM_LIMITS
      const acceptedConsents = [
        {
          code: "GENERAL_PRIVACY",
          version: "1.0",
          status: "ACCEPTED",
          acceptedAt: new Date(),
        },
        {
          code: "LLM_LIMITS",
          version: "1.0",
          status: "ACCEPTED",
          acceptedAt: new Date(),
        },
      ];
      const summary2 = computeUserConsentSummary(
        acceptedConsents,
        CANONICAL_CONSENT_VERSIONS,
      );
      expect(summary2.generalAccepted).toBe(true);
      expect(summary2.llmAccepted).toBe(true);
      expect(summary2.qrSharingAccepted).toBe(false);

      // Caso 3: Cambio material de versión (la versión vigente cambia a 2.0 en el catálogo)
      const catalogWithV2 = CANONICAL_CONSENT_VERSIONS.map((v) =>
        v.code === ConsentCode.GENERAL_PRIVACY ? { ...v, version: "2.0" } : v,
      );
      // El usuario solo aceptó 1.0, por lo que ante v2.0 se exige re-aceptación (generalAccepted = false)
      const summaryV2 = computeUserConsentSummary(
        acceptedConsents,
        catalogWithV2,
      );
      expect(summaryV2.generalAccepted).toBe(false); // Requiere nueva aceptación!
      expect(summaryV2.llmAccepted).toBe(true); // LLM sigue en 1.0, sigue aceptado
    });
  });

  describe("CM-QAL-008 — Modo Mantenimiento y Resiliencia (RNF-DISP-07, S8)", () => {
    it("debe garantizar que el aviso clínico de mantenimiento no se confunde con alta o cierre de caso", () => {
      expect(CANONICAL_MAINTENANCE_CLINICAL_NOTICE).toContain(
        "NO ha sido cerrado, cancelado ni dado de alta",
      );
      expect(CANONICAL_MAINTENANCE_CLINICAL_NOTICE).toContain(
        "mantenimiento técnico de infraestructura",
      );
    });

    it("debe generar payload de mantenimiento preservando incondicionalmente los canales oficiales de emergencia", () => {
      const payload = createMaintenanceStatusPayload();
      expect(payload.maintenance).toBe(true);
      expect(payload.clinicalNotice).toBe(
        CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
      );
      expect(payload.emergencyContacts.length).toBeGreaterThanOrEqual(4);
      expect(
        payload.emergencyContacts.some((c) => c.phone.includes("113")),
      ).toBe(true);
    });
  });
});
