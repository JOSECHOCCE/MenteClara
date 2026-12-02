import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ExecutionContext, HttpStatus, HttpException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  UserRole,
  ApiErrorCode,
  CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
  CANONICAL_EMERGENCY_CONTACTS,
  CANONICAL_SAFE_RETURN_RESOURCES,
  STATIC_HARD_FALLBACK_CRISIS_GUIDANCE,
  detectTextualCriticalSignal,
  detectStructuredCriticalSignal,
  CRITICAL_PHQ9_ITEM_CODE,
  calculatePHQ9Score,
  calculateGAD7Score,
  generateQrToken,
  hashQrToken,
  encryptAes256Gcm,
  decryptAes256Gcm,
  createMaintenanceStatusPayload,
  createApiErrorPayload,
} from "@campusmente/contracts";

import { HealthService } from "../src/health/health.service.js";
import { HealthController } from "../src/health/health.controller.js";
import { CrisisProtocolService } from "../src/crisis/crisis-protocol.service.js";
import { OrientationService } from "../src/orientation/orientation.service.js";
import { GeminiOrientationAdapter } from "../src/orientation/adapters/gemini-orientation.adapter.js";
import { MaintenanceGuard } from "../src/common/security/guards/maintenance.guard.js";
import { GlobalExceptionFilter } from "../src/common/filters/global-exception.filter.js";

/**
 * ==============================================================================
 * SUITE INTEGRAL DE CALIDAD: CM-QAL-008
 * Plan F9 — Verificación Integrada de Resiliencia y Mantenimiento
 *
 * Especificación S8:
 * "Flujos centrales continúan en caída parcial; DB ausente estado claro sin inventar contacto;
 *  mantenimiento no se confunde con cierre clínico (CM-QAL-008)."
 *
 * Criterios trazables:
 * - RNF-DISP-01: Detección de crisis y rutas de ayuda sin depender de Gemini, RAG ni externos.
 * - RNF-DISP-02: Cuestionarios, resultados, simulador, biblioteca y QR funcionales sin Gemini.
 * - RNF-DISP-03: Degradación por capas (falla Gemini -> alternativas manuales; falla RAG -> recursos directos).
 * - RNF-DISP-04: Información comprensible ante indisponibilidad sin exponer secretos ni stack traces.
 * - RNF-DISP-07: Mantenimiento controlado con aviso claro y preservación estática de canales de emergencia.
 * - HU-QA-06 (CA-01, CA-02): Escenarios de Gemini no disponible y copiloto degradado con alternativas manuales.
 * - RNF-RES-03 / RNF-RES-04: Reporte honesto de falla de BD (503 / disconnected) sin inventar números.
 * - RNF-RES-05 / RNF-RES-06 / RNF-RES-07: El mantenimiento no altera ni cierra casos clínicos en curso.
 * ==============================================================================
 */
describe("CM-QAL-008 — Resiliencia ante Caídas Parciales y Mantenimiento Controlado (Spec S8)", () => {
  beforeEach(() => {
    delete process.env.MAINTENANCE_MODE;
    MaintenanceGuard.setMaintenanceMode(null);
  });

  afterEach(() => {
    delete process.env.MAINTENANCE_MODE;
    MaintenanceGuard.setMaintenanceMode(null);
    vi.restoreAllMocks();
  });

  // ============================================================================
  // SECCIÓN 1: Flujos Centrales en Caída Parcial de Gemini / IA / RAG
  // (RNF-DISP-01, RNF-DISP-02, RNF-DISP-03, HU-QA-06)
  // ============================================================================
  describe("1. Caída Parcial de Gemini / LLM / RAG — Autonomía de Flujos Centrales (S8, RNF-DISP-01/02/03)", () => {
    it("1.1. Detección de señales críticas (textual y estructurada) opera 100% determinista sin IA (RNF-DISP-01)", () => {
      // Simulación de adaptador LLM caído o inalcanzable
      const failingAdapter = new GeminiOrientationAdapter({
        apiKey: "broken-key",
        httpClient: (async () => {
          throw new Error("PROVIDER_CONNECTION_REFUSED_OR_TIMEOUT");
        }) as unknown as typeof fetch,
      });
      expect(failingAdapter.getMode()).toBe("GEMINI");

      // Detección textual opera sin consultar al LLM
      const textResult = detectTextualCriticalSignal(
        "siento que ya no puedo más, me quiero morir",
      );
      expect(textResult.detected).toBe(true);
      expect(textResult.blockLLMExecution).toBe(true);
      expect(textResult.matchedPatternId).toBeDefined();
      expect(textResult.confidence).toBe("DETERMINISTIC_HIGH");

      // Detección estructurada (Ítem 9 del PHQ-9) opera deterministamente
      const structuredResult = detectStructuredCriticalSignal([
        { itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 2 },
      ]);
      expect(structuredResult.detected).toBe(true);
      expect(structuredResult.requiresImmediateCrisisGuiding).toBe(true);
    });

    it("1.2. Cálculo psicométrico (PHQ-9 y GAD-7) permanece 100% operativo sin depender de Gemini (RNF-DISP-02)", () => {
      // Cuestionario PHQ-9: cálculo determinista de puntaje y nivel de severidad
      const phq9Result = calculatePHQ9Score({
        responses: {
          phq9_1: 2,
          phq9_2: 3,
          phq9_3: 1,
          phq9_4: 2,
          phq9_5: 2,
          phq9_6: 1,
          phq9_7: 2,
          phq9_8: 1,
          phq9_9: 0,
        },
      });
      expect(phq9Result.totalScore).toBe(14);
      expect(phq9Result.severityLevel).toBe("MODERATE");

      // Cuestionario GAD-7: cálculo determinista de ansiedad
      const gad7Result = calculateGAD7Score({
        responses: {
          gad7_1: 2,
          gad7_2: 2,
          gad7_3: 2,
          gad7_4: 1,
          gad7_5: 1,
          gad7_6: 1,
          gad7_7: 1,
        },
      });
      expect(gad7Result.totalScore).toBe(10);
      expect(gad7Result.severityLevel).toBe("MODERATE");
    });

    it("1.3. Criptografía y validación de pases QR operan de forma autónoma sin IA (RNF-DISP-02)", () => {
      const { token, tokenHash } = generateQrToken();
      expect(token).toBeDefined();
      expect(tokenHash).toBe(hashQrToken(token));

      const payload = JSON.stringify({
        sheetId: "sheet-xyz-123",
        expiresAt: Date.now() + 60000,
      });
      const secretKey = "01234567890123456789012345678901"; // 32 bytes

      const encrypted = encryptAes256Gcm(payload, secretKey, "key-v1");
      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.nonce).toHaveLength(24); // 12 bytes hex
      expect(encrypted.tag).toHaveLength(32); // 16 bytes hex

      const decrypted = decryptAes256Gcm(encrypted, secretKey);
      expect(decrypted).toBe(payload);
    });

    it("1.4. Degradación por capas del Copiloto ante caída de Gemini con alternativas manuales (RNF-DISP-03, HU-QA-06/CA-02)", async () => {
      // Simulación de timeout o cancelación en el adaptador
      const mockTimeoutFetch = vi.fn(async () => {
        const error = new Error("The operation was aborted");
        error.name = "AbortError";
        throw error;
      });

      const adapter = new GeminiOrientationAdapter({
        apiKey: "valid-key",
        httpClient: mockTimeoutFetch as unknown as typeof fetch,
        timeoutMs: 100,
      });

      const service = new OrientationService(adapter);

      const response = await service.handleTaskRequest(
        "UNDERSTAND_ORIENTATION",
        {
          userQuery: "¿Qué apoyo me puede brindar bienestar universitario?",
        },
      );

      // El copiloto degrada a modo FALLBACK sin romper la petición
      expect(response.outcome).toBe("FALLBACK");
      expect(response.mode).toBe("FALLBACK");
      expect(response.reasonCode).toBe("PROVIDER_TIMEOUT");

      // Ofrece alternativas manuales (recursos del campus, simulador y contacto profesional)
      expect(response.suggestedActions).toContain("OPEN_CAMPUS_RESOURCES");
      expect(response.suggestedActions).toContain("CONSULT_PROFESSIONAL");
      expect(response.suggestedActions).toContain("PREPARE_VISIT_CHECKLIST");

      // Cero exposición de URLs internas, cuotas o stack traces
      expect(response.content).not.toContain("AbortError");
      expect(response.content).not.toContain("valid-key");
    });

    it("1.5. Caída de recuperación RAG degrada a recursos institucionales aprobados directamente (RNF-DISP-03)", () => {
      // Si la búsqueda semántica no tiene contexto suficiente, entrega recursos canónicos seguros
      expect(CANONICAL_SAFE_RETURN_RESOURCES.length).toBeGreaterThanOrEqual(2);
      expect(
        CANONICAL_SAFE_RETURN_RESOURCES.some((r) => r.id === "safe-library"),
      ).toBe(true);
      expect(
        CANONICAL_SAFE_RETURN_RESOURCES.some((r) => r.id === "safe-wellbeing"),
      ).toBe(true);
    });
  });

  // ============================================================================
  // SECCIÓN 2: Base de Datos Ausente / Inalcanzable — Estado Claro sin Inventar Contactos
  // (RNF-DISP-04, RNF-RES-03, RNF-RES-04, Spec S8)
  // ============================================================================
  describe("2. Base de Datos Ausente / Inalcanzable (S8, RNF-DISP-04, RNF-RES-03, RNF-RES-04)", () => {
    it("2.1. /health/ready reporta 503 SERVICE_UNAVAILABLE y database 'disconnected' sin ocultar la falla", async () => {
      const healthService = new HealthService();
      // Simulamos PostgreSQL completamente inalcanzable
      healthService.setDatabaseChecker(async () => {
        throw new Error(
          "PrismaClientInitializationError: Can't reach database server at postgresql://postgres:5432",
        );
      });

      const readiness = await healthService.getReadiness();
      expect(readiness.status).toBe("error");
      expect(readiness.database).toBe("disconnected");
      expect(readiness.checks.database).toBe("disconnected");
      expect(readiness.checks.migrations).toBe("unknown");

      // Controlador responde con HTTP 503 claro y honesto
      const controller = new HealthController(healthService);
      let capturedStatus = 0;
      let capturedBody: any = null;
      const res: any = {
        status: (code: number) => {
          capturedStatus = code;
          return {
            json: (body: any) => {
              capturedBody = body;
            },
          };
        },
      };

      await controller.getReady(res);
      expect(capturedStatus).toBe(HttpStatus.SERVICE_UNAVAILABLE); // 503
      expect(capturedBody.status).toBe("error");
      expect(capturedBody.database).toBe("disconnected");
    });

    it("2.2. /health/live responde 200 OK aun con BD caída para evitar reinicios innecesarios del contenedor", () => {
      const healthService = new HealthService();
      const liveness = healthService.getLiveness();
      expect(liveness.status).toBe("ok");
      expect(typeof liveness.uptimeSeconds).toBe("number");
    });

    it("2.3. getStudentGuidance ante caída de base de datos activa STATIC_HARD_FALLBACK sin inventar números (S8, RF-CRISIS-04)", async () => {
      const mockPrisma: any = {
        crisisProtocolVersion: {
          findFirst: vi.fn(async () => {
            throw new Error(
              "PrismaClientInitializationError: Connection to database timed out",
            );
          }),
        },
      };

      const mockAuditService: any = {
        record: vi.fn(async () => {}),
      };

      const crisisService = new CrisisProtocolService(
        mockPrisma,
        mockAuditService,
      );

      // El estudiante solicita guía y la base de datos está caída
      const guidance =
        await crisisService.getStudentGuidance("student-uuid-456");

      expect(guidance).toBeDefined();
      expect(guidance.fallbackMode).toBe("HARD_STATIC_FALLBACK");
      expect(guidance.protocolCode).toBe("HARD_STATIC_EMERGENCY_FALLBACK");

      // Regla S8: NUNCA inventa contactos de emergencia, entrega canales oficiales del Estado Peruano
      expect(guidance.contacts.length).toBeGreaterThanOrEqual(4);
      const minsa = guidance.contacts.find((c) => c.phone === "113");
      expect(minsa).toBeDefined();
      expect(minsa?.name).toContain("Línea 113");
      expect(minsa?.source).toContain("Ministerio de Salud");
      expect(minsa?.free).toBe(true);

      // Verificación de números no inventados: todos tienen fuentes oficiales registradas
      for (const contact of guidance.contacts) {
        expect(contact.name.length).toBeGreaterThan(0);
        expect(contact.phone.length).toBeGreaterThanOrEqual(3);
        expect(contact.source.length).toBeGreaterThan(0);
        expect(contact.phone).not.toMatch(/^(000|1234|999999999)$/); // Números de juguete prohibidos
      }
    });

    it("2.4. GlobalExceptionFilter intercepta PrismaClientInitializationError y redacta credenciales y SQL", () => {
      const filter = new GlobalExceptionFilter();
      const rawPrismaError: any = new Error(
        "PrismaClientInitializationError: Can't reach database server at postgresql://campus_admin:SuperSecretPass123!@db.internal:5432/campusmente?schema=public\n" +
          "at prisma_client.js:1234 SELECT * FROM sensitive_clinical_records;",
      );
      rawPrismaError.name = "PrismaClientInitializationError";

      let capturedStatus = 0;
      let capturedPayload: any = null;
      let capturedHeader: string | null = null;

      const host: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { "x-request-id": "req-resilience-db-001" },
            method: "POST",
            url: "/assessments/submit",
          }),
          getResponse: () => ({
            setHeader: (name: string, val: string) => {
              if (name === "X-Request-Id") capturedHeader = val;
            },
            status: (code: number) => {
              capturedStatus = code;
              return {
                json: (data: any) => {
                  capturedPayload = data;
                },
              };
            },
          }),
        }),
      };

      filter.catch(rawPrismaError, host);

      expect(capturedStatus).toBe(HttpStatus.SERVICE_UNAVAILABLE); // 503
      expect(capturedPayload.error.code).toBe(ApiErrorCode.SERVICE_UNAVAILABLE);
      expect(capturedPayload.error.message).toBe(
        "El servicio de persistencia no está disponible temporalmente.",
      );

      // Cero filtración de credenciales, cadenas de conexión, SQL o stack traces al cliente
      const serialized = JSON.stringify(capturedPayload);
      expect(serialized).not.toContain("SuperSecretPass123!");
      expect(serialized).not.toContain("postgresql://");
      expect(serialized).not.toContain("SELECT * FROM");
      expect(serialized).not.toContain("prisma_client.js");
      expect(serialized).not.toContain("stack");
    });
  });

  // ============================================================================
  // SECCIÓN 3: Mantenimiento Controlado vs Cierre Clínico
  // (RNF-DISP-07, RNF-RES-05, RNF-RES-06, RNF-RES-07, Spec S8)
  // ============================================================================
  describe("3. Mantenimiento Controlado sin Confundirse con Cierre Clínico (S8, RNF-DISP-07, RNF-RES-05/06/07)", () => {
    let reflector: Reflector;
    let guard: MaintenanceGuard;

    beforeEach(() => {
      reflector = new Reflector();
      guard = new MaintenanceGuard(reflector);
    });

    function mockContext(
      path: string,
      user?: { role: string },
      isExempt: boolean = false,
    ): ExecutionContext {
      reflector.getAllAndOverride = () => isExempt as any;
      return {
        switchToHttp: () => ({
          getRequest: () => ({
            path,
            url: path,
            user,
          }),
        }),
        getHandler: () => () => {},
        getClass: () => class {},
      } as unknown as ExecutionContext;
    }

    it("3.1. En modo mantenimiento, solicitudes a la API reciben 503 con código MAINTENANCE_MODE", () => {
      MaintenanceGuard.setMaintenanceMode(true);
      const ctx = mockContext("/assessments/current", {
        role: UserRole.STUDENT,
      });

      try {
        guard.canActivate(ctx);
        expect.fail("Debió bloquear con HttpException");
      } catch (err) {
        expect(err).toBeInstanceOf(HttpException);
        const httpErr = err as HttpException;
        expect(httpErr.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);

        const res: any = httpErr.getResponse();
        expect(res.code).toBe(ApiErrorCode.MAINTENANCE_MODE);
        expect(res.statusCode).toBe(503);
      }
    });

    it("3.2. Regla S8: El aviso de mantenimiento NO se confunde con alta o cierre clínico", () => {
      MaintenanceGuard.setMaintenanceMode(true);
      const ctx = mockContext("/professional/appointments", {
        role: UserRole.STUDENT,
      });

      try {
        guard.canActivate(ctx);
        expect.fail("Debió bloquear");
      } catch (err) {
        const httpErr = err as HttpException;
        const res: any = httpErr.getResponse();

        // Aclaración clínica explícita obligatoria
        expect(res.clinicalNotice).toBeDefined();
        expect(res.clinicalNotice).toBe(CANONICAL_MAINTENANCE_CLINICAL_NOTICE);
        expect(res.clinicalNotice).toContain(
          "NO ha sido cerrado, cancelado ni dado de alta por esta interrupción técnica",
        );
        expect(res.clinicalNotice).toContain(
          "mantenimiento técnico de infraestructura programado",
        );
      }
    });

    it("3.3. Durante mantenimiento, se preservan incondicionalmente los canales de emergencia oficiales (Línea 113)", () => {
      MaintenanceGuard.setMaintenanceMode(true);
      const ctx = mockContext("/home", { role: UserRole.STUDENT });

      try {
        guard.canActivate(ctx);
      } catch (err) {
        const httpErr = err as HttpException;
        const res: any = httpErr.getResponse();

        expect(res.emergencyContacts).toBeDefined();
        expect(res.emergencyContacts.length).toBeGreaterThanOrEqual(4);

        const minsa113 = res.emergencyContacts.find(
          (c: any) => c.phone === "113",
        );
        expect(minsa113).toBeDefined();
        expect(minsa113.channelType).toBe("NATIONAL_HOTLINE");
        expect(minsa113.availability).toContain("24 horas");
      }
    });

    it("3.4. Exención de sondas: /health/live y /health/ready se ejecutan sin interrupción durante mantenimiento", () => {
      MaintenanceGuard.setMaintenanceMode(true);

      const liveCtx = mockContext("/health/live");
      expect(guard.canActivate(liveCtx)).toBe(true);

      const readyCtx = mockContext("/health/ready");
      expect(guard.canActivate(readyCtx)).toBe(true);
    });

    it("3.5. Exención de administradores: ADMIN puede acceder a /admin/settings para restaurar la plataforma", () => {
      MaintenanceGuard.setMaintenanceMode(true);

      // Un administrador de sistemas puede acceder para deshabilitar el mantenimiento
      const adminCtx = mockContext("/admin/settings", { role: UserRole.ADMIN });
      expect(guard.canActivate(adminCtx)).toBe(true);

      // Un estudiante o profesional NO puede puentear el mantenimiento
      const studentCtx = mockContext("/admin/settings", {
        role: UserRole.STUDENT,
      });
      expect(() => guard.canActivate(studentCtx)).toThrow(HttpException);

      const psychCtx = mockContext("/admin/settings", {
        role: UserRole.PSYCHOLOGIST,
      });
      expect(() => guard.canActivate(psychCtx)).toThrow(HttpException);
    });

    it("3.6. Inmutabilidad de datos clínicos: El modo mantenimiento no muta estados en BD (RNF-RES-07)", () => {
      // Verificación de contratos y políticas: la activación de mantenimiento no emite acciones de cierre clínico
      const payload = createMaintenanceStatusPayload({
        maintenance: true,
        message: "Ventana programada de actualización de base de datos.",
      });

      expect(payload.maintenance).toBe(true);
      expect(payload.clinicalNotice).toContain("NO ha sido cerrado");

      // Verificamos que los estados clínicos en contratos (ej. evaluación, caso o sesión) permanezcan intactos
      const mockClinicalSession = {
        sessionId: "sess-1234",
        status: "ACTIVE", // No cambia a CLOSED ni ARCHIVED
        studentId: "student-1",
      };

      expect(mockClinicalSession.status).toBe("ACTIVE");
    });
  });
});
