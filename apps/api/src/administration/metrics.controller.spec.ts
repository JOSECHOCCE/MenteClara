import { describe, expect, it, vi, beforeEach } from "vitest";
import { MetricsController, UsageEventsController } from "./metrics.controller.js";
import {
  MetricEventCode,
  MetricModuleCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
} from "@campusmente/contracts";

describe("Administration & Usage Controllers (CM-ADM-001)", () => {
  let metricsServiceMock: any;
  let metricsController: MetricsController;
  let usageController: UsageEventsController;

  beforeEach(() => {
    metricsServiceMock = {
      recordEvent: vi.fn(async (body: any) => ({
        success: true,
        eventId: "evt_1234567890abcdef",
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
    it("debe delegar la ingesta al servicio y responder con el resultado", async () => {
      const payload = {
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
      };

      const result = await usageController.recordUsageEvent(payload);

      expect(metricsServiceMock.recordEvent).toHaveBeenCalledWith(payload);
      expect(result.success).toBe(true);
      expect(result.eventId).toBe("evt_1234567890abcdef");
    });
  });

  describe("MetricsController (POST /administration/metrics/events y GET /administration/metrics/summary)", () => {
    it("debe registrar eventos desde la ruta de administración", async () => {
      const payload = {
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        module: MetricModuleCode.ASSESSMENT,
      };

      const result = await metricsController.recordMetricEvent(payload);

      expect(metricsServiceMock.recordEvent).toHaveBeenCalledWith(payload);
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
