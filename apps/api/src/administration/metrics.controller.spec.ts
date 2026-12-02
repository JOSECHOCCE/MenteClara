import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  MetricsController,
  UsageEventsController,
} from "./metrics.controller.js";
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
        byModule: {
          [MetricModuleCode.SIMULATOR]: { totalEvents: 10, errors: 0 },
        },
        uniqueUsersCount: 8,
        generatedAt: new Date().toISOString(),
      })),
      getDashboardViewModel: vi.fn(async (query: any) => ({
        period: {
          startDate: query.startDate,
          endDate: query.endDate,
          label: "1/11/2026 — 3/11/2026",
        },
        legalDisclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
        kAnonymityNotice: "Aviso k-anonimato",
        cards: {
          totalUsers: {
            label: "Usuarios Únicos Estimados",
            value: 50,
            isSuppressed: false,
          },
          assessmentsStarted: { label: "Evaluaciones Iniciadas", value: 10 },
          assessmentsCompleted: { label: "Evaluaciones Completadas", value: 8 },
          simulatorSessions: { label: "Uso de Simulador", value: 5 },
          resourcesConsulted: { label: "Recursos Psicoeducativos", value: 12 },
          qrPassesGenerated: { label: "Pases QR Generados", value: 4 },
          qrPassesConsulted: { label: "Pases QR Consultados", value: 4 },
          qrPassesAttended: { label: "Atenciones Registradas", value: 3 },
          copilotInteractions: {
            label: "Interacciones del Copiloto",
            value: 15,
          },
        },
        modulesObservability: [],
        demographics: { faculties: [], campuses: [] },
        generatedAt: new Date().toISOString(),
      })),
      exportAggregatedMetricsCsv: vi.fn(async (query: any, context?: any) => ({
        csv: "# REPORTE DE METRICAS OPERATIVAS Y AGREGADAS - CAMPUSMENTE\r\n--- RESUMEN EJECUTIVO ---\r\nPeriodo Inicio,Periodo Fin,Usuarios Unicos Estimados,Poblacion Suprimida\r\n2026-11-01T00:00:00.000Z,2026-11-03T23:59:59.999Z,50,NO",
        filename: "metricas_agregadas_2026-11-01_a_2026-11-03.csv",
        summary: {},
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

      expect(metricsServiceMock.recordUsageEvent).toHaveBeenCalledWith(
        payload,
        {
          userId: "user-uuid-1",
        },
      );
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

      const result = await metricsController.recordMetricEvent(
        payload,
        mockUser,
      );

      expect(metricsServiceMock.recordUsageEvent).toHaveBeenCalledWith(
        payload,
        {
          userId: "user-uuid-1",
        },
      );
      expect(result.success).toBe(true);
    });

    it("debe consultar el resumen agregado con descargo legal obligatorio", async () => {
      const query = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      };

      const summary = await metricsController.getSummary(query);

      expect(metricsServiceMock.getAggregatedSummary).toHaveBeenCalledWith(
        query,
      );
      expect(summary.disclaimer).toBe(NON_CLINICAL_POPULATION_DISCLAIMER);
      expect(summary.totals[MetricEventCode.SIMULATOR_ACCESSED]).toBe(10);
    });

    it("debe retornar el modelo de vista del dashboard agregado para administración (CM-ADM-004 / S4)", async () => {
      const query = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      };

      const dashboard = await metricsController.getDashboard(query);

      expect(metricsServiceMock.getDashboardViewModel).toHaveBeenCalledWith(
        query,
      );
      expect(dashboard.legalDisclaimer).toBe(
        NON_CLINICAL_POPULATION_DISCLAIMER,
      );
      expect(dashboard.cards.assessmentsStarted.value).toBe(10);
      expect(dashboard.cards.totalUsers.value).toBe(50);
    });

    it("debe exportar CSV protegido con cabeceras no-store y Content-Disposition de descarga (CM-ADM-005 / S5)", async () => {
      const query = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      };

      const setHeaderMock = vi.fn();
      const mockRes: any = {
        setHeader: setHeaderMock,
      };

      const csvContent = await metricsController.exportCsvFile(
        query,
        mockUser,
        mockRes,
      );

      expect(
        metricsServiceMock.exportAggregatedMetricsCsv,
      ).toHaveBeenCalledWith(query, {
        user: mockUser,
      });
      expect(setHeaderMock).toHaveBeenCalledWith(
        "Content-Type",
        "text/csv; charset=utf-8",
      );
      expect(setHeaderMock).toHaveBeenCalledWith(
        "Cache-Control",
        "no-store, no-cache, must-revalidate",
      );
      expect(setHeaderMock).toHaveBeenCalledWith(
        "Content-Disposition",
        'attachment; filename="metricas_agregadas_2026-11-01_a_2026-11-03.csv"',
      );
      expect(csvContent).toContain(
        "# REPORTE DE METRICAS OPERATIVAS Y AGREGADAS",
      );
    });

    it("debe rechazar exportación cuando el servicio detecta filtros fuera de catálogo (CM-ADM-006 / S6)", async () => {
      const queryWithOutOfCatalogFilter = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
        forbiddenFilter: "injection_attempt",
      };

      metricsServiceMock.exportAggregatedMetricsCsv.mockRejectedValueOnce(
        new Error(
          "Filtro fuera de catálogo no permitido: 'forbiddenFilter' (S6).",
        ),
      );

      await expect(
        metricsController.exportCsvFile(queryWithOutOfCatalogFilter, mockUser),
      ).rejects.toThrow(/Filtro fuera de catálogo/);
    });

    it("debe permitir descarga accesible mediante alias GET /admin/metrics/export (CM-ADM-006 / S6)", async () => {
      const query = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      };

      const setHeaderMock = vi.fn();
      const mockRes: any = {
        setHeader: setHeaderMock,
      };

      const csvContent = await metricsController.exportCsv(
        query,
        mockUser,
        mockRes,
      );

      expect(
        metricsServiceMock.exportAggregatedMetricsCsv,
      ).toHaveBeenCalledWith(query, {
        user: mockUser,
      });
      expect(setHeaderMock).toHaveBeenCalledWith(
        "Content-Type",
        "text/csv; charset=utf-8",
      );
      expect(setHeaderMock).toHaveBeenCalledWith(
        "Cache-Control",
        "no-store, no-cache, must-revalidate",
      );
      expect(csvContent).toContain(
        "# REPORTE DE METRICAS OPERATIVAS Y AGREGADAS",
      );
    });
  });
});
