import { describe, expect, it, beforeEach, vi } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { MetricsService } from "./metrics.service.js";
import {
  MetricEventCode,
  MetricModuleCode,
  MetricSourceCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  buildMetricEventId,
  createAnonymizedActorHash,
} from "@campusmente/contracts";

describe("MetricsService — Ingesta, Idempotencia y Agregación de Métricas de Uso (CM-ADM-001 / S1)", () => {
  let service: MetricsService;
  let inMemoryEvents: any[];
  let prismaMock: any;

  beforeEach(() => {
    inMemoryEvents = [];

    prismaMock = {
      usageMetricEvent: {
        findUnique: vi.fn(async ({ where }: { where: { eventId: string } }) => {
          return inMemoryEvents.find((e) => e.eventId === where.eventId) || null;
        }),
        create: vi.fn(async ({ data }: { data: any }) => {
          const record = {
            id: `uuid-${inMemoryEvents.length + 1}`,
            ...data,
            createdAt: new Date(),
          };
          inMemoryEvents.push(record);
          return record;
        }),
        findMany: vi.fn(async ({ where }: { where?: any } = {}) => {
          return inMemoryEvents.filter((e) => {
            if (where?.occurredAt?.gte && e.occurredAt < where.occurredAt.gte) return false;
            if (where?.occurredAt?.lte && e.occurredAt > where.occurredAt.lte) return false;
            if (where?.module && e.module !== where.module) return false;
            if (where?.facultyCode && e.facultyCode !== where.facultyCode) return false;
            if (where?.campus && e.campus !== where.campus) return false;
            return true;
          });
        }),
      },
    };

    service = new MetricsService(prismaMock);
  });

  describe("1. Ingesta e Idempotencia (S1: 'Inicio directo y borrador cuentan una vez; bots/retry no inflan')", () => {
    it("debe registrar un evento válido por primera vez como no duplicado", async () => {
      const payload = {
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        source: MetricSourceCode.DIRECT,
        entityId: "scenario-primera-consulta",
        actorHash: createAnonymizedActorHash("user-1"),
        metadata: { latencyMs: 45 },
      };

      const result = await service.recordEvent(payload);

      expect(result.success).toBe(true);
      expect(result.duplicated).toBe(false);
      expect(result.eventId).toBeDefined();
      expect(inMemoryEvents).toHaveLength(1);
    });

    it("debe prevenir inflación por reintentos o bots deduplicando el mismo eventId", async () => {
      const payload = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        source: MetricSourceCode.DIRECT,
        entityId: "res-ansiedad-guia",
        actorHash: createAnonymizedActorHash("student-10"),
      };

      // Primera llamada: creación exitosa
      const res1 = await service.recordEvent(payload);
      expect(res1.duplicated).toBe(false);

      // Reintento idéntico (bot, network retry, page refresh): debe retornar duplicated: true sin agregar registros
      const res2 = await service.recordEvent(payload);
      expect(res2.duplicated).toBe(true);
      expect(res2.eventId).toBe(res1.eventId);
      expect(inMemoryEvents).toHaveLength(1);
    });

    it("debe contar una sola vez el inicio de evaluación sea borrador o directo para el mismo assessment (S1)", async () => {
      const assessmentId = "assessment-fisico-777";

      // 1. Estudiante inicia en borrador
      const draftPayload = {
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        module: MetricModuleCode.ASSESSMENT,
        source: MetricSourceCode.DRAFT,
        entityId: assessmentId,
      };

      const resDraft = await service.recordEvent(draftPayload);
      expect(resDraft.duplicated).toBe(false);

      // 2. Posteriormente continúa o reintenta inicio directo sobre la misma evaluación
      const directPayload = {
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        module: MetricModuleCode.ASSESSMENT,
        source: MetricSourceCode.DIRECT,
        entityId: assessmentId,
      };

      const resDirect = await service.recordEvent(directPayload);

      // Debe detectar que es el mismo inicio y NO inflar el contador
      expect(resDirect.duplicated).toBe(true);
      expect(resDirect.eventId).toBe(resDraft.eventId);
      expect(inMemoryEvents).toHaveLength(1);
    });
  });

  describe("2. Salvaguarda de Privacidad y Prohibición Estricta de Texto Psicológico (S1)", () => {
    it("debe rechazar con BadRequestException cualquier payload con texto psicológico o clínico", async () => {
      const prohibitedPayload = {
        eventCode: MetricEventCode.PREPARATION_SHEET_CREATED,
        module: MetricModuleCode.PREPARATION,
        concerns: "Tengo ideación recurrente y no puedo dormir",
      };

      await expect(service.recordEvent(prohibitedPayload)).rejects.toThrow(
        BadRequestException,
      );
      expect(inMemoryEvents).toHaveLength(0);
    });

    it("debe rechazar con BadRequestException payloads con respuestas o puntajes de instrumentos psicométricos", async () => {
      const prohibitedPayload = {
        eventCode: MetricEventCode.ASSESSMENT_COMPLETED,
        module: MetricModuleCode.ASSESSMENT,
        answers: [1, 2, 3],
        score: 15,
      };

      await expect(service.recordEvent(prohibitedPayload)).rejects.toThrow(
        BadRequestException,
      );
      expect(inMemoryEvents).toHaveLength(0);
    });

    it("debe rechazar con BadRequestException payloads con datos personales identificables (PII)", async () => {
      const payloadWithPii = {
        eventCode: MetricEventCode.QR_PASS_GENERATED,
        module: MetricModuleCode.QR,
        email: "estudiante@unsch.edu.pe",
        studentName: "Carlos Ramos",
      };

      await expect(service.recordEvent(payloadWithPii)).rejects.toThrow(
        BadRequestException,
      );
      expect(inMemoryEvents).toHaveLength(0);
    });
  });

  describe("3. Resumen Agregado y Cláusula Legal de la Ley N° 30947 (RF-ADMIN-03, HU-ADMIN-03, RNF-OBS-02)", () => {
    beforeEach(async () => {
      // Ingestar varios eventos de prueba en fechas conocidas
      const date1 = "2026-11-02T10:00:00.000Z";
      const date2 = "2026-11-02T12:00:00.000Z";

      await service.recordEvent({
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        module: MetricModuleCode.ASSESSMENT,
        actorHash: createAnonymizedActorHash("user-1"),
        occurredAt: date1,
      });

      await service.recordEvent({
        eventCode: MetricEventCode.ASSESSMENT_COMPLETED,
        module: MetricModuleCode.ASSESSMENT,
        actorHash: createAnonymizedActorHash("user-1"),
        occurredAt: date2,
      });

      await service.recordEvent({
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        actorHash: createAnonymizedActorHash("user-2"),
        metadata: { latencyMs: 50 },
        occurredAt: date1,
      });

      await service.recordEvent({
        eventCode: MetricEventCode.SYSTEM_MODULE_ERROR,
        module: MetricModuleCode.COPILOT,
        actorHash: createAnonymizedActorHash("user-3"),
        metadata: { statusCode: 500 },
        occurredAt: date2,
      });
    });

    it("debe calcular totales agregados y el conteo de usuarios únicos k-anónimos", async () => {
      const summary = await service.getAggregatedSummary({
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      });

      expect(summary.disclaimer).toBe(NON_CLINICAL_POPULATION_DISCLAIMER);
      expect(summary.disclaimer).toContain("Ley N° 30947");
      expect(summary.uniqueUsersCount).toBe(3); // user-1, user-2, user-3
      expect(summary.totals[MetricEventCode.ASSESSMENT_STARTED]).toBe(1);
      expect(summary.totals[MetricEventCode.ASSESSMENT_COMPLETED]).toBe(1);
      expect(summary.totals[MetricEventCode.SIMULATOR_ACCESSED]).toBe(1);
      expect(summary.totals[MetricEventCode.SYSTEM_MODULE_ERROR]).toBe(1);

      // Métricas por módulo (RNF-OBS-02)
      expect(summary.byModule[MetricModuleCode.ASSESSMENT]?.totalEvents).toBe(2);
      expect(summary.byModule[MetricModuleCode.SIMULATOR]?.avgLatencyMs).toBe(50);
      expect(summary.byModule[MetricModuleCode.COPILOT]?.errors).toBe(1);
    });

    it("debe rechazar consultas con fechas inválidas o startDate posterior a endDate", async () => {
      await expect(
        service.getAggregatedSummary({
          startDate: "2026-12-01T00:00:00.000Z",
          endDate: "2026-11-01T00:00:00.000Z",
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
