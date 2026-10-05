import { describe, it, expect, beforeEach } from "vitest";
import { HealthService } from "./health.service.js";

describe("HealthService Unit Tests (CM-FND-009)", () => {
  let service: HealthService;

  beforeEach(() => {
    service = new HealthService();
  });

  describe("Liveness Probe (getLiveness)", () => {
    it("debe retornar estado 'ok', timestamp ISO válido y uptime no negativo", () => {
      const result = service.getLiveness();

      expect(result).toBeDefined();
      expect(result.status).toBe("ok");
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
      expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    });

    it("debe mantenerse en estado 'ok' independientemente del estado de la base de datos", () => {
      // Simular base de datos caída
      service.setDatabaseChecker(async () => false);

      const liveness = service.getLiveness();
      expect(liveness.status).toBe("ok");
    });
  });

  describe("Readiness Probe (getReadiness)", () => {
    it("debe reportar estado 'ok' cuando base de datos y migraciones están activas y aplicadas", async () => {
      service.setDatabaseChecker(async () => true);
      service.setMigrationsChecker(async () => true);

      const readiness = await service.getReadiness();

      expect(readiness.status).toBe("ok");
      expect(readiness.database).toBe("connected");
      expect(readiness.checks.database).toBe("connected");
      expect(readiness.checks.migrations).toBe("applied");
      expect(readiness.uptimeSeconds).toBeGreaterThanOrEqual(0);
      expect(readiness.timestamp).toBeDefined();
    });

    it("debe degradar a estado 'error' y database 'disconnected' cuando el checker de DB responde false (Prueba Negativa)", async () => {
      service.setDatabaseChecker(async () => false);

      const readiness = await service.getReadiness();

      expect(readiness.status).toBe("error");
      expect(readiness.database).toBe("disconnected");
      expect(readiness.checks.database).toBe("disconnected");
    });

    it("debe capturar excepciones en la comprobación de DB y retornar 'error' sin propagar excepción no controlada", async () => {
      service.setDatabaseChecker(async () => {
        throw new Error("Connection refused: 5432");
      });

      const readiness = await service.getReadiness();

      expect(readiness.status).toBe("error");
      expect(readiness.database).toBe("disconnected");
      expect(readiness.checks.database).toBe("disconnected");
    });

    it("debe reportar 'error' si la base de datos responde pero las migraciones están pendientes", async () => {
      service.setDatabaseChecker(async () => true);
      service.setMigrationsChecker(async () => false);

      const readiness = await service.getReadiness();

      expect(readiness.status).toBe("error");
      expect(readiness.checks.database).toBe("connected");
      expect(readiness.checks.migrations).toBe("pending");
    });

    it("debe capturar excepciones en el checker de migraciones y marcar estado 'unknown'", async () => {
      service.setDatabaseChecker(async () => true);
      service.setMigrationsChecker(async () => {
        throw new Error("Table _prisma_migrations does not exist");
      });

      const readiness = await service.getReadiness();

      expect(readiness.status).toBe("error");
      expect(readiness.checks.migrations).toBe("unknown");
    });
  });
});
