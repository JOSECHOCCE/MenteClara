import { describe, expect, it } from "vitest";
import {
  MetricEventCode,
  MetricModuleCode,
  MetricSourceCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  ProhibitedMetricPayloadError,
  InvalidMetricPeriodError,
  assertSafeUsageMetricPayload,
  buildMetricEventId,
  createAnonymizedActorHash,
  validateRecordMetricEvent,
  validateMetricSummaryQuery,
  validateMetricAggregatedSummary,
  type RecordMetricEventDto,
  type MetricSummaryQueryDto,
  type MetricAggregatedSummaryDto,
} from "./administration.js";

describe("CM-ADM-001 — Catálogo de eventos, medidas de uso y salvaguardas de privacidad", () => {
  describe("1. Catálogo de eventos y módulos permitidos (S1, RF-ADMIN-03, RNF-OBS-02)", () => {
    it("debe contener el conjunto cerrado y completo de eventos operativos aprobados", () => {
      const expectedEvents = [
        "ASSESSMENT_STARTED",
        "ASSESSMENT_COMPLETED",
        "RESOURCE_ACCESSED",
        "SIMULATOR_ACCESSED",
        "PREPARATION_SHEET_CREATED",
        "QR_PASS_GENERATED",
        "QR_PASS_CONSULTED",
        "QR_PASS_REVOKED",
        "QR_PASS_ATTENDED",
        "COPILOT_INTERACTION_RECORDED",
        "COPILOT_CRISIS_INTERCEPTED",
        "SYSTEM_MODULE_ERROR",
      ];

      for (const event of expectedEvents) {
        expect(Object.values(MetricEventCode)).toContain(event);
      }
    });

    it("debe contener los módulos del sistema permitidos", () => {
      const expectedModules = [
        "ASSESSMENT",
        "SIMULATOR",
        "LIBRARY",
        "PREPARATION",
        "QR",
        "COPILOT",
        "SYSTEM",
      ];

      for (const mod of expectedModules) {
        expect(Object.values(MetricModuleCode)).toContain(mod);
      }
    });

    it("debe validar eventos correctos mediante validateRecordMetricEvent", () => {
      const validDto: RecordMetricEventDto = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        source: MetricSourceCode.DIRECT,
        entityId: "res-12345",
        actorHash: createAnonymizedActorHash("user-1"),
        metadata: {
          category: "ANSIEDAD",
          latencyMs: 120,
        },
      };

      const result = validateRecordMetricEvent(validDto);
      expect(result.success).toBe(true);
      expect(result.data?.eventId).toBeDefined();
      expect(result.data?.eventCode).toBe(MetricEventCode.RESOURCE_ACCESSED);
    });

    it("debe rechazar códigos de evento inventados o no autorizados", () => {
      const invalidDto = {
        eventCode: "UNAUTHORIZED_DIAGNOSIS_EVENT",
        module: MetricModuleCode.ASSESSMENT,
        source: MetricSourceCode.DIRECT,
      };

      const result = validateRecordMetricEvent(invalidDto);
      expect(result.success).toBe(false);
      expect(result.error).toContain("no válido o no autorizado");
    });
  });

  describe("2. Idempotencia y conteo único (S1: 'Inicio directo y borrador cuentan una vez; bots/retry no inflan')", () => {
    it("debe generar el mismo eventId para inicio de evaluación tanto si proviene de draft como de envío directo", () => {
      const assessmentId = "assessment-uuid-5555";

      const eventIdDraft = buildMetricEventId({
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        entityId: assessmentId,
        source: MetricSourceCode.DRAFT,
      });

      const eventIdDirect = buildMetricEventId({
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        entityId: assessmentId,
        source: MetricSourceCode.DIRECT,
      });

      // Ambos corresponden al mismo inicio de evaluación física: deben ser idénticos
      expect(eventIdDraft).toBe(eventIdDirect);
      expect(eventIdDraft).toBeDefined();
      expect(typeof eventIdDraft).toBe("string");
    });

    it("debe ser determinista y prevenir inflación de métricas por reintentos de red o bots", () => {
      const params = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        entityId: "res-ansiedad-guia-01",
        actorHash: createAnonymizedActorHash("student-abc"),
        periodWindow: "2026-11-03T22",
      };

      const id1 = buildMetricEventId(params);
      const id2 = buildMetricEventId(params);
      const id3 = buildMetricEventId({ ...params });

      expect(id1).toBe(id2);
      expect(id2).toBe(id3);
      expect(id1.length).toBeGreaterThan(16);
    });

    it("debe distinguir eventos para entidades distintas", () => {
      const idA = buildMetricEventId({
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        entityId: "scenario-1",
      });

      const idB = buildMetricEventId({
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        entityId: "scenario-2",
      });

      expect(idA).not.toBe(idB);
    });
  });

  describe("3. Guarda de Privacidad y Prohibición Estricta de Texto Psicológico (S1, RF-ADMIN-03/CA-01, HU-ADMIN-03/CA-02)", () => {
    it("debe permitir payloads limpios con métricas operativas y códigos de facultad", () => {
      const cleanPayload = {
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        facultyCode: "INGENIERIA",
        campus: "CENTRAL",
        latencyMs: 85,
        statusCode: 200,
      };

      expect(() => assertSafeUsageMetricPayload(cleanPayload)).not.toThrow();
    });

    it("debe rechazar terminantemente nombres, correos o identificadores directos de estudiantes (PII)", () => {
      const payloadWithPii = {
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        module: MetricModuleCode.ASSESSMENT,
        studentName: "Juan Pérez García",
        email: "juan.perez@unsch.edu.pe",
      };

      expect(() => assertSafeUsageMetricPayload(payloadWithPii)).toThrow(
        ProhibitedMetricPayloadError,
      );
    });

    it("debe rechazar terminantemente respuestas de instrumentos psicométricos (PHQ-9 / GAD-7 / scores)", () => {
      const payloadWithAnswers = {
        eventCode: MetricEventCode.ASSESSMENT_COMPLETED,
        module: MetricModuleCode.ASSESSMENT,
        answers: [1, 2, 3, 0, 1],
        score: 14,
        severity: "MODERADA",
      };

      expect(() => assertSafeUsageMetricPayload(payloadWithAnswers)).toThrow(
        ProhibitedMetricPayloadError,
      );
    });

    it("debe rechazar terminantemente texto psicológico, motivos de consulta, preocupaciones o notas clínicas", () => {
      const prohibitedKeys = [
        { concerns: "Siento mucha ansiedad antes de los exámenes" },
        { questions: "¿Cómo controlo los ataques de pánico?" },
        { goals: "Deseo mejorar mi concentración" },
        { clinicalNotes: "Paciente refiere ideación pasiva" },
        { diagnosis: "F41.1 Trastorno de ansiedad generalizada" },
        { freeText: "No puedo dormir desde hace tres semanas" },
        { symptoms: "Insomnio recurrente y taquicardia" },
      ];

      for (const badEntry of prohibitedKeys) {
        const payload = {
          eventCode: MetricEventCode.PREPARATION_SHEET_CREATED,
          module: MetricModuleCode.PREPARATION,
          ...badEntry,
        };

        expect(() => assertSafeUsageMetricPayload(payload)).toThrow(
          ProhibitedMetricPayloadError,
        );
      }
    });

    it("debe inspeccionar objetos anidados recursivamente para evitar fuga de texto clínico en metadatos", () => {
      const payloadWithNestedClinicalData = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        metadata: {
          extra: {
            confidentialNote: "El estudiante mencionó sentirse deprimido",
          },
        },
      };

      expect(() =>
        assertSafeUsageMetricPayload(payloadWithNestedClinicalData),
      ).toThrow(ProhibitedMetricPayloadError);
    });
  });

  describe("4. Cláusula de Descargo Legal No Poblacional (RF-ADMIN-03/CA-03, DOC-22 §8)", () => {
    it("debe definir la cláusula legal que cita explícitamente la Ley N° 30947", () => {
      expect(NON_CLINICAL_POPULATION_DISCLAIMER).toBeDefined();
      expect(NON_CLINICAL_POPULATION_DISCLAIMER).toContain("Ley N° 30947");
      expect(NON_CLINICAL_POPULATION_DISCLAIMER).toContain(
        "no constituyen diagnóstico epidemiológico ni poblacional",
      );
      expect(NON_CLINICAL_POPULATION_DISCLAIMER).toContain(
        "volumen operativo",
      );
    });

    it("debe validar resúmenes agregados que incluyan el descargo legal obligatorio", () => {
      const validSummary: MetricAggregatedSummaryDto = {
        period: {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-30T23:59:59.999Z",
        },
        disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
        totals: {
          [MetricEventCode.ASSESSMENT_STARTED]: 50,
          [MetricEventCode.ASSESSMENT_COMPLETED]: 45,
        },
        byModule: {
          [MetricModuleCode.ASSESSMENT]: {
            totalEvents: 95,
            errors: 0,
            avgLatencyMs: 45,
          },
        },
        uniqueUsersCount: 42,
        generatedAt: new Date().toISOString(),
      };

      const result = validateMetricAggregatedSummary(validSummary);
      expect(result.success).toBe(true);
    });

    it("debe rechazar resúmenes agregados sin el descargo legal obligatorio", () => {
      const invalidSummary = {
        period: {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-30T23:59:59.999Z",
        },
        disclaimer: "Texto no legal",
        uniqueUsersCount: 10,
      };

      const result = validateMetricAggregatedSummary(invalidSummary);
      expect(result.success).toBe(false);
      expect(result.error).toContain("Ley N° 30947");
    });
  });

  describe("5. Filtro y validación de período de consulta (RF-ADMIN-03/CA-02, HU-ADMIN-03/CA-01)", () => {
    it("debe aceptar un rango de fechas válido donde startDate <= endDate", () => {
      const validFilter: MetricSummaryQueryDto = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-30T23:59:59.999Z",
        module: MetricModuleCode.SIMULATOR,
      };

      const result = validateMetricSummaryQuery(validFilter);
      expect(result.success).toBe(true);
      expect(result.data?.startDate).toBe("2026-11-01T00:00:00.000Z");
    });

    it("debe rechazar un rango donde startDate sea posterior a endDate", () => {
      const invalidFilter = {
        startDate: "2026-12-01T00:00:00.000Z",
        endDate: "2026-11-01T00:00:00.000Z",
      };

      const result = validateMetricSummaryQuery(invalidFilter);
      expect(result.success).toBe(false);
      expect(result.error).toContain("startDate no puede ser posterior a endDate");
    });

    it("debe rechazar formatos de fecha inválidos", () => {
      const invalidFilter = {
        startDate: "not-a-date",
        endDate: "2026-11-01",
      };

      const result = validateMetricSummaryQuery(invalidFilter);
      expect(result.success).toBe(false);
      expect(result.error).toContain("fechas en formato ISO válido");
    });
  });

  describe("6. Anonimización unidireccional del actor", () => {
    it("debe generar un hash determinista de 64 caracteres sin revelar el actor original", () => {
      const actorId = "usr-estudiante-1234";
      const hash1 = createAnonymizedActorHash(actorId);
      const hash2 = createAnonymizedActorHash(actorId);

      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
      expect(hash1).not.toContain(actorId);
    });

    it("debe generar hashes distintos para actores diferentes", () => {
      const hashA = createAnonymizedActorHash("usr-a");
      const hashB = createAnonymizedActorHash("usr-b");

      expect(hashA).not.toBe(hashB);
    });
  });

  describe("7. Tarea CM-ADM-002: Validación estricta de definición de métrica y campos extra (Spec S2)", () => {
    it("debe rechazar terminantemente campos extra o propiedades no reconocidas en el payload (S2: extra campos rechazados)", () => {
      const invalidPayload = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        source: MetricSourceCode.DIRECT,
        unauthorizedExtraField: "intento_de_inyeccion",
      };

      const result = validateRecordMetricEvent(invalidPayload);
      expect(result.success).toBe(false);
      expect(result.error).toContain("extra campos rechazados");
      expect(result.error).toContain("unauthorizedExtraField");
    });

    it("debe rechazar eventId con formato arbitrario que no siga la definición canónica de métrica (S2)", () => {
      const invalidPayload = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        eventId: "random-custom-id-12345",
      };

      const result = validateRecordMetricEvent(invalidPayload);
      expect(result.success).toBe(false);
      expect(result.error).toContain("definición de métrica canónica");
    });

    it("debe aceptar un eventId válido generado conforme a la definición canónica", () => {
      const validEventId = buildMetricEventId({
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        entityId: "res-guia-estres-01",
      });

      const validPayload = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        eventId: validEventId,
      };

      const result = validateRecordMetricEvent(validPayload);
      expect(result.success).toBe(true);
      expect(result.data?.eventId).toBe(validEventId);
    });

    it("debe deduplicar lecturas repetidas de un recurso para el mismo actor en la misma ventana horaria (S2)", () => {
      const actorHash = createAnonymizedActorHash("student-123");
      const entityId = "res-psicoeducacion-ansiedad";

      const id1 = buildMetricEventId({
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        entityId,
        actorHash,
      });

      const id2 = buildMetricEventId({
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        entityId,
        actorHash,
      });

      expect(id1).toBe(id2);
      expect(id1).toMatch(/^evt_[a-f0-9]{32}$/);
    });
  });
});
