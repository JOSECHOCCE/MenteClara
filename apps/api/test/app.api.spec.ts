import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { cleanTestDatabase } from "./setup.js";
import {
  createSyntheticAuditEvent,
  createSyntheticSystemSetting,
} from "./factories/fnd-factories.js";
import { assertTestDatabase, DatabaseSafetyError } from "@campusmente/config";

describe("API & Database Integration Tests (CM-FND-007)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let isDbAvailable = false;

  beforeAll(async () => {
    try {
      // 1. Verificar estrictamente que estamos en base de datos de prueba
      assertTestDatabase(process.env.DATABASE_URL);

      // 2. Levantar aplicación NestJS con AppModule completo
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

      app = moduleFixture.createNestApplication();
      await app.init();

      prisma = app.get<PrismaService>(PrismaService);

      // 3. Limpiar cualquier remanente de ejecuciones previas
      await cleanTestDatabase(prisma);
      isDbAvailable = true;
    } catch {
      console.warn(
        "[app.api.spec] PostgreSQL 5433 no disponible; omitiendo suite con BD real.",
      );
      isDbAvailable = false;
    }
  });

  afterAll(async () => {
    if (!isDbAvailable) return;
    // 4. Limpieza final de datos de prueba y cierre seguro
    if (prisma) {
      await cleanTestDatabase(prisma);
    }
    if (app) {
      await app.close();
    }
  });

  describe("API Endpoints de Salud (Supertest)", () => {
    it("GET /health/live debe responder 200 OK con payload de liveness y sin secretos", async (ctx) => {
      if (!isDbAvailable) return ctx.skip();
      const response = await request(app.getHttpServer())
        .get("/health/live")
        .expect(200);

      expect(response.body).toBeDefined();
      expect(response.body.status).toBe("ok");
      expect(response.body.timestamp).toBeDefined();
      expect(typeof response.body.uptimeSeconds).toBe("number");

      // Cero secretos o datos internos en respuesta
      const raw = JSON.stringify(response.body);
      expect(raw).not.toContain("password");
      expect(raw).not.toContain("localhost");
      expect(raw).not.toContain("postgresql");
    });

    it("GET /health/ready debe responder 200 OK con readiness de infraestructura y migraciones", async (ctx) => {
      if (!isDbAvailable) return ctx.skip();
      const response = await request(app.getHttpServer())
        .get("/health/ready")
        .expect(200);

      expect(response.body).toBeDefined();
      expect(response.body.status).toBe("ok");
      expect(response.body.database).toBe("connected");
      expect(response.body.checks).toBeDefined();
      expect(response.body.checks.database).toBe("connected");
      expect(response.body.checks.migrations).toBe("applied");
      expect(response.body.timestamp).toBeDefined();

      // Cero secretos en readiness OK
      const raw = JSON.stringify(response.body);
      expect(raw).not.toContain("password");
      expect(raw).not.toContain("campusmente_password");
      expect(raw).not.toContain("postgresql");
    });

    it("ante DB caída: /health/live debe mantenerse en 200 OK y /health/ready debe degradar a 503 Service Unavailable (Prueba Negativa)", async (ctx) => {
      if (!isDbAvailable) return ctx.skip();
      const { HealthService } = await import("../src/health/health.service.js");
      const healthService = app.get(HealthService);

      try {
        // Simular que la base de datos deja de responder
        healthService.setDatabaseChecker(async () => false);

        // 1. Liveness sigue respondiendo 200 OK (el proceso está vivo)
        const liveResponse = await request(app.getHttpServer())
          .get("/health/live")
          .expect(200);

        expect(liveResponse.body.status).toBe("ok");

        // 2. Readiness falla con 503 (el servicio no está listo para tráfico)
        const readyResponse = await request(app.getHttpServer())
          .get("/health/ready")
          .expect(503);

        expect(readyResponse.body.status).toBe("error");
        expect(readyResponse.body.database).toBe("disconnected");
        expect(readyResponse.body.checks.database).toBe("disconnected");

        // 3. Confirmar que la respuesta 503 no filtra secretos ni stack traces (RNF-DISP-04)
        const raw = JSON.stringify(readyResponse.body);
        expect(raw).not.toContain("password");
        expect(raw).not.toContain("stack");
        expect(raw).not.toContain("Error:");
      } finally {
        // Restaurar checker normal
        healthService.setDatabaseChecker(null as any);
      }
    });
  });

  describe("Persistencia Real en Base de Datos de Prueba (campusmente_test)", () => {
    it("debe persistir un AuditEvent sintético y recuperarlo con tipos e integridad íntegros", async (ctx) => {
      if (!isDbAvailable) return ctx.skip();
      const testAction = `TEST_AUDIT_${Date.now()}`;
      const created = await createSyntheticAuditEvent(prisma, {
        action: testAction,
        actorRole: "PSYCHOLOGIST",
        outcome: "SUCCESS",
        metadata: {
          sessionContext: "integration-test-fnd-007",
          verified: true,
        },
      });

      expect(created).toBeDefined();
      expect(created.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
      expect(created.action).toBe(testAction);
      expect(created.actorRole).toBe("PSYCHOLOGIST");

      // Consultar directamente la base de datos para confirmar persistencia real
      const queried = await prisma.auditEvent.findUnique({
        where: { id: created.id },
      });

      expect(queried).not.toBeNull();
      expect(queried?.id).toBe(created.id);
      expect(queried?.createdAt).toBeInstanceOf(Date);
      expect(queried?.metadata).toEqual({
        sessionContext: "integration-test-fnd-007",
        verified: true,
      });
    });

    it("debe persistir un SystemSetting sintético y validar campos JSONB", async (ctx) => {
      if (!isDbAvailable) return ctx.skip();
      const testKey = `TEST_CONFIG_${Date.now()}`;
      const setting = await createSyntheticSystemSetting(prisma, {
        key: testKey,
        scope: "SYSTEM",
        valueJson: {
          maxUploadSizeBytes: 10485760,
          allowedMimeTypes: ["image/png", "application/pdf"],
        },
      });

      expect(setting).toBeDefined();
      expect(setting.key).toBe(testKey);

      const queried = await prisma.systemSetting.findUnique({
        where: { key: testKey },
      });

      expect(queried).not.toBeNull();
      expect(queried?.scope).toBe("SYSTEM");
      expect(queried?.valueJson).toEqual({
        maxUploadSizeBytes: 10485760,
        allowedMimeTypes: ["image/png", "application/pdf"],
      });
    });
  });

  describe("Protección de Base de Datos (Database Safety Guard)", () => {
    it("debe rechazar explícitamente operaciones contra base de datos no de prueba", () => {
      const devUrl =
        "postgresql://campusmente_dev:password@localhost:5433/campusmente_db";

      expect(() => {
        assertTestDatabase(devUrl);
      }).toThrowError(DatabaseSafetyError);
    });

    it("debe rechazar cadenas vacías o indefinidas para prevenir ejecución desprotegida", () => {
      expect(() => {
        assertTestDatabase("");
      }).toThrowError(DatabaseSafetyError);

      expect(() => {
        assertTestDatabase(undefined);
      }).toThrowError(DatabaseSafetyError);
    });
  });
});
