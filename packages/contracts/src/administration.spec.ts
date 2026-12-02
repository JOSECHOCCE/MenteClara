import { describe, expect, it } from "vitest";
import { UserRole, AccountStatus } from "./index.js";
import {
  MetricEventCode,
  MetricModuleCode,
  MetricSourceCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  K_ANONYMITY_THRESHOLD,
  SUPPRESSED_DISPLAY_LABEL,
  RESIDUAL_PROTECTION_LABEL,
  ProhibitedMetricPayloadError,
  InvalidMetricPeriodError,
  assertSafeUsageMetricPayload,
  buildMetricEventId,
  createAnonymizedActorHash,
  validateRecordMetricEvent,
  validateMetricSummaryQuery,
  validateMetricAggregatedSummary,
  applyKAnonymitySuppression,
  computeSafePopulationDisplay,
  buildDashboardMetricsViewModel,
  assertDashboardExcludesIndividualDetail,
  sanitizeCsvCell,
  formatAggregatedMetricsToCsv,
  ALLOWED_METRIC_QUERY_KEYS,
  validateAdminAuditQuery,
  sanitizeAuditEventForAdmin,
  assertAdminAuditEventExcludesSecretsAndClinicalBody,
  DEFAULT_QR_TTL_MINUTES,
  ALLOWED_SYSTEM_SETTING_KEYS,
  ProhibitedSystemSettingError,
  SettingRevisionConflictError,
  DecP01ScopeDecisionRequiredError,
  InvalidSystemSettingValueError,
  validateSystemSettingKey,
  validateUpdateSystemSetting,
  assertNoClinicalOrSecretSetting,
  assertSettingUpdatePreservesExistingPasses,
  MissingClinicalAuthorizationEvidenceError,
  getOperationalQrPolicySummary,
  validateAssignRolePayload,
  assertAdminUserExcludesSecretsAndClinicalData,
  IncidentStatus,
  IncidentCategory,
  IncidentSeverity,
  IncidentHealthDataExposureError,
  InvalidIncidentTransitionError,
  MissingIncidentResolutionSummaryError,
  assertIncidentExcludesHealthAndSecrets,
  validateIncidentTransition,
  validateCreateIncidentPayload,
  validateUpdateIncidentPayload,
  UsabilityTaskCode,
  ParticipantsGateStatus,
  ProhibitedClinicalQuestionInUsabilityError,
  assertUsabilityExcludesClinicalQuestions,
  buildUsabilityEvaluationReport,
  type UsabilitySessionResult,
  type UsabilityEvaluationReportDto,
  type IncidentDto,
  type CreateIncidentDto,
  type UpdateIncidentDto,
  type RecordMetricEventDto,
  type MetricSummaryQueryDto,
  type MetricAggregatedSummaryDto,
  type DashboardMetricsViewModel,
  type AdminAuditQueryDto,
  type SanitizedAdminAuditEventDto,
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
      expect(NON_CLINICAL_POPULATION_DISCLAIMER).toContain("volumen operativo");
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
      expect(result.error).toContain(
        "startDate no puede ser posterior a endDate",
      );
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

  describe("8. Tarea CM-ADM-003: Privacidad k-anónima, umbral 9 vs 10 y protección residual (Spec S3)", () => {
    it("debe suprimir estrictamente grupos con 9 usuarios distintos (umbral < 10) (S3)", () => {
      const groups = [
        { key: "FAC_INGENIERIA", totalEvents: 15, uniqueUsersCount: 9 },
      ];

      const suppressed = applyKAnonymitySuppression(
        groups,
        50,
        K_ANONYMITY_THRESHOLD,
      );

      expect(suppressed).toHaveLength(1);
      expect(suppressed[0].suppressed).toBe(true);
      expect(suppressed[0].uniqueUsersCount).toBeNull();
      expect(suppressed[0].displayValue).toBe(SUPPRESSED_DISPLAY_LABEL);
      expect(suppressed[0].suppressionReason).toBe("PRIMARY_SMALL_GROUP");
    });

    it("debe permitir visibilidad normal para grupos con exactamente 10 usuarios distintos (S3)", () => {
      const groups = [
        { key: "FAC_CIENCIAS", totalEvents: 20, uniqueUsersCount: 10 },
        { key: "FAC_LETRAS", totalEvents: 30, uniqueUsersCount: 15 },
      ];

      const suppressed = applyKAnonymitySuppression(
        groups,
        25,
        K_ANONYMITY_THRESHOLD,
      );

      expect(suppressed[0].suppressed).toBe(false);
      expect(suppressed[0].uniqueUsersCount).toBe(10);
      expect(suppressed[0].displayValue).toBe(10);
      expect(suppressed[1].suppressed).toBe(false);
      expect(suppressed[1].uniqueUsersCount).toBe(15);
      expect(suppressed[1].displayValue).toBe(15);
    });

    it("debe aplicar supresión secundaria al total residual para impedir inferir un grupo pequeño por resta (S3)", () => {
      // Caso de prueba contra ataque por inferencia:
      // Total: 70 usuarios
      // Fac A: 50 usuarios (>= 10, visible)
      // Fac B: 15 usuarios (>= 10, pero es el menor visible)
      // Fac C: 5 usuarios (< 10, supresión primaria)
      // Si solo se suprime Fac C, el observador calcula 70 - 50 - 15 = 5 (reidentificación por diferencia).
      // Por ende, la regla S3 exige suprimir secundariamente Fac B como protección residual.
      const groups = [
        { key: "FAC_A", totalEvents: 60, uniqueUsersCount: 50 },
        { key: "FAC_B", totalEvents: 20, uniqueUsersCount: 15 },
        { key: "FAC_C", totalEvents: 8, uniqueUsersCount: 5 },
      ];

      const processed = applyKAnonymitySuppression(
        groups,
        70,
        K_ANONYMITY_THRESHOLD,
      );

      // Fac C suprimida primariamente
      const groupC = processed.find((g) => g.key === "FAC_C");
      expect(groupC?.suppressed).toBe(true);
      expect(groupC?.suppressionReason).toBe("PRIMARY_SMALL_GROUP");
      expect(groupC?.uniqueUsersCount).toBeNull();
      expect(groupC?.displayValue).toBe(SUPPRESSED_DISPLAY_LABEL);

      // Fac B suprimida complementariamente por protección residual
      const groupB = processed.find((g) => g.key === "FAC_B");
      expect(groupB?.suppressed).toBe(true);
      expect(groupB?.suppressionReason).toBe("RESIDUAL_DIFFERENCE_PROTECTION");
      expect(groupB?.uniqueUsersCount).toBeNull();
      expect(groupB?.displayValue).toBe(RESIDUAL_PROTECTION_LABEL);

      // Fac A se mantiene visible
      const groupA = processed.find((g) => g.key === "FAC_A");
      expect(groupA?.suppressed).toBe(false);
      expect(groupA?.uniqueUsersCount).toBe(50);
    });

    it("debe suprimir todos los desgloses si la población total bajo el filtro es < 10 (S3: no inferir un usuario mediante filtros)", () => {
      // Escenario: Administrador filtra por medicina + sede huanta, resultando en solo 6 usuarios totales
      const groups = [
        { key: "CICLO_1", totalEvents: 3, uniqueUsersCount: 3 },
        { key: "CICLO_2", totalEvents: 3, uniqueUsersCount: 3 },
      ];

      const processed = applyKAnonymitySuppression(
        groups,
        6,
        K_ANONYMITY_THRESHOLD,
      );

      expect(processed[0].suppressed).toBe(true);
      expect(processed[1].suppressed).toBe(true);

      const popDisplay = computeSafePopulationDisplay(6, K_ANONYMITY_THRESHOLD);
      expect(popDisplay.isSuppressed).toBe(true);
      expect(popDisplay.count).toBeNull();
      expect(popDisplay.displayValue).toBe(SUPPRESSED_DISPLAY_LABEL);
    });

    it("debe validar un resumen agregado suprimido con disclaimer de la Ley N° 30947", () => {
      const summary: MetricAggregatedSummaryDto = {
        period: {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-03T23:59:59.999Z",
        },
        disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
        isSuppressed: true,
        uniqueUsersCount: null,
        displayUsersCount: SUPPRESSED_DISPLAY_LABEL,
        totals: { [MetricEventCode.SIMULATOR_ACCESSED]: 5 },
        byModule: {
          [MetricModuleCode.SIMULATOR]: { totalEvents: 5, errors: 0 },
        },
        byFaculty: [
          {
            key: "FAC_ING",
            totalEvents: 5,
            uniqueUsersCount: null,
            suppressed: true,
            displayValue: SUPPRESSED_DISPLAY_LABEL,
            suppressionReason: "PRIMARY_SMALL_GROUP",
          },
        ],
        generatedAt: new Date().toISOString(),
      };

      const result = validateMetricAggregatedSummary(summary);
      expect(result.success).toBe(true);
      expect(result.data?.isSuppressed).toBe(true);
    });
  });

  describe("9. Tarea CM-ADM-004: Dashboard agregado, garantía de grupos ocultos no-cero y exclusión de detalle individual (Spec S4)", () => {
    const baseSummary: MetricAggregatedSummaryDto = {
      period: {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      },
      disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
      isSuppressed: false,
      uniqueUsersCount: 150,
      displayUsersCount: 150,
      totals: {
        [MetricEventCode.ASSESSMENT_STARTED]: 40,
        [MetricEventCode.ASSESSMENT_COMPLETED]: 35,
        [MetricEventCode.SIMULATOR_ACCESSED]: 25,
        [MetricEventCode.RESOURCE_ACCESSED]: 60,
        [MetricEventCode.QR_PASS_GENERATED]: 20,
        [MetricEventCode.QR_PASS_CONSULTED]: 18,
        [MetricEventCode.QR_PASS_ATTENDED]: 15,
        [MetricEventCode.COPILOT_INTERACTION_RECORDED]: 80,
      },
      byModule: {
        [MetricModuleCode.ASSESSMENT]: {
          totalEvents: 75,
          errors: 0,
          avgLatencyMs: 120,
        },
        [MetricModuleCode.SIMULATOR]: {
          totalEvents: 25,
          errors: 1,
          avgLatencyMs: 250,
        },
        [MetricModuleCode.LIBRARY]: {
          totalEvents: 60,
          errors: 0,
          avgLatencyMs: 45,
        },
        [MetricModuleCode.PREPARATION]: {
          totalEvents: 10,
          errors: 0,
          avgLatencyMs: 80,
        },
        [MetricModuleCode.QR]: { totalEvents: 53, errors: 0, avgLatencyMs: 15 },
        [MetricModuleCode.COPILOT]: {
          totalEvents: 80,
          errors: 2,
          avgLatencyMs: 850,
        },
        [MetricModuleCode.SYSTEM]: { totalEvents: 0, errors: 0 },
      },
      byFaculty: [
        {
          key: "FAC_INGENIERIA",
          totalEvents: 80,
          uniqueUsersCount: 90,
          suppressed: false,
          displayValue: 90,
        },
        {
          key: "FAC_MEDICINA",
          totalEvents: 30,
          uniqueUsersCount: 35,
          suppressed: false,
          displayValue: 35,
        },
        {
          key: "FAC_EDUCACION",
          totalEvents: 15,
          uniqueUsersCount: 18,
          suppressed: true,
          displayValue: RESIDUAL_PROTECTION_LABEL,
          suppressionReason: "RESIDUAL_DIFFERENCE_PROTECTION",
        },
        {
          key: "FAC_ARQUITECTURA",
          totalEvents: 6,
          uniqueUsersCount: null,
          suppressed: true,
          displayValue: SUPPRESSED_DISPLAY_LABEL,
          suppressionReason: "PRIMARY_SMALL_GROUP",
        },
      ],
      byCampus: [
        {
          key: "CAMPUS_CENTRAL",
          totalEvents: 120,
          uniqueUsersCount: 140,
          suppressed: false,
          displayValue: 140,
        },
        {
          key: "CAMPUS_FILIAL_SUR",
          totalEvents: 8,
          uniqueUsersCount: null,
          suppressed: true,
          displayValue: SUPPRESSED_DISPLAY_LABEL,
          suppressionReason: "PRIMARY_SMALL_GROUP",
        },
      ],
      generatedAt: "2026-11-03T23:00:00.000Z",
    };

    it("UI reproduce payload agregado fielmente en tarjetas y módulos (S4)", () => {
      const vm = buildDashboardMetricsViewModel(baseSummary);

      expect(vm.cards.totalUsers.value).toBe(150);
      expect(vm.cards.totalUsers.isSuppressed).toBe(false);
      expect(vm.cards.assessmentsStarted.value).toBe(40);
      expect(vm.cards.assessmentsCompleted.value).toBe(35);
      expect(vm.cards.simulatorSessions.value).toBe(25);
      expect(vm.cards.resourcesConsulted.value).toBe(60);
      expect(vm.cards.qrPassesGenerated.value).toBe(20);
      expect(vm.cards.qrPassesConsulted.value).toBe(18);
      expect(vm.cards.qrPassesAttended.value).toBe(15);
      expect(vm.cards.copilotInteractions.value).toBe(80);

      // Verificación de observabilidad de módulos
      const copilotMod = vm.modulesObservability.find(
        (m) => m.module === MetricModuleCode.COPILOT,
      );
      expect(copilotMod).toBeDefined();
      expect(copilotMod?.totalEvents).toBe(80);
      expect(copilotMod?.errors).toBe(2);
      expect(copilotMod?.avgLatencyMs).toBe("850 ms");

      // Verificación de disclaimer legal
      expect(vm.legalDisclaimer).toContain("Ley N° 30947");
      expect(vm.kAnonymityNotice).toContain("menos de 10 usuarios distintos");
    });

    it("garantiza que los grupos ocultos NO se vuelven cero bajo ninguna circunstancia (S4)", () => {
      const vm = buildDashboardMetricsViewModel(baseSummary);

      const suppressedFaculties = vm.demographics.faculties.filter(
        (f) => f.isSuppressed,
      );
      expect(suppressedFaculties.length).toBeGreaterThanOrEqual(2);

      for (const fac of suppressedFaculties) {
        // Regla estricta S4: un grupo oculto JAMÁS debe mostrarse como 0 ni "0", pues falsearía la presencia institucional
        expect(fac.displayValue).not.toBe(0);
        expect(fac.displayValue).not.toBe("0");
        expect([SUPPRESSED_DISPLAY_LABEL, RESIDUAL_PROTECTION_LABEL]).toContain(
          fac.displayValue,
        );
      }

      const suppressedCampuses = vm.demographics.campuses.filter(
        (c) => c.isSuppressed,
      );
      expect(suppressedCampuses.length).toBeGreaterThanOrEqual(1);

      for (const camp of suppressedCampuses) {
        expect(camp.displayValue).not.toBe(0);
        expect(camp.displayValue).not.toBe("0");
        expect([SUPPRESSED_DISPLAY_LABEL, RESIDUAL_PROTECTION_LABEL]).toContain(
          camp.displayValue,
        );
      }
    });

    it("admin no obtiene detalle individual y el validador rechaza cualquier intrusión de PII o datos clínicos (S4)", () => {
      const vm = buildDashboardMetricsViewModel(baseSummary);

      // El view-model legítimo pasa sin lanzar excepciones
      expect(() => assertDashboardExcludesIndividualDetail(vm)).not.toThrow();

      // Si por error se intentara colar un ID de estudiante, correo, o puntaje clínico
      const taintedVm1 = { ...vm, studentId: "usr_student_xyz123" };
      expect(() => assertDashboardExcludesIndividualDetail(taintedVm1)).toThrow(
        /Propiedad prohibida/,
      );

      const taintedVm2 = { ...vm, email: "alumno@universidad.edu.pe" };
      expect(() => assertDashboardExcludesIndividualDetail(taintedVm2)).toThrow(
        /Propiedad prohibida/,
      );

      const taintedVm3 = { ...vm, phq9Score: 18 };
      expect(() => assertDashboardExcludesIndividualDetail(taintedVm3)).toThrow(
        /Propiedad prohibida/,
      );

      const taintedVm4 = { ...vm, clinicalDiagnosis: "Depresión moderada" };
      expect(() => assertDashboardExcludesIndividualDetail(taintedVm4)).toThrow(
        /Propiedad prohibida/,
      );
    });
  });

  describe("10. Tarea CM-ADM-005: Exportación CSV segura, sanitización contra inyección y equivalencia al panel (Spec S5)", () => {
    const testSummary: MetricAggregatedSummaryDto = {
      period: {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      },
      disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
      isSuppressed: false,
      uniqueUsersCount: 150,
      displayUsersCount: 150,
      totals: {
        [MetricEventCode.ASSESSMENT_STARTED]: 40,
        [MetricEventCode.ASSESSMENT_COMPLETED]: 35,
        [MetricEventCode.SIMULATOR_ACCESSED]: 25,
        [MetricEventCode.RESOURCE_ACCESSED]: 60,
        [MetricEventCode.QR_PASS_GENERATED]: 20,
        [MetricEventCode.QR_PASS_CONSULTED]: 18,
        [MetricEventCode.QR_PASS_ATTENDED]: 15,
        [MetricEventCode.COPILOT_INTERACTION_RECORDED]: 80,
      },
      byModule: {
        [MetricModuleCode.ASSESSMENT]: {
          totalEvents: 75,
          errors: 0,
          avgLatencyMs: 120,
        },
        [MetricModuleCode.SIMULATOR]: {
          totalEvents: 25,
          errors: 1,
          avgLatencyMs: 250,
        },
        [MetricModuleCode.LIBRARY]: {
          totalEvents: 60,
          errors: 0,
          avgLatencyMs: 45,
        },
        [MetricModuleCode.COPILOT]: {
          totalEvents: 80,
          errors: 2,
          avgLatencyMs: 850,
        },
      },
      byFaculty: [
        {
          key: "FAC_INGENIERIA",
          totalEvents: 80,
          uniqueUsersCount: 90,
          suppressed: false,
          displayValue: 90,
        },
        {
          key: "FAC_EDUCACION",
          totalEvents: 15,
          uniqueUsersCount: 18,
          suppressed: true,
          displayValue: RESIDUAL_PROTECTION_LABEL,
          suppressionReason: "RESIDUAL_DIFFERENCE_PROTECTION",
        },
        {
          key: "FAC_ARQUITECTURA",
          totalEvents: 6,
          uniqueUsersCount: null,
          suppressed: true,
          displayValue: SUPPRESSED_DISPLAY_LABEL,
          suppressionReason: "PRIMARY_SMALL_GROUP",
        },
      ],
      byCampus: [
        {
          key: "CAMPUS_CENTRAL",
          totalEvents: 120,
          uniqueUsersCount: 140,
          suppressed: false,
          displayValue: 140,
        },
        {
          key: "CAMPUS_FILIAL_SUR",
          totalEvents: 8,
          uniqueUsersCount: null,
          suppressed: true,
          displayValue: SUPPRESSED_DISPLAY_LABEL,
          suppressionReason: "PRIMARY_SMALL_GROUP",
        },
      ],
      generatedAt: "2026-11-03T23:00:00.000Z",
    };

    it("sanitizeCsvCell debe neutralizar fórmulas de inyección anteponiendo comilla simple (=, +, -, @, %, tab, cr) (S5)", () => {
      // Fórmulas comunes de explotación en CSV
      expect(sanitizeCsvCell("=cmd|'/C calc'!A0")).toBe("'=cmd|'/C calc'!A0");
      expect(sanitizeCsvCell("=SUM(A1, B1)")).toBe('"\'=SUM(A1, B1)"');
      expect(sanitizeCsvCell("+1+2")).toBe("'+1+2");
      expect(sanitizeCsvCell("-5")).toBe("'-5");
      expect(sanitizeCsvCell("@SUM(A1:A10)")).toBe("'@SUM(A1:A10)");
      expect(sanitizeCsvCell("%SYSTEMROOT%")).toBe("'%SYSTEMROOT%");
      expect(sanitizeCsvCell("\tmalicious_tab")).toBe("'\tmalicious_tab");

      // Valores normales sin fórmula
      expect(sanitizeCsvCell("FAC_INGENIERIA")).toBe("FAC_INGENIERIA");
      expect(sanitizeCsvCell(150)).toBe("150");
      expect(sanitizeCsvCell('Texto con, coma y "comillas"')).toBe(
        '"Texto con, coma y ""comillas"""',
      );
    });

    it("formatAggregatedMetricsToCsv debe producir un CSV equivalente al panel permitido con esquema estable (S5)", () => {
      const csv = formatAggregatedMetricsToCsv(testSummary);

      // Verificación de secciones del esquema estable
      expect(csv).toContain(
        "# REPORTE DE METRICAS OPERATIVAS Y AGREGADAS - CAMPUSMENTE",
      );
      expect(csv).toContain("--- RESUMEN EJECUTIVO ---");
      expect(csv).toContain(
        "Periodo Inicio,Periodo Fin,Usuarios Unicos Estimados,Poblacion Suprimida",
      );
      expect(csv).toContain(
        "2026-11-01T00:00:00.000Z,2026-11-03T23:59:59.999Z,150,NO",
      );

      // Totales por evento
      expect(csv).toContain("--- TOTALES POR EVENTO OPERATIVO ---");
      expect(csv).toContain("ASSESSMENT_STARTED,40");
      expect(csv).toContain("COPILOT_INTERACTION_RECORDED,80");

      // Observabilidad de módulos
      expect(csv).toContain("--- OBSERVABILIDAD DE MODULOS ---");
      expect(csv).toContain(
        "Modulo,Total Eventos,Errores,Latencia Promedio (ms)",
      );
      expect(csv).toContain("COPILOT,80,2,850");

      // Cláusula legal obligatoria Ley N° 30947
      expect(csv).toContain("Ley N° 30947");
    });

    it("formatAggregatedMetricsToCsv garantiza que los grupos ocultos conservan las etiquetas < 10 y PROTEGIDO_RESIDUAL y jamás se vuelven 0 (S5)", () => {
      const csv = formatAggregatedMetricsToCsv(testSummary);

      // Facultad con supresión primaria
      expect(csv).toContain("FAC_ARQUITECTURA,< 10,SI,PRIMARY_SMALL_GROUP");
      expect(csv).not.toContain("FAC_ARQUITECTURA,0");
      expect(csv).not.toContain('FAC_ARQUITECTURA,"0"');

      // Facultad con protección residual
      expect(csv).toContain(
        "FAC_EDUCACION,PROTEGIDO_RESIDUAL,SI,RESIDUAL_DIFFERENCE_PROTECTION",
      );
      expect(csv).not.toContain("FAC_EDUCACION,0");

      // Sede con supresión primaria
      expect(csv).toContain("CAMPUS_FILIAL_SUR,< 10,SI,PRIMARY_SMALL_GROUP");
    });

    it("formatAggregatedMetricsToCsv no incluye identificadores personales ni textos libres y rechaza payloads impuros (S5)", () => {
      const csv = formatAggregatedMetricsToCsv(testSummary);

      // El CSV generado no contiene ninguna columna ni dato individual
      expect(csv).not.toContain("studentId");
      expect(csv).not.toContain("email");
      expect(csv).not.toContain("fullName");
      expect(csv).not.toContain("phq9Score");
      expect(csv).not.toContain("diagnosis");

      // Si el payload contiene propiedades no autorizadas, debe ser rechazado
      const taintedSummary = {
        ...testSummary,
        studentId: "student-12345",
      };
      expect(() => formatAggregatedMetricsToCsv(taintedSummary as any)).toThrow(
        /Propiedad prohibida/,
      );
    });
  });

  describe("11. Tarea CM-ADM-006: Filtros fuera de catálogo rechazados y preservación de grupos suprimidos en descarga (Spec S6)", () => {
    const validBaseFilter = {
      startDate: "2026-11-01T00:00:00.000Z",
      endDate: "2026-11-03T23:59:59.999Z",
    };

    it("validateMetricSummaryQuery debe rechazar terminantemente filtros que no pertenezcan al catálogo permitido (S6)", () => {
      // Intento de inyectar filtros ajenos o de diagnóstico clínico
      const tainted1 = { ...validBaseFilter, diagnosticCategory: "DEPRESSION" };
      const res1 = validateMetricSummaryQuery(tainted1);
      expect(res1.success).toBe(false);
      expect(res1.error).toContain(
        "Filtro fuera de catálogo no permitido: 'diagnosticCategory' (S6).",
      );

      const tainted2 = { ...validBaseFilter, studentId: "usr_12345" };
      const res2 = validateMetricSummaryQuery(tainted2);
      expect(res2.success).toBe(false);
      expect(res2.error).toContain(
        "Filtro fuera de catálogo no permitido: 'studentId' (S6).",
      );

      const tainted3 = { ...validBaseFilter, extraParam: "malicious" };
      const res3 = validateMetricSummaryQuery(tainted3);
      expect(res3.success).toBe(false);
      expect(res3.error).toContain(
        "Filtro fuera de catálogo no permitido: 'extraParam' (S6).",
      );
    });

    it("validateMetricSummaryQuery debe rechazar módulos no autorizados o fuera de catálogo (S6)", () => {
      const invalidModuleFilter = {
        ...validBaseFilter,
        module: "PSYCHOLOGICAL_EVALUATIONS_UNAUTHORIZED",
      };
      const res = validateMetricSummaryQuery(invalidModuleFilter);
      expect(res.success).toBe(false);
      expect(res.error).toContain(
        "Módulo fuera de catálogo: 'PSYCHOLOGICAL_EVALUATIONS_UNAUTHORIZED' (S6).",
      );
    });

    it("validateMetricSummaryQuery debe rechazar códigos de facultad o sedes inválidos o con caracteres peligrosos (S6)", () => {
      // Facultad inválida o con inyección de código
      const invalidFaculty = {
        ...validBaseFilter,
        facultyCode: "!!!DROP TABLE",
      };
      const res1 = validateMetricSummaryQuery(invalidFaculty);
      expect(res1.success).toBe(false);
      expect(res1.error).toContain(
        "Código de facultad fuera de catálogo o inválido",
      );

      // Sede inválida
      const invalidCampus = { ...validBaseFilter, campus: "???<script>" };
      const res2 = validateMetricSummaryQuery(invalidCampus);
      expect(res2.success).toBe(false);
      expect(res2.error).toContain("Sede/campus fuera de catálogo o inválido");

      // Formato no soportado
      const invalidFormat = { ...validBaseFilter, format: "xml" };
      const res3 = validateMetricSummaryQuery(invalidFormat);
      expect(res3.success).toBe(false);
      expect(res3.error).toContain(
        "Formato de exportación no soportado: 'xml'",
      );
    });

    it("validateMetricSummaryQuery debe aceptar filtros válidos combinados del catálogo (S6)", () => {
      const validCompleteFilter = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
        module: MetricModuleCode.SIMULATOR,
        facultyCode: "FAC_INGENIERIA",
        campus: "CAMPUS_CENTRAL",
        format: "csv",
      };

      const res = validateMetricSummaryQuery(validCompleteFilter);
      expect(res.success).toBe(true);
      expect(res.data?.module).toBe(MetricModuleCode.SIMULATOR);
      expect(res.data?.facultyCode).toBe("FAC_INGENIERIA");
      expect(res.data?.campus).toBe("CAMPUS_CENTRAL");
      expect(res.data?.format).toBe("csv");
    });

    it("formatAggregatedMetricsToCsv incluye mensaje accesible cuando no hay registros para el período o filtros (S6)", () => {
      const emptySummary: MetricAggregatedSummaryDto = {
        period: {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-03T23:59:59.999Z",
        },
        disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
        isSuppressed: false,
        uniqueUsersCount: 0,
        displayUsersCount: 0,
        totals: {},
        byModule: {},
        byFaculty: [],
        byCampus: [],
        generatedAt: "2026-11-04T00:00:00.000Z",
      };

      const csv = formatAggregatedMetricsToCsv(emptySummary);

      expect(csv).toContain(
        "# Mensaje: Sin registros operativos para el período o filtros seleccionados.",
      );
      expect(csv).toContain("Sin datos en el período o filtro,N/D,NO,");
      expect(csv).toContain(
        "Periodo Inicio,Periodo Fin,Usuarios Unicos Estimados,Poblacion Suprimida",
      );
      expect(csv).toContain(
        "2026-11-01T00:00:00.000Z,2026-11-03T23:59:59.999Z,0,NO",
      );
      expect(csv).toContain("Ley N° 30947");
    });

    it("formatAggregatedMetricsToCsv conserva estrictamente grupos suprimidos al filtrar cohortes pequeñas (S6)", () => {
      const filteredNarrowSummary: MetricAggregatedSummaryDto = {
        period: {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-03T23:59:59.999Z",
        },
        disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
        isSuppressed: true,
        uniqueUsersCount: null,
        displayUsersCount: SUPPRESSED_DISPLAY_LABEL,
        totals: {
          [MetricEventCode.SIMULATOR_ACCESSED]: 4,
        },
        byModule: {
          [MetricModuleCode.SIMULATOR]: { totalEvents: 4, errors: 0 },
        },
        byFaculty: [
          {
            key: "FAC_ARQUITECTURA",
            totalEvents: 4,
            uniqueUsersCount: null,
            suppressed: true,
            displayValue: SUPPRESSED_DISPLAY_LABEL,
            suppressionReason: "PRIMARY_SMALL_GROUP",
          },
        ],
        generatedAt: "2026-11-04T00:00:00.000Z",
      };

      const csv = formatAggregatedMetricsToCsv(filteredNarrowSummary);

      // Grupos suprimidos se conservan fielmente en la exportación CSV
      expect(csv).toContain("FAC_ARQUITECTURA,< 10,SI,PRIMARY_SMALL_GROUP");
      expect(csv).toContain(
        "2026-11-01T00:00:00.000Z,2026-11-03T23:59:59.999Z,< 10,SI",
      );
      expect(csv).not.toContain("FAC_ARQUITECTURA,0");
      expect(csv).not.toContain("FAC_ARQUITECTURA,4");
    });
  });

  describe("12. Tarea CM-ADM-007: Auditoría administrativa sin datos clínicos individuales ni secretos (Spec S7)", () => {
    it("validateAdminAuditQuery debe rechazar filtros extra o fuera de catálogo (S7: query ajena no filtra identidad excesiva)", () => {
      // Intento de inyectar filtros no autorizados para extraer identidad excesiva
      const tainted1 = {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
        studentDni: "77665544",
      };
      const res1 = validateAdminAuditQuery(tainted1);
      expect(res1.success).toBe(false);
      expect(res1.error).toContain(
        "Filtro de auditoría no permitido: 'studentDni' (S7).",
      );

      const tainted2 = {
        action: "PREPARATION_SHEET_CREATED",
        clinicalDiagnosis: "ansiedad",
      };
      const res2 = validateAdminAuditQuery(tainted2);
      expect(res2.success).toBe(false);
      expect(res2.error).toContain(
        "Filtro de auditoría no permitido: 'clinicalDiagnosis' (S7).",
      );

      // Validación de rango de fechas
      const invalidDates = {
        startDate: "2026-12-01T00:00:00.000Z",
        endDate: "2026-11-01T00:00:00.000Z",
      };
      const resDates = validateAdminAuditQuery(invalidDates);
      expect(resDates.success).toBe(false);
      expect(resDates.error).toContain(
        "startDate no puede ser posterior a endDate.",
      );

      // Validación de límites de paginación
      const invalidLimit = { limit: 500 };
      const resLimit = validateAdminAuditQuery(invalidLimit);
      expect(resLimit.success).toBe(false);
      expect(resLimit.error).toContain(
        "El límite de registros debe ser un entero entre 1 y 100.",
      );
    });

    it("validateAdminAuditQuery debe aceptar consultas con filtros legítimos y paginación por defecto (S7)", () => {
      const validQuery = {
        action: "PREPARATION_SHEET_CREATED",
        entityType: "PREPARATION_SHEET",
        outcome: "SUCCESS",
        page: 2,
        limit: 15,
      };

      const res = validateAdminAuditQuery(validQuery);
      expect(res.success).toBe(true);
      expect(res.data?.action).toBe("PREPARATION_SHEET_CREATED");
      expect(res.data?.page).toBe(2);
      expect(res.data?.limit).toBe(15);
    });

    it("sanitizeAuditEventForAdmin garantiza que el admin no ve el cuerpo de la ficha ni datos clínicos (S7)", () => {
      const rawEvent = {
        id: "evt-audit-101",
        action: "PREPARATION_SHEET_CREATED",
        entityType: "PREPARATION_SHEET",
        entityId: "sheet-uuid-999",
        actorId: "usr_student_123",
        actorRole: "STUDENT",
        outcome: "SUCCESS",
        metadata: {
          sheetId: "sheet-uuid-999",
          status: "CREATED",
          topics: ["ansiedad", "estrés académico"],
          concerns: "Tengo mucho miedo de reprobar el examen final",
          clinicalNotes: "Observación psicológica confidencial",
          answers: [1, 2, 3],
          phq9: { score: 14, severity: "moderada" },
        },
        createdAt: new Date("2026-11-03T10:00:00.000Z"),
      };

      const sanitized = sanitizeAuditEventForAdmin(rawEvent);

      // Verificación de datos operativos preservados
      expect(sanitized.id).toBe("evt-audit-101");
      expect(sanitized.action).toBe("PREPARATION_SHEET_CREATED");
      expect(sanitized.entityType).toBe("PREPARATION_SHEET");
      expect(sanitized.entityId).toBe("sheet-uuid-999");
      expect(sanitized.metadata?.sheetId).toBe("sheet-uuid-999");
      expect(sanitized.metadata?.status).toBe("CREATED");

      // Regla S7: Admin NO ve cuerpo de ficha ni datos clínicos
      expect(sanitized.metadata?.topics).toBeUndefined();
      expect(sanitized.metadata?.concerns).toBeUndefined();
      expect(sanitized.metadata?.clinicalNotes).toBeUndefined();
      expect(sanitized.metadata?.answers).toBeUndefined();
      expect(sanitized.metadata?.phq9).toBeUndefined();

      // Pasa la aserción estricta sin lanzar errores
      expect(() =>
        assertAdminAuditEventExcludesSecretsAndClinicalBody(sanitized),
      ).not.toThrow();
    });

    it("sanitizeAuditEventForAdmin garantiza salida sin secretos (S7: salida sin secretos)", () => {
      const rawEvent = {
        id: "evt-audit-102",
        action: "AUTH_LOGIN_SUCCESS",
        entityType: "SESSION",
        entityId: "sess-uuid-555",
        actorId: "usr_admin_1",
        actorRole: "ADMIN",
        outcome: "SUCCESS",
        metadata: {
          requestId: "req-xyz-789",
          ipHash: "ip_hash_abc123",
          token: "jwt.secret.token.here",
          passwordHash:
            "$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW",
          apiKey: "secret_api_key_456",
          jwt: "bearer_token",
          otp: "123456",
          salt: "random_salt_value",
        },
        createdAt: new Date("2026-11-03T11:00:00.000Z"),
      };

      const sanitized = sanitizeAuditEventForAdmin(rawEvent);

      // Metadatos operacionales legítimos preservados
      expect(sanitized.metadata?.requestId).toBe("req-xyz-789");
      expect(sanitized.metadata?.ipHash).toBe("ip_hash_abc123");

      // Regla S7: Salida SIN secretos
      expect(sanitized.metadata?.token).toBeUndefined();
      expect(sanitized.metadata?.passwordHash).toBeUndefined();
      expect(sanitized.metadata?.apiKey).toBeUndefined();
      expect(sanitized.metadata?.jwt).toBeUndefined();
      expect(sanitized.metadata?.otp).toBeUndefined();
      expect(sanitized.metadata?.salt).toBeUndefined();

      // Pasa la aserción estricta
      expect(() =>
        assertAdminAuditEventExcludesSecretsAndClinicalBody(sanitized),
      ).not.toThrow();
    });

    it("assertAdminAuditEventExcludesSecretsAndClinicalBody rechaza intrusión de secretos o texto clínico (S7)", () => {
      const taintedSecret = {
        id: "evt-1",
        action: "LOGIN",
        entityType: "USER",
        entityId: "1",
        actorId: "1",
        actorRole: "ADMIN",
        outcome: "SUCCESS",
        metadata: { token: "leak" },
        createdAt: new Date().toISOString(),
      };
      expect(() =>
        assertAdminAuditEventExcludesSecretsAndClinicalBody(taintedSecret),
      ).toThrow(/Secreto detectado en evento de auditoría/);

      const taintedClinical = {
        id: "evt-2",
        action: "SHEET",
        entityType: "PREPARATION_SHEET",
        entityId: "1",
        actorId: "1",
        actorRole: "STUDENT",
        outcome: "SUCCESS",
        metadata: { clinicalNotes: "diagnóstico reservado" },
        createdAt: new Date().toISOString(),
      };
      expect(() =>
        assertAdminAuditEventExcludesSecretsAndClinicalBody(taintedClinical),
      ).toThrow(/Cuerpo clínico o dato personal detectado en auditoría/);
    });
  });

  describe("13. Configuración no clínica, concurrencia (CAS) y TTL de pases QR (CM-ADM-008 / S8 / RF-ADMIN-02, RF-ADMIN-06, DEC-P01)", () => {
    describe("13.1 Lista blanca de claves y prohibición clínica/secretos (RF-ADMIN-02/CA-01, HU-ADMIN-02/CA-02, S8)", () => {
      it("acepta claves legítimas de configuración operativa en la lista blanca", () => {
        expect(validateSystemSettingKey("qr.ttl_minutes")).toBe(
          "qr.ttl_minutes",
        );
        expect(validateSystemSettingKey("metrics.k_anonymity_threshold")).toBe(
          "metrics.k_anonymity_threshold",
        );
        expect(validateSystemSettingKey("session.timeout_minutes")).toBe(
          "session.timeout_minutes",
        );
        expect(validateSystemSettingKey("observability.log_level")).toBe(
          "observability.log_level",
        );
        expect(validateSystemSettingKey("notifications.email_enabled")).toBe(
          "notifications.email_enabled",
        );
        expect(validateSystemSettingKey("system.maintenance_mode")).toBe(
          "system.maintenance_mode",
        );
      });

      it("rechaza claves clínicas con ProhibitedSystemSettingError (RF-ADMIN-02/CA-01, HU-ADMIN-02/CA-02)", () => {
        expect(() => validateSystemSettingKey("phq9_threshold")).toThrow(
          ProhibitedSystemSettingError,
        );
        expect(() => validateSystemSettingKey("phq9_threshold")).toThrow(
          /umbrales clínicos/i,
        );

        expect(() => validateSystemSettingKey("gad7_cutoff")).toThrow(
          ProhibitedSystemSettingError,
        );
        expect(() => validateSystemSettingKey("crisis_contacts")).toThrow(
          ProhibitedSystemSettingError,
        );
        expect(() => validateSystemSettingKey("clinical_triage_rules")).toThrow(
          ProhibitedSystemSettingError,
        );
      });

      it("rechaza claves de secretos técnicos con ProhibitedSystemSettingError", () => {
        expect(() => validateSystemSettingKey("jwt_secret")).toThrow(
          ProhibitedSystemSettingError,
        );
        expect(() => validateSystemSettingKey("db_password")).toThrow(
          ProhibitedSystemSettingError,
        );
        expect(() => validateSystemSettingKey("api_key")).toThrow(
          ProhibitedSystemSettingError,
        );
        expect(() => validateSystemSettingKey("encryption_token")).toThrow(
          ProhibitedSystemSettingError,
        );
      });

      it("rechaza claves fuera de catálogo", () => {
        expect(() => validateSystemSettingKey("random_setting_key")).toThrow(
          ProhibitedSystemSettingError,
        );
        expect(() => validateSystemSettingKey("random_setting_key")).toThrow(
          /fuera de catálogo/i,
        );
      });

      it("assertNoClinicalOrSecretSetting detecta y rechaza valores con datos clínicos o secretos", () => {
        expect(() =>
          assertNoClinicalOrSecretSetting("qr.ttl_minutes", {
            ttlMinutes: 10080,
            jwtToken: "secret123",
          }),
        ).toThrow(ProhibitedSystemSettingError);

        expect(() =>
          assertNoClinicalOrSecretSetting("qr.ttl_minutes", {
            ttlMinutes: 10080,
            phqScore: 15,
          }),
        ).toThrow(ProhibitedSystemSettingError);

        expect(() =>
          assertNoClinicalOrSecretSetting("qr.ttl_minutes", {
            ttlMinutes: 10080,
          }),
        ).not.toThrow();
      });
    });

    describe("13.2 Validación de TTL de pases QR y compuerta DEC-P01 (Spec S8 / RF-ADMIN-06/CA-01, DEC-P01)", () => {
      it("fija DEFAULT_QR_TTL_MINUTES en exactamente 10080 minutos (7 días)", () => {
        expect(DEFAULT_QR_TTL_MINUTES).toBe(10080);
      });

      it("acepta TTL canónico de 10080 minutos sin requerir decisión de alcance", () => {
        const payload = {
          expectedRevision: 1,
          value: { ttlMinutes: 10080 },
        };

        const validated = validateUpdateSystemSetting(
          "qr.ttl_minutes",
          payload,
        );
        expect(validated.expectedRevision).toBe(1);
        expect(validated.value).toEqual({ ttlMinutes: 10080 });
        expect(validated.explicitScopeDecision).toBeUndefined();
      });

      it("acepta TTL canónico pasado como número directo", () => {
        const payload = {
          expectedRevision: 2,
          value: 10080,
        };

        const validated = validateUpdateSystemSetting(
          "qr.ttl_minutes",
          payload,
        );
        expect(validated.expectedRevision).toBe(2);
        expect(validated.value).toBe(10080);
      });

      it("rechaza TTL distinto de 10080 sin decisión de alcance explícita (Spec S8 / DEC-P01)", () => {
        const payloadWithoutDecision = {
          expectedRevision: 1,
          value: { ttlMinutes: 1440 }, // 1 día en lugar de 7
        };

        expect(() =>
          validateUpdateSystemSetting("qr.ttl_minutes", payloadWithoutDecision),
        ).toThrow(DecP01ScopeDecisionRequiredError);
        expect(() =>
          validateUpdateSystemSetting("qr.ttl_minutes", payloadWithoutDecision),
        ).toThrow(
          /TTL distinto de 10080 minutos \(7 días\) no aplica sin decisión de alcance explícita/i,
        );
      });

      it("acepta TTL distinto de 10080 si se proporciona explicitScopeDecision formal (DEC-P01)", () => {
        const payloadWithDecision = {
          expectedRevision: 1,
          value: { ttlMinutes: 4320 }, // 3 días
          explicitScopeDecision:
            "DEC-P01: Aprobado por Comité Directivo para Piloto Fase 1",
        };

        const validated = validateUpdateSystemSetting(
          "qr.ttl_minutes",
          payloadWithDecision,
        );
        expect(validated.expectedRevision).toBe(1);
        expect(validated.explicitScopeDecision).toBe(
          "DEC-P01: Aprobado por Comité Directivo para Piloto Fase 1",
        );
      });

      it("rechaza TTL fuera del rango permitido (60 min a 43200 min)", () => {
        expect(() =>
          validateUpdateSystemSetting("qr.ttl_minutes", {
            expectedRevision: 1,
            value: { ttlMinutes: 10 }, // Menos de 1 hora
            explicitScopeDecision: "DEC-P01: Decisión",
          }),
        ).toThrow(InvalidSystemSettingValueError);

        expect(() =>
          validateUpdateSystemSetting("qr.ttl_minutes", {
            expectedRevision: 1,
            value: { ttlMinutes: 100000 }, // Más de 30 días
            explicitScopeDecision: "DEC-P01: Decisión",
          }),
        ).toThrow(InvalidSystemSettingValueError);
      });
    });

    describe("13.3 Control de concurrencia optimista (CAS) y validación de tipos", () => {
      it("rechaza expectedRevision no entero o menor a 1", () => {
        expect(() =>
          validateUpdateSystemSetting("metrics.k_anonymity_threshold", {
            expectedRevision: 0,
            value: 10,
          }),
        ).toThrow(InvalidSystemSettingValueError);

        expect(() =>
          validateUpdateSystemSetting("metrics.k_anonymity_threshold", {
            expectedRevision: "invalido",
            value: 10,
          }),
        ).toThrow(InvalidSystemSettingValueError);
      });

      it("valida umbral de k-anonimato entre 5 y 50", () => {
        const valid = validateUpdateSystemSetting(
          "metrics.k_anonymity_threshold",
          {
            expectedRevision: 3,
            value: { threshold: 15 },
          },
        );
        expect(valid.expectedRevision).toBe(3);

        expect(() =>
          validateUpdateSystemSetting("metrics.k_anonymity_threshold", {
            expectedRevision: 3,
            value: 3, // < 5
          }),
        ).toThrow(InvalidSystemSettingValueError);
      });

      it("valida nivel de observabilidad permitido", () => {
        const valid = validateUpdateSystemSetting("observability.log_level", {
          expectedRevision: 1,
          value: "WARN",
        });
        expect(valid.value).toBe("WARN");

        expect(() =>
          validateUpdateSystemSetting("observability.log_level", {
            expectedRevision: 1,
            value: "VERBOSE_TRACE_HACK",
          }),
        ).toThrow(InvalidSystemSettingValueError);
      });
    });

    describe("13.4 No reactivación de pases viejos (RF-ADMIN-06/CA-02, Spec S8)", () => {
      it("assertSettingUpdatePreservesExistingPasses no lanza si pases afectados es 0", () => {
        expect(() =>
          assertSettingUpdatePreservesExistingPasses("qr.ttl_minutes", 0),
        ).not.toThrow();
      });

      it("assertSettingUpdatePreservesExistingPasses lanza si la actualización intentó alterar pases existentes", () => {
        expect(() =>
          assertSettingUpdatePreservesExistingPasses("qr.ttl_minutes", 5),
        ).toThrow(
          /Violación de invariante: la actualización de la política de QR modificó o reactivó 5 pases existentes/i,
        );
      });
    });
  });

  describe("14. Gestión de roles de usuario, evidencia clínica y exclusión de secretos (CM-ADM-009 / S9 / RF-ADMIN-01, RF-ADMIN-02, RF-ADMIN-06)", () => {
    describe("14.1 Asignación de rol y exigencia de evidencia clínica (HU-ADMIN-01/CA-01, S9)", () => {
      it("permite asignar rol STUDENT o ADMIN sin exigir evidencia clínica", () => {
        const studentPayload = validateAssignRolePayload({
          role: UserRole.STUDENT,
        });
        expect(studentPayload.role).toBe(UserRole.STUDENT);

        const adminPayload = validateAssignRolePayload({
          role: UserRole.ADMIN,
        });
        expect(adminPayload.role).toBe(UserRole.ADMIN);
      });

      it("exige evidencia clínica válida al asignar rol PSYCHOLOGIST (HU-ADMIN-01/CA-01)", () => {
        expect(() =>
          validateAssignRolePayload({ role: UserRole.PSYCHOLOGIST }),
        ).toThrow(MissingClinicalAuthorizationEvidenceError);
        expect(() =>
          validateAssignRolePayload({ role: UserRole.PSYCHOLOGIST }),
        ).toThrow(
          /requiere evidencia de colegiatura o autorización clínica formal/i,
        );

        expect(() =>
          validateAssignRolePayload({
            role: UserRole.PSYCHOLOGIST,
            clinicalAuthorizationEvidence: "ab", // muy corta
          }),
        ).toThrow(MissingClinicalAuthorizationEvidenceError);
      });

      it("acepta asignación de rol PSYCHOLOGIST con colegiatura o evidencia válida", () => {
        const payload = validateAssignRolePayload({
          role: UserRole.PSYCHOLOGIST,
          clinicalAuthorizationEvidence: "Colegiatura C.Ps.P. N° 45821",
        });

        expect(payload.role).toBe(UserRole.PSYCHOLOGIST);
        expect(payload.clinicalAuthorizationEvidence).toBe(
          "Colegiatura C.Ps.P. N° 45821",
        );
      });

      it("acepta asignación de rol PSYCHOLOGIST con licenseNumber", () => {
        const payload = validateAssignRolePayload({
          role: UserRole.PSYCHOLOGIST,
          licenseNumber: "CPSP-99124",
        });

        expect(payload.role).toBe(UserRole.PSYCHOLOGIST);
        expect(payload.clinicalAuthorizationEvidence).toBe("CPSP-99124");
      });

      it("rechaza roles inexistentes o no autorizados", () => {
        expect(() =>
          validateAssignRolePayload({ role: "SUPER_HACKER_ROLE" }),
        ).toThrow(/Rol de usuario no válido/);
      });
    });

    describe("14.2 Secreto nunca devuelto y protección de datos clínicos (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02, S9)", () => {
      it("permite objetos de usuario administrativos limpios", () => {
        const cleanUser = {
          id: "user-uuid-1",
          email: "estudiante@unsch.edu.pe",
          fullName: "Estudiante Ejemplo",
          roles: [UserRole.STUDENT],
          status: AccountStatus.ACTIVE,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        expect(() =>
          assertAdminUserExcludesSecretsAndClinicalData(cleanUser),
        ).not.toThrow();
      });

      it("rechaza terminantemente la presencia de passwordHash, salt o secretos técnicos (S9: secreto nunca devuelto)", () => {
        const userWithPassword = {
          id: "user-uuid-2",
          email: "admin@unsch.edu.pe",
          passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$leak",
        };
        expect(() =>
          assertAdminUserExcludesSecretsAndClinicalData(userWithPassword),
        ).toThrow(
          /Secreto técnico detectado en datos de usuario para administración: "passwordhash"/i,
        );

        const userWithToken = {
          id: "user-uuid-3",
          token: "jwt-secret-leak",
        };
        expect(() =>
          assertAdminUserExcludesSecretsAndClinicalData(userWithToken),
        ).toThrow(/Secreto técnico detectado/i);
      });

      it("rechaza terminantemente datos clínicos o respuestas individuales en vistas administrativas (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02)", () => {
        const userWithClinicalData = {
          id: "user-uuid-4",
          fullName: "Estudiante con fuga clínica",
          phq9: { score: 14 },
        };
        expect(() =>
          assertAdminUserExcludesSecretsAndClinicalData(userWithClinicalData),
        ).toThrow(
          /Dato clínico individual detectado en datos de usuario para administración: "phq9"/i,
        );

        const userWithAnswers = {
          id: "user-uuid-5",
          answers: [3, 2, 3],
        };
        expect(() =>
          assertAdminUserExcludesSecretsAndClinicalData(userWithAnswers),
        ).toThrow(
          /Dato clínico individual detectado en datos de usuario para administración: "answers"/i,
        );
      });
    });

    describe("14.3 TTL vigente claramente siete días (Spec S9 / DEC-P01)", () => {
      it("getOperationalQrPolicySummary confirma vigencia de exactamente 7 días (10080 minutos)", () => {
        const summary = getOperationalQrPolicySummary();
        expect(summary.ttlMinutes).toBe(10080);
        expect(summary.validityDays).toBe(7);
        expect(summary.formattedTtl).toBe("7 días (10080 minutos)");
        expect(summary.decP01Active).toBe(true);
      });
    });
  });

  describe("15. Gestión de Incidentes Técnicos y Alertas de Observabilidad (CM-ADM-010 / S10 / RF-ADMIN-07, RNF-OBS-03, HU-ADMIN-05)", () => {
    describe("15.1 Ciclo de estados y validación de transiciones (RF-ADMIN-07/CA-01, S10)", () => {
      it("permite transiciones válidas: OPEN -> IN_REVIEW -> MITIGATED -> CLOSED", () => {
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.OPEN,
            IncidentStatus.IN_REVIEW,
          ),
        ).not.toThrow();
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.IN_REVIEW,
            IncidentStatus.MITIGATED,
          ),
        ).not.toThrow();
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.MITIGATED,
            IncidentStatus.CLOSED,
            "Resuelto tras parche de configuración de cuotas Gemini",
          ),
        ).not.toThrow();
      });

      it("permite transición idempotente (mismo estado)", () => {
        expect(() =>
          validateIncidentTransition(IncidentStatus.OPEN, IncidentStatus.OPEN),
        ).not.toThrow();
      });

      it("rechaza transiciones inválidas desde CLOSED excepto reapertura explícita a OPEN", () => {
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.CLOSED,
            IncidentStatus.IN_REVIEW,
          ),
        ).toThrow(InvalidIncidentTransitionError);
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.CLOSED,
            IncidentStatus.MITIGATED,
          ),
        ).toThrow(InvalidIncidentTransitionError);
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.CLOSED,
            IncidentStatus.OPEN,
          ),
        ).not.toThrow();
      });

      it("rechaza transiciones con estados no enumerados", () => {
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.OPEN,
            "RESOLVED" as unknown as IncidentStatus,
          ),
        ).toThrow(InvalidIncidentTransitionError);
      });
    });

    describe("15.2 Exigencia estricta de resumen de resolución al cerrar incidente (HU-ADMIN-05/CA-02, S10)", () => {
      it("rechaza cerrar incidente si falta el resumen de resolución", () => {
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.MITIGATED,
            IncidentStatus.CLOSED,
          ),
        ).toThrow(MissingIncidentResolutionSummaryError);
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.MITIGATED,
            IncidentStatus.CLOSED,
            "",
          ),
        ).toThrow(MissingIncidentResolutionSummaryError);
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.MITIGATED,
            IncidentStatus.CLOSED,
            "   ok ",
          ),
        ).toThrow(MissingIncidentResolutionSummaryError);
      });

      it("acepta cerrar incidente con un resumen técnico válido de al menos 5 caracteres", () => {
        expect(() =>
          validateIncidentTransition(
            IncidentStatus.MITIGATED,
            IncidentStatus.CLOSED,
            "Se implementó backoff exponencial y reintento en llamadas LLM",
          ),
        ).not.toThrow();
      });
    });

    describe("15.3 Alerta no muestra salud ni secretos técnicos (RNF-OBS-03, Spec S10: 'alerta no muestra salud')", () => {
      it("rechaza alertas o incidentes que contengan términos de salud mental, síntomas o puntajes PHQ/GAD", () => {
        const incidentWithHealth = {
          title: "Error en endpoint",
          description:
            "Estudiante reportó depresión severa en su evaluación phq9",
        };
        expect(() =>
          assertIncidentExcludesHealthAndSecrets(incidentWithHealth),
        ).toThrow(IncidentHealthDataExposureError);
      });

      it("rechaza alertas con términos diagnósticos o ideación suicida", () => {
        const incidentWithCrisis = {
          title: "Falla de red durante crisis",
          description: "Se detectó ideacion suicida en payload",
        };
        expect(() =>
          assertIncidentExcludesHealthAndSecrets(incidentWithCrisis),
        ).toThrow(IncidentHealthDataExposureError);
      });

      it("rechaza alertas con secretos técnicos como tokens o passwordHash", () => {
        const incidentWithSecret = {
          title: "Falla en autenticación",
          description: "Error al validar passwordHash con hash $2b$10$...",
        };
        expect(() =>
          assertIncidentExcludesHealthAndSecrets(incidentWithSecret),
        ).toThrow(/Secreto técnico detectado en incidente\/alerta/i);
      });

      it("permite incidentes técnicos legítimos con vocabulario de observabilidad", () => {
        const legitimateTechnicalIncident = {
          title: "Timeout en llamada a proveedor Gemini 2.0 Flash",
          description:
            "Latencia excedió 5000ms en 15 peticiones consecutivas del módulo orientador",
          category: IncidentCategory.LLM,
          severity: IncidentSeverity.HIGH,
        };
        expect(() =>
          assertIncidentExcludesHealthAndSecrets(legitimateTechnicalIncident),
        ).not.toThrow();
      });
    });

    describe("15.4 Validación de payloads de creación y actualización (RF-ADMIN-07, HU-ADMIN-05)", () => {
      it("valida payload de creación técnico legítimo", () => {
        const validPayload = {
          title: "Tasa elevada de respuestas bloqueadas por seguridad RAG",
          description:
            "Monitoreo detectó 12 bloqueos de prompt injection en 10 minutos",
          category: IncidentCategory.SECURITY,
          severity: IncidentSeverity.HIGH,
          assignedToUserId: "admin-uuid-1",
          fingerprint: "rag-sec-blocked-fingerprint-001",
        };
        const validated = validateCreateIncidentPayload(validPayload);
        expect(validated.title).toBe(validPayload.title);
        expect(validated.category).toBe(IncidentCategory.SECURITY);
        expect(validated.severity).toBe(IncidentSeverity.HIGH);
        expect(validated.assignedToUserId).toBe("admin-uuid-1");
        expect(validated.fingerprint).toBe("rag-sec-blocked-fingerprint-001");
      });

      it("rechaza creación si el título excede 250 caracteres", () => {
        const longTitle = "A".repeat(251);
        expect(() =>
          validateCreateIncidentPayload({
            title: longTitle,
            category: IncidentCategory.AVAILABILITY,
            severity: IncidentSeverity.LOW,
          }),
        ).toThrow(/no puede exceder 250 caracteres/i);
      });

      it("valida actualización y cambio de estado con resolución", () => {
        const updatePayload = {
          status: IncidentStatus.CLOSED,
          resolutionSummary:
            "Se ajustó el filtro de seguridad y se mitigó la tasa de falsos positivos",
        };
        const validated = validateUpdateIncidentPayload(
          updatePayload,
          IncidentStatus.MITIGATED,
        );
        expect(validated.status).toBe(IncidentStatus.CLOSED);
        expect(validated.resolutionSummary).toBe(
          updatePayload.resolutionSummary,
        );
      });

      it("rechaza actualización si intenta cerrar sin resumen", () => {
        const invalidUpdate = {
          status: IncidentStatus.CLOSED,
        };
        expect(() =>
          validateUpdateIncidentPayload(
            invalidUpdate,
            IncidentStatus.IN_REVIEW,
          ),
        ).toThrow(MissingIncidentResolutionSummaryError);
      });

      it("rechaza actualización si contiene términos clínicos prohibidos", () => {
        const leakUpdate = {
          description: "Se evaluó puntaje de ansiedad del paciente",
        };
        expect(() =>
          validateUpdateIncidentPayload(leakUpdate, IncidentStatus.OPEN),
        ).toThrow(IncidentHealthDataExposureError);
      });
    });
  });

  describe("16. Evaluación de Usabilidad y Métricas de Adopción (CM-ADM-011 / S11 / RNF-USE-10)", () => {
    describe("16.1 Salvaguarda contra preguntas o diagnósticos clínicos en encuestas de usabilidad (Spec S11)", () => {
      it("rechaza encuestas de usabilidad que contengan preguntas o términos clínicos diagnósticos (phq9, ansiedad, depresión)", () => {
        const surveyWithClinicalQuestions = {
          taskCode: UsabilityTaskCode.PREVENTIVE_SCREENING,
          clarityRating: 4,
          feedbackText:
            "El usuario reportó tener depresión y pidió puntaje phq9",
        };
        expect(() =>
          assertUsabilityExcludesClinicalQuestions(surveyWithClinicalQuestions),
        ).toThrow(ProhibitedClinicalQuestionInUsabilityError);
      });

      it("acepta respuestas de usabilidad legítimas centradas en facilidad, claridad y tiempos de tarea", () => {
        const legitimateUsabilitySurvey = {
          taskCode: UsabilityTaskCode.EXPLORE_RESOURCE,
          clarityRating: 5,
          feedbackText:
            "La búsqueda de recursos por categoría fue clara e intuitiva",
        };
        expect(() =>
          assertUsabilityExcludesClinicalQuestions(legitimateUsabilitySurvey),
        ).not.toThrow();
      });
    });

    describe("16.2 Construcción del reporte de usabilidad y compuerta PARTICIPANTES (Spec S11: 'si no hay participantes queda pendiente, nunca inventado')", () => {
      const mockSyntheticSessions: UsabilitySessionResult[] = [
        {
          sessionId: "usab-sess-1",
          taskCode: UsabilityTaskCode.EXPLORE_RESOURCE,
          durationSeconds: 45,
          errorsCount: 0,
          completed: true,
          clarityRating: 5,
          isSynthetic: true,
          participantRole: "SYNTHETIC_PEER",
        },
        {
          sessionId: "usab-sess-2",
          taskCode: UsabilityTaskCode.PREVENTIVE_SCREENING,
          durationSeconds: 120,
          errorsCount: 1,
          completed: true,
          clarityRating: 4,
          isSynthetic: true,
          participantRole: "SYNTHETIC_PEER",
        },
        {
          sessionId: "usab-sess-3",
          taskCode: UsabilityTaskCode.SIMULATOR_SCENARIO,
          durationSeconds: 180,
          errorsCount: 0,
          completed: true,
          clarityRating: 5,
          isSynthetic: true,
          participantRole: "TEST_USER",
        },
        {
          sessionId: "usab-sess-4",
          taskCode: UsabilityTaskCode.PREPARATION_VISIT_QR,
          durationSeconds: 90,
          errorsCount: 1,
          completed: true,
          clarityRating: 4,
          isSynthetic: true,
          participantRole: "TEST_USER",
        },
        {
          sessionId: "usab-sess-5",
          taskCode: UsabilityTaskCode.ADMIN_METRICS_DASHBOARD,
          durationSeconds: 60,
          errorsCount: 0,
          completed: true,
          clarityRating: 5,
          isSynthetic: true,
          participantRole: "ADMIN",
        },
      ];

      it("consolida métricas de usabilidad correctamente (tiempos, errores, completitud, claridad)", () => {
        const report = buildUsabilityEvaluationReport(
          mockSyntheticSessions,
          false,
        );

        expect(report.totalSessions).toBe(5);
        expect(report.completedSessions).toBe(5);
        expect(report.taskCompletionRate).toBe(100);
        // Duraciones: 45 + 120 + 180 + 90 + 60 = 495 / 5 = 99s
        expect(report.averageDurationSeconds).toBe(99);
        // Errores: 0 + 1 + 0 + 1 + 0 = 2 / 5 = 0.4
        expect(report.averageErrorsPerSession).toBe(0.4);
        // Claridad: 5 + 4 + 5 + 4 + 5 = 23 / 5 = 4.6
        expect(report.averageClarityRating).toBe(4.6);
      });

      it("marca participantsGateStatus en PENDING cuando no hay participantes humanos reales de campo (Spec S11: nunca inventar)", () => {
        const report = buildUsabilityEvaluationReport(
          mockSyntheticSessions,
          false,
        );
        expect(report.participantsGateStatus).toBe(
          ParticipantsGateStatus.PENDING,
        );
        expect(report.participantsGateNote).toContain("PENDING");
      });

      it("marca participantsGateStatus en COMPLETED únicamente si se certifican participantes reales de prueba", () => {
        const report = buildUsabilityEvaluationReport(
          mockSyntheticSessions,
          true,
        );
        expect(report.participantsGateStatus).toBe(
          ParticipantsGateStatus.COMPLETED,
        );
        expect(report.participantsGateNote).toContain("completada");
      });

      it("maneja correctamente una lista vacía de sesiones dejando el reporte en PENDING sin inventar datos", () => {
        const emptyReport = buildUsabilityEvaluationReport([], false);
        expect(emptyReport.totalSessions).toBe(0);
        expect(emptyReport.participantsGateStatus).toBe(
          ParticipantsGateStatus.PENDING,
        );
        expect(emptyReport.taskCompletionRate).toBe(0);
      });
    });
  });
});
