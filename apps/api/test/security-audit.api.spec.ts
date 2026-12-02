import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import { Reflector } from "@nestjs/core";
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  UnsupportedMediaTypeException,
  HttpStatus,
} from "@nestjs/common";
import {
  UserRole,
  AccountStatus,
  ApiErrorCode,
  NO_STORE_CACHE_HEADERS,
  SECURITY_LIMITS,
  buildSessionCookieOptions,
  buildCsrfCookieOptions,
  buildSecurityHeaders,
  buildSensitiveCacheHeaders,
  generateQrToken,
  hashQrToken,
  encryptAes256Gcm,
  decryptAes256Gcm,
  assertTokenContainsNoPiiOrHealthData,
  createApiErrorPayload,
  redactSensitiveData,
  escapeHtml,
  type AuthenticatedUser,
} from "@campusmente/contracts";

// Importación directa de los componentes de seguridad de apps/api
import { RolesGuard } from "../src/common/security/guards/roles.guard.js";
import { OwnershipGuard } from "../src/common/security/guards/ownership.guard.js";
import { ClinicalPrivacyGuard } from "../src/common/security/guards/clinical-privacy.guard.js";
import { BlockFileUploadsGuard } from "../src/common/validation/file-upload.guard.js";
import { GlobalExceptionFilter } from "../src/common/filters/global-exception.filter.js";
import { IS_PUBLIC_KEY } from "../src/common/security/decorators/public.decorator.js";
import { ROLES_KEY } from "../src/common/security/decorators/roles.decorator.js";
import { CHECK_OWNERSHIP_KEY } from "../src/common/security/decorators/check-ownership.decorator.js";
import { CLINICAL_RESOURCE_KEY } from "../src/common/security/decorators/clinical-resource.decorator.js";

/**
 * Helper para construir ExecutionContext de NestJS en pruebas unitarias y de control
 */
function createMockExecutionContext(options: {
  user?: Partial<AuthenticatedUser> | null;
  params?: Record<string, any>;
  body?: Record<string, any>;
  query?: Record<string, any>;
  headers?: Record<string, any>;
  isPublic?: boolean;
  requiredRoles?: UserRole[];
  ownershipOptions?: {
    paramKey?: string;
    bodyKey?: string;
    hideExistence?: boolean;
  };
  isClinical?: boolean;
}): { context: ExecutionContext; reflector: Reflector } {
  const req: any = {
    user:
      options.user === null ? undefined : (options.user as AuthenticatedUser),
    params: options.params || {},
    body: options.body || {},
    query: options.query || {},
    headers: options.headers || {},
  };

  const res: any = {
    headers: {},
    setHeader: (k: string, v: string) => {
      res.headers[k.toLowerCase()] = v;
    },
    status: () => res,
    json: () => res,
  };

  const reflector = new Reflector();
  reflector.getAllAndOverride = ((key: any) => {
    if (key === IS_PUBLIC_KEY) return options.isPublic ?? false;
    if (key === ROLES_KEY) return options.requiredRoles;
    if (key === CHECK_OWNERSHIP_KEY) return options.ownershipOptions;
    if (key === CLINICAL_RESOURCE_KEY) return options.isClinical ?? false;
    return undefined;
  }) as any;

  const context: any = {
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  };

  return { context, reflector };
}

describe("Auditoría de Seguridad Integrada y Privacidad (CM-QAL-005 / Spec S5)", () => {
  // ----------------------------------------------------------------------------------------
  // Control 1: RNF-SEC-01 & RNF-SEC-12 — Transporte Seguro, Cookies y Cabeceras Web
  // ----------------------------------------------------------------------------------------
  describe("Control 1: RNF-SEC-01 & RNF-SEC-12 (Transporte HTTPS, Cookies y Cabeceras)", () => {
    it("RNF-SEC-01/CA-02: Las cookies de sesión institucional deben exigir HttpOnly, SameSite=Strict y Secure en producción", () => {
      const prodOptions = buildSessionCookieOptions(true);
      expect(prodOptions.httpOnly).toBe(true);
      expect(prodOptions.secure).toBe(true);
      expect(prodOptions.sameSite).toBe("strict");
      expect(prodOptions.path).toBe("/");
      expect(prodOptions.maxAge).toBeGreaterThan(0);

      const devOptions = buildSessionCookieOptions(false);
      expect(devOptions.httpOnly).toBe(true);
      expect(devOptions.secure).toBe(false); // local dev sin HTTPS
      expect(devOptions.sameSite).toBe("strict");
    });

    it("RNF-SEC-01/CA-02: Las cookies CSRF para doble token deben usar SameSite strict", () => {
      const csrfOptions = buildCsrfCookieOptions(true);
      expect(csrfOptions.httpOnly).toBe(false); // Accesible para cliente para cabecera X-CSRF-Token
      expect(csrfOptions.secure).toBe(true);
      expect(csrfOptions.sameSite).toBe("strict");
    });

    it("RNF-SEC-12/CA-01 & CA-02: Encabezados web deben impedir iframes no autorizados (anti-clickjacking) y forzar nosniff", () => {
      const headers = buildSecurityHeaders({ isProduction: true });
      expect(headers["X-Frame-Options"]).toBe("DENY"); // RNF-SEC-12/CA-02: Prohíbe embebido en iframes
      expect(headers["X-Content-Type-Options"]).toBe("nosniff");
      expect(headers["Strict-Transport-Security"]).toContain(
        "max-age=31536000",
      );
      expect(headers["Content-Security-Policy"]).toBeDefined();
      expect(headers["Content-Security-Policy"]).toContain(
        "default-src 'self'",
      );
    });

    it("RNF-SEC-07: Las cabeceras de caché sensible deben bloquear almacenamiento persistente de datos de salud", () => {
      const cacheHeaders = buildSensitiveCacheHeaders();
      expect(cacheHeaders["Cache-Control"]).toBe(
        "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      );
      expect(cacheHeaders["Cache-Control"]).toContain("no-store");
      expect(cacheHeaders["Cache-Control"]).toContain("no-cache");
      expect(cacheHeaders["Pragma"]).toBe("no-cache");
      expect(cacheHeaders["Expires"]).toBe("0");
      expect(cacheHeaders["Surrogate-Control"]).toBe("no-store");
    });
  });

  // ----------------------------------------------------------------------------------------
  // Control 2: RNF-SEC-03 & HU-QA-04 — Control de Acceso Basado en Roles (RBAC) y Estados
  // ----------------------------------------------------------------------------------------
  describe("Control 2: RNF-SEC-03 & HU-QA-04 (RBAC y Aislamiento de Roles)", () => {
    it("RNF-SEC-03/CA-01: Petición anónima en ruta protegida debe ser denegada con 401 Unauthorized", () => {
      const { context, reflector } = createMockExecutionContext({
        user: null,
        isPublic: false,
        requiredRoles: [UserRole.STUDENT],
      });
      const guard = new RolesGuard(reflector);

      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    });

    it("RNF-SEC-03/CA-01: Un estudiante no puede acceder a rutas de psicólogo ni administrador (403 Forbidden)", () => {
      const studentUser: AuthenticatedUser = {
        id: "student-1",
        email: "estudiante@unsch.edu.pe",
        roles: [UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
      };

      // Intento de acceso a ruta de psicólogo
      const { context: ctxPsy, reflector: refPsy } = createMockExecutionContext(
        {
          user: studentUser,
          isPublic: false,
          requiredRoles: [UserRole.PSYCHOLOGIST],
        },
      );
      const guardPsy = new RolesGuard(refPsy);
      expect(() => guardPsy.canActivate(ctxPsy)).toThrow(ForbiddenException);

      // Intento de acceso a ruta de administrador
      const { context: ctxAdmin, reflector: refAdmin } =
        createMockExecutionContext({
          user: studentUser,
          isPublic: false,
          requiredRoles: [UserRole.ADMIN],
        });
      const guardAdmin = new RolesGuard(refAdmin);
      expect(() => guardAdmin.canActivate(ctxAdmin)).toThrow(
        ForbiddenException,
      );
    });

    it("RNF-SEC-03: Cuentas inactivas, suspendidas o no verificadas deben ser bloqueadas", () => {
      const suspendedUser: AuthenticatedUser = {
        id: "student-bad",
        email: "bad@unsch.edu.pe",
        roles: [UserRole.STUDENT],
        status: AccountStatus.SUSPENDED,
      };

      const { context, reflector } = createMockExecutionContext({
        user: suspendedUser,
        isPublic: false,
        requiredRoles: [UserRole.STUDENT],
      });
      const guard = new RolesGuard(reflector);

      expect(() => guard.canActivate(context)).toThrowError(
        /Cuenta suspendida/,
      );
    });

    it("RNF-SEC-03/CA-02 & HU-QA-04/CA-02: Administrador no clínico no puede consultar respuestas individuales de cuestionarios", () => {
      const adminUser: AuthenticatedUser = {
        id: "admin-1",
        email: "admin@unsch.edu.pe",
        roles: [UserRole.ADMIN],
        status: AccountStatus.ACTIVE,
      };

      const { context, reflector } = createMockExecutionContext({
        user: adminUser,
        isClinical: true,
        params: { studentId: "student-123" },
      });
      const clinicalGuard = new ClinicalPrivacyGuard(reflector);

      expect(() => clinicalGuard.canActivate(context)).toThrow(
        ForbiddenException,
      );
      expect(() => clinicalGuard.canActivate(context)).toThrowError(
        /Privacidad clínica protegida/,
      );
    });

    it("RNF-SEC-03/CA-03: Psicólogo autenticado y activo sí puede consultar recursos clínicos de pacientes", () => {
      const psychologistUser: AuthenticatedUser = {
        id: "psy-1",
        email: "psicologo@unsch.edu.pe",
        roles: [UserRole.PSYCHOLOGIST],
        status: AccountStatus.ACTIVE,
      };

      const { context, reflector } = createMockExecutionContext({
        user: psychologistUser,
        isClinical: true,
        params: { studentId: "student-123" },
      });
      const clinicalGuard = new ClinicalPrivacyGuard(reflector);

      expect(clinicalGuard.canActivate(context)).toBe(true);
    });
  });

  // ----------------------------------------------------------------------------------------
  // Control 3: RNF-SEC-04 & HU-QA-04 — Anti-IDOR y Verificación Estricta de Propiedad
  // ----------------------------------------------------------------------------------------
  describe("Control 3: RNF-SEC-04 & HU-QA-04 (Anti-IDOR y Propiedad de Recursos)", () => {
    it("RNF-SEC-04/CA-01 & HU-QA-04/CA-01: Estudiante A no puede acceder al recurso de Estudiante B (IDOR)", () => {
      const studentA: AuthenticatedUser = {
        id: "student-A-id",
        email: "studentA@unsch.edu.pe",
        roles: [UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
      };

      // Manipulación de URL: estudiante A intenta acceder a recurso de estudiante B
      const { context, reflector } = createMockExecutionContext({
        user: studentA,
        params: { studentId: "student-B-id" },
        ownershipOptions: { paramKey: "studentId", hideExistence: true },
      });
      const guard = new OwnershipGuard(reflector);

      // Por defecto hideExistence = true retorna 404 NotFound para no revelar que el recurso ajeno existe
      expect(() => guard.canActivate(context)).toThrow(NotFoundException);
    });

    it("RNF-SEC-04/CA-02: Estudiante A sí puede acceder a sus propios recursos", () => {
      const studentA: AuthenticatedUser = {
        id: "student-A-id",
        email: "studentA@unsch.edu.pe",
        roles: [UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
      };

      const { context, reflector } = createMockExecutionContext({
        user: studentA,
        params: { studentId: "student-A-id" },
        ownershipOptions: { paramKey: "studentId" },
      });
      const guard = new OwnershipGuard(reflector);

      expect(guard.canActivate(context)).toBe(true);
    });

    it("RNF-SEC-04/CA-03: IDOR con hideExistence=false arroja 403 Forbidden explícito", () => {
      const studentA: AuthenticatedUser = {
        id: "student-A-id",
        email: "studentA@unsch.edu.pe",
        roles: [UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
      };

      const { context, reflector } = createMockExecutionContext({
        user: studentA,
        params: { studentId: "student-B-id" },
        ownershipOptions: { paramKey: "studentId", hideExistence: false },
      });
      const guard = new OwnershipGuard(reflector);

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => guard.canActivate(context)).toThrowError(
        /Violación de propiedad sobre recurso privado \(IDOR\)/,
      );
    });
  });

  // ----------------------------------------------------------------------------------------
  // Control 4: RNF-SEC-07 — Validación de Cargas, Límite de Payload y Anti-XSS
  // ----------------------------------------------------------------------------------------
  describe("Control 4: RNF-SEC-07 (Bloqueo de Archivos, DoS y Validación de Rango)", () => {
    it("RNF-SEC-07/CA-04: Carga de archivos multipart/form-data debe ser bloqueada terminantemente (415)", () => {
      const guard = new BlockFileUploadsGuard();
      const { context } = createMockExecutionContext({
        headers: {
          "content-type":
            "multipart/form-data; boundary=----WebKitFormBoundary",
        },
      });

      expect(() => guard.canActivate(context)).toThrow(
        UnsupportedMediaTypeException,
      );
      try {
        guard.canActivate(context);
      } catch (err: any) {
        expect(err.getResponse().code).toBe(ApiErrorCode.FILE_UPLOAD_BLOCKED);
      }
    });

    it("RNF-SEC-07/CA-04: Cargas binarias application/octet-stream también deben ser bloqueadas", () => {
      const guard = new BlockFileUploadsGuard();
      const { context } = createMockExecutionContext({
        headers: { "content-type": "application/octet-stream" },
      });

      expect(() => guard.canActivate(context)).toThrow(
        UnsupportedMediaTypeException,
      );
    });

    it("RNF-SEC-07: Peticiones legítimas application/json deben ser autorizadas", () => {
      const guard = new BlockFileUploadsGuard();
      const { context } = createMockExecutionContext({
        headers: { "content-type": "application/json" },
      });

      expect(guard.canActivate(context)).toBe(true);
    });

    it("RNF-PERF-09: Límite estricto de cuerpo JSON fijado en 100 KB para mitigar ataques DoS", () => {
      expect(SECURITY_LIMITS.MAX_JSON_BODY_BYTES).toBe(102400); // 100 KB exactos
    });

    it("RNF-SEC-07/CA-02: escapeHtml neutraliza vectores de inyección XSS en entradas de texto de usuarios", () => {
      const maliciousInput =
        "<script>alert('XSS_ATTACK');</script><img src=x onerror=alert(1)>";
      const escaped = escapeHtml(maliciousInput);
      expect(escaped).not.toContain("<script>");
      expect(escaped).not.toContain("</script>");
      expect(escaped).toContain("&lt;script&gt;");
      expect(escaped).toContain("&lt;&#x2F;script&gt;");
    });
  });

  // ----------------------------------------------------------------------------------------
  // Control 5: RNF-SEC-08 — Criptografía de Pases QR, Entropía y Anti-Fugas
  // ----------------------------------------------------------------------------------------
  describe("Control 5: RNF-SEC-08 (Criptografía QR y Protección de Datos Clínicos)", () => {
    it("RNF-SEC-08/CA-01: El token del QR debe ser opaco y no contener PII ni texto clínico en claro", () => {
      const { token, tokenHash } = generateQrToken();

      expect(token).toBeDefined();
      expect(token.length).toBe(43); // 32 bytes de entropía en base64url = 43 caracteres
      expect(tokenHash).toBeDefined();
      expect(tokenHash.length).toBe(64); // SHA-256 en formato hexadecimal = 64 caracteres

      // Verificación de que no contiene datos en texto plano
      expect(() => assertTokenContainsNoPiiOrHealthData(token)).not.toThrow();

      // Prueba negativa: Si contuviera PII simulada, assertTokenContainsNoPiiOrHealthData falla
      const badTokenWithEmail = token + "_student@unsch.edu.pe";
      expect(() =>
        assertTokenContainsNoPiiOrHealthData(badTokenWithEmail),
      ).toThrow();
    });

    it("RNF-SEC-08/CA-02: Cifrado simétrico AES-256-GCM debe autenticar tag y rechazar manipulaciones (tampering)", () => {
      const { token } = generateQrToken();
      const key = crypto.randomBytes(32);
      const keyId = "key-test-2026";

      const encrypted = encryptAes256Gcm(token, key, keyId);
      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.nonce).toBeDefined();
      expect(encrypted.tag).toBeDefined();
      expect(encrypted.keyId).toBe(keyId);

      // Descifrado correcto
      const decrypted = decryptAes256Gcm(encrypted, key);
      expect(decrypted).toBe(token);

      // Prueba de manipulación de ciphertext (Tampering Attack)
      const tamperedCiphertext =
        encrypted.ciphertext.substring(0, encrypted.ciphertext.length - 2) +
        (encrypted.ciphertext.endsWith("aa") ? "bb" : "aa");
      const tamperedPayload = { ...encrypted, ciphertext: tamperedCiphertext };

      expect(() => decryptAes256Gcm(tamperedPayload, key)).toThrow();

      // Prueba de manipulación de tag de autenticación GCM
      const tamperedTag =
        encrypted.tag.substring(0, encrypted.tag.length - 2) +
        (encrypted.tag.endsWith("00") ? "11" : "00");
      const tamperedTagPayload = { ...encrypted, tag: tamperedTag };

      expect(() => decryptAes256Gcm(tamperedTagPayload, key)).toThrow();
    });

    it("RNF-SEC-08/CA-03: Verificación de hash con crypto.timingSafeEqual previene ataques de temporización", () => {
      const { token, tokenHash } = generateQrToken();
      const computedHash = hashQrToken(token);

      const isMatch = crypto.timingSafeEqual(
        Buffer.from(computedHash, "hex"),
        Buffer.from(tokenHash, "hex"),
      );
      expect(isMatch).toBe(true);

      const fakeHash = crypto.randomBytes(32).toString("hex");
      const isMismatch = crypto.timingSafeEqual(
        Buffer.from(fakeHash, "hex"),
        Buffer.from(tokenHash, "hex"),
      );
      expect(isMismatch).toBe(false);
    });
  });

  // ----------------------------------------------------------------------------------------
  // Control 6: RNF-SEC-09 — Ausencia de Secretos y .env en Git
  // ----------------------------------------------------------------------------------------
  describe("Control 6: RNF-SEC-09 (Aislamiento de Secretos y Control de Versiones)", () => {
    it("RNF-SEC-09/CA-01 & CA-02: Ningún archivo .env real debe estar rastreado en Git", () => {
      const gitTrackedFiles = execSync("git ls-files", { encoding: "utf-8" })
        .split("\n")
        .map((f) => f.trim())
        .filter(Boolean);

      const illegalEnv = gitTrackedFiles.filter(
        (f) =>
          (f === ".env" || f.endsWith("/.env") || f.includes(".env.local")) &&
          !f.endsWith(".env.example"),
      );

      expect(illegalEnv).toEqual([]);
    });

    it("RNF-SEC-09/CA-03: .gitignore debe contener exclusiones explícitas para archivos .env", () => {
      const gitignore = execSync("git check-ignore .env apps/api/.env", {
        encoding: "utf-8",
      })
        .split("\n")
        .map((f) => f.trim())
        .filter(Boolean);

      expect(gitignore).toContain(".env");
      expect(gitignore).toContain("apps/api/.env");
    });
  });

  // ----------------------------------------------------------------------------------------
  // Control 7: RNF-SEC-10 — Supresión de Stack Traces y Sanitización de Errores
  // ----------------------------------------------------------------------------------------
  describe("Control 7: RNF-SEC-10 (Sanitización de Errores y Cero Fugas de SQL/Prompts)", () => {
    it("RNF-SEC-10/CA-01: Errores internos y excepciones de BD no deben exponer SQL ni stack trace al cliente", () => {
      const filter = new GlobalExceptionFilter();
      let sentStatus = 0;
      let sentJson: any = null;

      const mockHost: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            method: "GET",
            url: "/assessments",
            headers: {},
          }),
          getResponse: () => ({
            setHeader: () => {},
            status: (s: number) => {
              sentStatus = s;
              return {
                json: (j: any) => {
                  sentJson = j;
                },
              };
            },
          }),
        }),
      };

      // Simular error de base de datos con SQL confidencial
      const fakeDbError = new Error(
        'SELECT password_hash, medical_history FROM users WHERE id = "secret"; connection failed',
      );
      fakeDbError.name = "PrismaClientKnownRequestError";
      (fakeDbError as any).code = "P2002";

      filter.catch(fakeDbError, mockHost);

      expect(sentStatus).toBe(HttpStatus.CONFLICT);
      expect(sentJson).toBeDefined();
      expect(sentJson.error).toBeDefined();
      expect(sentJson.error.message).not.toContain("SELECT");
      expect(sentJson.error.message).not.toContain("password_hash");
      expect(sentJson.error.message).not.toContain("medical_history");
      expect(sentJson.stack).toBeUndefined();
      expect(sentJson.error.stack).toBeUndefined();
    });

    it("RNF-SEC-10/CA-02: Errores de LLM/Gemini no deben filtrar system prompt ni claves API", () => {
      const filter = new GlobalExceptionFilter();
      let sentStatus = 0;
      let sentJson: any = null;

      const mockHost: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            method: "POST",
            url: "/simulator/chat",
            headers: {},
          }),
          getResponse: () => ({
            setHeader: () => {},
            status: (s: number) => {
              sentStatus = s;
              return {
                json: (j: any) => {
                  sentJson = j;
                },
              };
            },
          }),
        }),
      };

      // Simular fallo de API de Gemini con leak de API key y prompt
      const fakeLlmError = new Error(
        "GoogleAI API Error: key=AIzaSyD-secret_api_key_123 prompt='Eres un psicologo clinico...' quota exceeded",
      );

      filter.catch(fakeLlmError, mockHost);

      expect(sentStatus).toBe(HttpStatus.SERVICE_UNAVAILABLE);
      expect(sentJson.error.code).toBe(ApiErrorCode.SERVICE_UNAVAILABLE);
      expect(sentJson.error.message).not.toContain("AIzaSyD");
      expect(sentJson.error.message).not.toContain("secret_api_key");
      expect(sentJson.error.message).not.toContain("Eres un psicologo");
      expect(sentJson.stack).toBeUndefined();
    });

    it("RNF-SEC-10/CA-03: redactSensitiveData redacta tokens JWT, contraseñas y correos en logs del servidor", () => {
      const rawLog =
        "User login failed with password=SuperSecretPassword123! and token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.doNotLeakThisToken";
      const sanitized = redactSensitiveData(rawLog);

      expect(sanitized).not.toContain("SuperSecretPassword123!");
      expect(sanitized).toContain("[REDACTED]");
    });
  });
});
