import { describe, expect, it, vi, beforeEach } from "vitest";
import { MetricsController, UsageEventsController } from "./metrics.controller.js";
import {
  MetricEventCode,
  MetricModuleCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  UserRole,
  type AuthenticatedUser,
} from "@campusmente/contracts";

describe("Administration & Usage Controllers (CM-ADM-001, CM-ADM-002 / S1, S2)", () => {
  let metricsServiceMock: any;
  let metricsController: MetricsController;
  let usageController: UsageEventsController;

  const mockUser: AuthenticatedUser = {
    id: "user-uuid-1",
    email: "student@unsch.edu.pe",
    fullName: "Estudiante Prueba",
    role: UserRole.STUDENT,
    roles: [UserRole.STUDENT],
  };

  beforeEach(() => {
    metricsServiceMock = {
      recordUsageEvent: vi.fn(async (body: any, context?: any) => ({
        success: true,
        eventId: "evt_1234567890abcdef1234567890abcdef",
        duplicated: false,
      })),
      recordEvent: vi.fn(async (body: any) => ({
        success: true,
        eventId: "evt_1234567890abcdef1234567890abcdef",
        duplicated: false,
      })),
      getAggregatedSummary: vi.fn(async (query: any) => ({
        period: {
          startDate: query.startDate,
          endDate: query.endDate,
        },
        disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
        totals: { [MetricEventCode.SIMULATOR_ACCESSED]: 10 },
        byModule: { [MetricModuleCode.SIMULATOR]: { totalEvents: 10, errors: 0 } },
        uniqueUsersCount: 8,
        generatedAt: new Date().toISOString(),
      })),
    };

    metricsController = new MetricsController(metricsServiceMock);
    usageController = new UsageEventsController(metricsServiceMock);
  });

  describe("UsageEventsController (POST /usage-events)", () => {
    it("debe delegar la ingesta al servicio pasando el usuario autenticado", async () => {
      const payload = {
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
      };

      const result = await usageController.recordUsageEvent(payload, mockUser);

      expect(metricsServiceMock.recordUsageEvent).toHaveBeenCalledWith(payload, {
        userId: "user-uuid-1",
      });
      expect(result.success).toBe(true);
      expect(result.eventId).toBe("evt_1234567890abcdef1234567890abcdef");
    });
  });

  describe("MetricsController (POST /administration/metrics/events y GET /administration/metrics/summary)", () => {
    it("debe registrar eventos desde la ruta de administración con contexto de usuario", async () => {
      const payload = {
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        module: MetricModuleCode.ASSESSMENT,
      };

      const result = await metricsController.recordMetricEvent(payload, mockUser);

      expect(metricsServiceMock.recordUsageEvent).toHaveBeenCalledWith(payload, {
        userId: "user-uuid-1",
      });
      expect(result.success).toBe(true);
    });

    it("debe consultar el resumen agregado con descargo legal obligatorio", async () => {
      const query = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      };

      const summary = await metricsController.getSummary(query);

      expect(metricsServiceMock.getAggregatedSummary).toHaveBeenCalledWith(query);
      expect(summary.disclaimer).toBe(NON_CLINICAL_POPULATION_DISCLAIMER);
      expect(summary.totals[MetricEventCode.SIMULATOR_ACCESSED]).toBe(10);
    });
  });
});
