import { describe, it, expect, beforeEach } from "vitest";
import { HealthService } from "./health.service.js";

describe("HealthService Unit Tests (CM-FND-007)", () => {
  let service: HealthService;

  beforeEach(() => {
    service = new HealthService();
  });

  describe("getLiveness", () => {
    it("debe retornar estado 'ok', timestamp ISO válido y uptime no negativo", () => {
      const result = service.getLiveness();

      expect(result).toBeDefined();
      expect(result.status).toBe("ok");
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
      expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    });
  });

  describe("getReadiness", () => {
    it("debe reportar estado 'ok' y base de datos 'connected' cuando el checker de DB responde true", async () => {
      service.setDatabaseChecker(async () => true);

      const readiness = await service.getReadiness();

      expect(readiness.status).toBe("ok");
      expect(readiness.database).toBe("connected");
      expect(readiness.uptimeSeconds).toBeGreaterThanOrEqual(0);
      expect(readiness.timestamp).toBeDefined();
    });

    it("debe reportar estado 'error' y base de datos 'disconnected' cuando el checker de DB responde false", async () => {
      service.setDatabaseChecker(async () => false);

      const readiness = await service.getReadiness();

      expect(readiness.status).toBe("error");
      expect(readiness.database).toBe("disconnected");
    });

    it("debe capturar excepciones del checker de DB y degradar a estado 'error' sin propagar error no controlado", async () => {
      service.setDatabaseChecker(async () => {
        throw new Error("Connection timeout to PostgreSQL");
      });

      const readiness = await service.getReadiness();

      expect(readiness.status).toBe("error");
      expect(readiness.database).toBe("disconnected");
    });
  });
});
