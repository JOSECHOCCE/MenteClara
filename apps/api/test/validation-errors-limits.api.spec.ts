import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import {
  INestApplication,
  Controller,
  Post,
  Body,
  UsePipes,
  HttpCode,
  HttpStatus,
  PayloadTooLargeException,
} from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { z } from "zod";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { Public, CsrfExempt, ZodValidationPipe } from "../src/common/index.js";
import { ApiErrorCode, SECURITY_LIMITS } from "@campusmente/contracts";

// Esquema de prueba representativo de un recurso de CampusMente (RNF-SEC-07, RNF-PERF-09)
const evaluationInputSchema = z.object({
  instrumentCode: z.enum(["PHQ9", "GAD7"]),
  answers: z.array(z.number().int().min(0).max(3)).min(1).max(20),
  concerns: z.string().max(SECURITY_LIMITS.MAX_FREE_TEXT_LENGTH).optional(),
});

@Controller("test-validation")
class TestValidationController {
  @Public()
  @CsrfExempt()
  @Post("evaluate")
  @HttpCode(HttpStatus.OK)
  @UsePipes(
    new ZodValidationPipe(evaluationInputSchema, { sanitizeStrings: true }),
  )
  evaluate(@Body() body: any) {
    return { status: "success", data: body };
  }

  @Public()
  @CsrfExempt()
  @Post("simulate-db-duplicate")
  simulateDbDuplicate() {
    const error: any = new Error(
      "Unique constraint failed on the fields: (`key`) SQL: INSERT INTO system_settings ...",
    );
    error.code = "P2002";
    error.clientVersion = "6.19.3";
    throw error;
  }

  @Public()
  @CsrfExempt()
  @Post("simulate-gemini-failure")
  simulateGeminiFailure() {
    throw new Error(
      "GoogleGenerativeAIError: Failed calling https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash with key AIzaSyTestKey_999 and prompt 'Eres un psicologo clinico...'",
    );
  }

  @Public()
  @CsrfExempt()
  @Post("simulate-oversized-payload")
  simulateOversizedPayload() {
    throw new PayloadTooLargeException("Payload exceeds 100kb");
  }

  @Public()
  @CsrfExempt()
  @Post("simulate-unhandled")
  simulateUnhandled() {
    throw new TypeError(
      "Null pointer exception in internal engine with stack trace details",
    );
  }
}

describe("Integración HTTP: Validación, Errores Canónicos y Límites (CM-SEC-003)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestValidationController],
    })
      .overrideProvider(PrismaService)
      .useValue({
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
        $connect: vi.fn(),
        $disconnect: vi.fn(),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(express.json({ limit: `${SECURITY_LIMITS.MAX_JSON_BODY_BYTES}b` }));
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("Validación de DTOs con Lista Blanca Estricta (RNF-SEC-07/CA-01)", () => {
    it("debe procesar exitosamente un payload válido que cumple los contratos", async () => {
      const validPayload = {
        instrumentCode: "PHQ9",
        answers: [1, 2, 0, 3],
        concerns: "Dificultad para concentrarme en exámenes",
      };

      const res = await request(app.getHttpServer())
        .post("/test-validation/evaluate")
        .send(validPayload)
        .expect(HttpStatus.OK);

      expect(res.body.status).toBe("success");
      expect(res.body.data.instrumentCode).toBe("PHQ9");
      expect(res.body.data.answers).toEqual([1, 2, 0, 3]);
    });

    it("debe rechazar campos desconocidos no autorizados en lista blanca devolviendo 400 (forbidNonWhitelisted)", async () => {
      const maliciousPayload = {
        instrumentCode: "PHQ9",
        answers: [1, 2, 0],
        injectedRole: "ADMIN",
        isClinicalReviewer: true,
      };

      const res = await request(app.getHttpServer())
        .post("/test-validation/evaluate")
        .send(maliciousPayload)
        .expect(HttpStatus.BAD_REQUEST);

      expect(res.body.error).toBeDefined();
      expect(res.body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
      expect(res.body.error.requestId).toBeDefined();
      expect(res.headers["x-request-id"]).toBe(res.body.error.requestId);

      const fieldNames = res.body.error.fieldErrors.map((f: any) => f.field);
      expect(fieldNames).toContain("injectedRole");
      expect(fieldNames).toContain("isClinicalReviewer");

      // Cero fuga de valores inyectados en la respuesta
      expect(JSON.stringify(res.body)).not.toContain("ADMIN");
      expect(res.body.stack).toBeUndefined();
    });

    it("debe rechazar valores fuera de los rangos permitidos (RNF-SEC-07/CA-01)", async () => {
      const invalidRangePayload = {
        instrumentCode: "INVALID_INSTRUMENT", // Fuera del enum PHQ9/GAD7
        answers: [1, 5, -1], // Números fuera de 0..3
      };

      const res = await request(app.getHttpServer())
        .post("/test-validation/evaluate")
        .send(invalidRangePayload)
        .expect(HttpStatus.BAD_REQUEST);

      expect(res.body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
      const fields = res.body.error.fieldErrors.map((f: any) => f.field);
      expect(fields).toContain("instrumentCode");
    });

    it("debe sanitizar automáticamente cadenas con scripts para neutralizar XSS (RNF-SEC-07/CA-02)", async () => {
      const xssPayload = {
        instrumentCode: "GAD7",
        answers: [2, 1],
        concerns: "<script>alert('xss')</script> Preocupación legítima",
      };

      const res = await request(app.getHttpServer())
        .post("/test-validation/evaluate")
        .send(xssPayload)
        .expect(HttpStatus.OK);

      expect(res.body.data.concerns).not.toContain("<script>");
      expect(res.body.data.concerns).toContain("&lt;script&gt;");
    });
  });

  describe("Bloqueo de Cargas de Archivos (RNF-SEC-07/CA-04)", () => {
    it("debe bloquear con 415 FILE_UPLOAD_BLOCKED cualquier solicitud multipart/form-data", async () => {
      const res = await request(app.getHttpServer())
        .post("/test-validation/evaluate")
        .set("content-type", "multipart/form-data; boundary=---boundary")
        .send(
          '---boundary\r\nContent-Disposition: form-data; name="file"\r\n\r\nfake\r\n---boundary--',
        )
        .expect(HttpStatus.UNSUPPORTED_MEDIA_TYPE);

      expect(res.body.error).toBeDefined();
      expect(res.body.error.code).toBe(ApiErrorCode.FILE_UPLOAD_BLOCKED);
      expect(res.body.error.message).toContain(
        "Las cargas de archivos no están autorizadas",
      );
    });
  });

  describe("Redacción Estricta de Errores de Base de Datos y Proveedores Externos (RNF-SEC-10)", () => {
    it("debe capturar fallo de base de datos P2002 devolviendo 409 CONFLICT sin filtrar SQL ni tablas (RNF-SEC-10/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .post("/test-validation/simulate-db-duplicate")
        .expect(HttpStatus.CONFLICT);

      expect(res.body.error.code).toBe(ApiErrorCode.CONFLICT);
      expect(res.body.error.message).toContain(
        "El recurso ya existe o entra en conflicto",
      );
      // CERO SQL o nombres de tablas en respuesta
      expect(res.body.error.message).not.toContain("SQL");
      expect(res.body.error.message).not.toContain("INSERT INTO");
      expect(res.body.error.message).not.toContain("system_settings");
      expect(res.body.stack).toBeUndefined();
    });

    it("debe capturar fallo de Gemini devolviendo 503 SERVICE_UNAVAILABLE sin filtrar prompts ni API keys (RNF-SEC-10/CA-02)", async () => {
      const res = await request(app.getHttpServer())
        .post("/test-validation/simulate-gemini-failure")
        .expect(HttpStatus.SERVICE_UNAVAILABLE);

      expect(res.body.error.code).toBe(ApiErrorCode.SERVICE_UNAVAILABLE);
      expect(res.body.error.message).toContain(
        "El servicio de orientación asistida no está disponible",
      );
      expect(JSON.stringify(res.body)).not.toContain("AIzaSyTestKey_999");
      expect(JSON.stringify(res.body)).not.toContain("psicologo clinico");
      expect(JSON.stringify(res.body)).not.toContain(
        "generativelanguage.googleapis.com",
      );
      expect(res.body.stack).toBeUndefined();
    });

    it("debe manejar excepciones no controladas con 500 INTERNAL_ERROR genérico y cero stack traces (RNF-SEC-10/CA-03)", async () => {
      const res = await request(app.getHttpServer())
        .post("/test-validation/simulate-unhandled")
        .expect(HttpStatus.INTERNAL_SERVER_ERROR);

      expect(res.body.error.code).toBe(ApiErrorCode.INTERNAL_ERROR);
      expect(res.body.error.message).toBe(
        "Ha ocurrido un error interno en el servidor.",
      );
      expect(JSON.stringify(res.body)).not.toContain("Null pointer exception");
      expect(res.body.stack).toBeUndefined();
    });
  });

  describe("Límites de Payload y Prevención DoS (RNF-PERF-09)", () => {
    it("debe rechazar solicitudes sobredimensionadas con 413 PAYLOAD_TOO_LARGE", async () => {
      const res = await request(app.getHttpServer())
        .post("/test-validation/simulate-oversized-payload")
        .expect(HttpStatus.PAYLOAD_TOO_LARGE);

      expect(res.body.error.code).toBe(ApiErrorCode.PAYLOAD_TOO_LARGE);
      expect(res.body.error.message).toContain("límite permitido");
      expect(res.body.stack).toBeUndefined();
    });

    it("debe responder con cabecera X-Request-Id y sincronizarla con el cuerpo de error", async () => {
      const customTraceId = "audit-client-id-xyz-777";

      const res = await request(app.getHttpServer())
        .post("/test-validation/simulate-unhandled")
        .set("x-request-id", customTraceId)
        .expect(HttpStatus.INTERNAL_SERVER_ERROR);

      expect(res.headers["x-request-id"]).toBe(customTraceId);
      expect(res.body.error.requestId).toBe(customTraceId);
    });
  });
});
