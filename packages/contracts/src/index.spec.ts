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
});
