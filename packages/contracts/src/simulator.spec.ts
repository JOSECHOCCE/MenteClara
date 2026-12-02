import { describe, it, expect } from "vitest";
import {
  SimulatorStageCode,
  SIMULATOR_STAGE_ORDER,
  SimulatorScenarioCode,
  SimulatorStatus,
  CANONICAL_SIMULATOR_DISCLAIMER,
  CANONICAL_SIMULATOR_STAGES_SEED,
  validateSimulatorStageOrder,
  assertNoDigitalBooking,
  isStagePublishedAndActive,
  canNavigateDirectlyToStage,
  validateConfidentialityDisclaimer,
  validateSuggestedPhraseIsOptional,
  SimulatorStageItem,
  SimulatorEventCode,
  SIMULATOR_ALLOWED_EVENT_CODES,
  PROHIBITED_SIMULATOR_EVENT_FIELDS,
  validateSimulatorEventPayload,
  assertAdvanceDoesNotImplyRealVisit,
  assertAggregatedMetricsDoNotExposePii,
  ChecklistItemCategory,
  CANONICAL_CHECKLIST_SUGGESTIONS,
  assertChecklistNotSharedByDefault,
  assertChecklistOwnership,
  validateChecklistRevision,
  assertNoLlmRequiredForChecklist,
  validateChecklistInput,
} from "./simulator.js";

describe("Contratos del Simulador de Primera Visita (CM-SIM-001 / RF-SIM-01, RF-SIM-02, RF-SIM-03, HU-SIM-02, HU-SIM-03, HU-SIM-05)", () => {
  describe("Descargo Canónico e Integridad Presencial (RF-SIM-01/CA-01, CA-02 / HU-SIM-02/CA-02)", () => {
    it("incluye descargo canónico que prohíbe agenda digital e informa confidencialidad según Ley N° 30947", () => {
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain(
        "Simulador de Primera Visita",
      );
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain(
        "No constituye una agenda digital",
      );
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain(
        "manual y presencial por orden de llegada",
      );
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain("Ley N° 30947");
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain("secreto profesional");
    });

    it("rechaza etapas que pretendan habilitar agenda digital o citas en línea (RF-SIM-01/CA-01)", () => {
      expect(() =>
        assertNoDigitalBooking({
          hasDigitalBooking: true,
          requiresInPersonRegistration: true,
        }),
      ).toThrowError(/VIOLATION_RF_SIM_01/);
    });

    it("rechaza etapas que pretendan omitir el registro presencial manual (RF-SIM-01/CA-02)", () => {
      expect(() =>
        assertNoDigitalBooking({
          hasDigitalBooking: false,
          requiresInPersonRegistration: false,
        }),
      ).toThrowError(/VIOLATION_RF_SIM_01/);
    });

    it("aprueba etapas configuradas correctamente con registro presencial y sin agenda digital", () => {
      expect(
        assertNoDigitalBooking({
          hasDigitalBooking: false,
          requiresInPersonRegistration: true,
        }),
      ).toBe(true);
    });
  });

  describe("Orden Estricto de Etapas Institucionales (RF-SIM-01/CA-02, RF-SIM-02/CA-01, HU-SIM-02/CA-01)", () => {
    it("valida la secuencia institucional canónica: REGISTRATION -> NURSING_TRIAGE -> WAITING_ROOM -> PSYCHOLOGY_CONSULTATION", () => {
      expect(SIMULATOR_STAGE_ORDER).toEqual([
        SimulatorStageCode.REGISTRATION,
        SimulatorStageCode.NURSING_TRIAGE,
        SimulatorStageCode.WAITING_ROOM,
        SimulatorStageCode.PSYCHOLOGY_CONSULTATION,
      ]);
    });

    it("valida exitosamente las 4 etapas canónicas del seed institucional", () => {
      const isValid = validateSimulatorStageOrder(
        CANONICAL_SIMULATOR_STAGES_SEED,
      );
      expect(isValid).toBe(true);
      expect(CANONICAL_SIMULATOR_STAGES_SEED).toHaveLength(4);
    });

    it("rechaza listas de etapas con orden alterado o etapas faltantes", () => {
      const invertedStages = [
        { code: SimulatorStageCode.NURSING_TRIAGE, displayOrder: 1 },
        { code: SimulatorStageCode.REGISTRATION, displayOrder: 2 },
        { code: SimulatorStageCode.WAITING_ROOM, displayOrder: 3 },
        { code: SimulatorStageCode.PSYCHOLOGY_CONSULTATION, displayOrder: 4 },
      ];
      expect(validateSimulatorStageOrder(invertedStages)).toBe(false);

      const incompleteStages = [
        { code: SimulatorStageCode.REGISTRATION, displayOrder: 1 },
        { code: SimulatorStageCode.NURSING_TRIAGE, displayOrder: 2 },
      ];
      expect(validateSimulatorStageOrder(incompleteStages)).toBe(false);
    });
  });

  describe("Mínimo de 5 Escenarios Interactivos y Trazabilidad (RF-SIM-03, HU-SIM-03)", () => {
    it("cubre al menos 5 escenarios canónicos distribuidos en las etapas presenciales", () => {
      const allScenarios = CANONICAL_SIMULATOR_STAGES_SEED.flatMap(
        (s) => s.scenarios,
      );
      expect(allScenarios.length).toBeGreaterThanOrEqual(5);

      const scenarioCodes = allScenarios.map((sc) => sc.code);
      expect(scenarioCodes).toContain(
        SimulatorScenarioCode.EMBARRASSMENT_REQUESTING_HELP,
      );
      expect(scenarioCodes).toContain(
        SimulatorScenarioCode.DONT_KNOW_WHAT_TO_SAY,
      );
      expect(scenarioCodes).toContain(
        SimulatorScenarioCode.DONT_KNOW_NURSING_PROCESS,
      );
      expect(scenarioCodes).toContain(
        SimulatorScenarioCode.FEAR_OF_BEING_JUDGED,
      );
      expect(scenarioCodes).toContain(
        SimulatorScenarioCode.DONT_KNOW_HOW_TO_START_WITH_PSYCHOLOGIST,
      );
    });

    it("asegura que las frases sugeridas sean opcionales y no coercitivas (RF-SIM-04/CA-01, CA-02, HU-SIM-03/CA-01)", () => {
      const allScenarios = CANONICAL_SIMULATOR_STAGES_SEED.flatMap(
        (s) => s.scenarios,
      );
      for (const scenario of allScenarios) {
        expect(validateSuggestedPhraseIsOptional(scenario)).toBe(true);
        expect(scenario.isSuggestedPhraseOptional).toBe(true);
      }
    });

    it("rechaza escenarios que marquen frases obligatorias o coercitivas", () => {
      const coerciveScenario = {
        suggestedPhrase: "Debo decir obligatoriamente esto",
        isSuggestedPhraseOptional: false,
      };
      expect(validateSuggestedPhraseIsOptional(coerciveScenario)).toBe(false);
    });
  });

  describe("Límites de Confidencialidad y Descargo de Excepciones Legales (RF-SIM-03/CA-02, RF-SIM-05/CA-03, HU-SIM-03/CA-02)", () => {
    it("valida que los escenarios de confidencialidad y juicio incluyan mención a la Ley 30947 y límites legales", () => {
      const fearJudgedScenario = CANONICAL_SIMULATOR_STAGES_SEED.flatMap(
        (s) => s.scenarios,
      ).find((sc) => sc.code === SimulatorScenarioCode.FEAR_OF_BEING_JUDGED);

      expect(fearJudgedScenario).toBeDefined();
      expect(validateConfidentialityDisclaimer(fearJudgedScenario!)).toBe(true);
      expect(fearJudgedScenario!.guidanceMarkdown).toContain("Ley N° 30947");
      expect(fearJudgedScenario!.guidanceMarkdown).toContain(
        "riesgo inminente",
      );
    });

    it("rechaza escenarios que prometan confidencialidad absoluta sin excepciones legales", () => {
      const falsePromiseScenario = {
        code: "UNCONFIRMED_CONFIDENTIALITY",
        hasConfidentialityLimitsDisclaimer: true,
        guidanceMarkdown:
          "Aquí hay confidencialidad absoluta y 100% secreto sin excepción alguna bajo ninguna circunstancia.",
      };
      expect(validateConfidentialityDisclaimer(falsePromiseScenario)).toBe(
        false,
      );
    });
  });

  describe("Navegación Libre y Aislamiento de Etapas (RF-SIM-03/CA-03, HU-SIM-05/CA-01)", () => {
    it("permite navegar directamente a cualquier etapa publicada sin obligar evaluación previa", () => {
      const canJumpToNursing = canNavigateDirectlyToStage(
        SimulatorStageCode.NURSING_TRIAGE,
        CANONICAL_SIMULATOR_STAGES_SEED,
      );
      expect(canJumpToNursing).toBe(true);

      const canJumpToPsychology = canNavigateDirectlyToStage(
        SimulatorStageCode.PSYCHOLOGY_CONSULTATION,
        CANONICAL_SIMULATOR_STAGES_SEED,
      );
      expect(canJumpToPsychology).toBe(true);
    });

    it("impide la navegación directa hacia etapas no publicadas o inexistentes", () => {
      const stagesWithDraft: SimulatorStageItem[] = [
        ...CANONICAL_SIMULATOR_STAGES_SEED,
        {
          id: "stage-draft",
          code: "EXPERIMENTAL_STAGE",
          title: "Etapa Borrador",
          descriptionMarkdown: "En construcción",
          displayOrder: 5,
          status: SimulatorStatus.DRAFT,
          contentVersion: "0.1.0",
          isInstitutionalValidationPending: true,
          requiresInPersonRegistration: true,
          hasDigitalBooking: false,
          scenarios: [],
        },
      ];

      expect(
        canNavigateDirectlyToStage("EXPERIMENTAL_STAGE", stagesWithDraft),
      ).toBe(false);
      expect(
        canNavigateDirectlyToStage("NON_EXISTENT_STAGE", stagesWithDraft),
      ).toBe(false);
    });

    it("filtra estrictamente etapas para excluir borradores, revisiones o archivados (CM-SIM-001 Criterio de Aceptación)", () => {
      expect(
        isStagePublishedAndActive({ status: SimulatorStatus.PUBLISHED }),
      ).toBe(true);
      expect(isStagePublishedAndActive({ status: SimulatorStatus.DRAFT })).toBe(
        false,
      );
      expect(
        isStagePublishedAndActive({ status: SimulatorStatus.IN_REVIEW }),
      ).toBe(false);
      expect(
        isStagePublishedAndActive({ status: SimulatorStatus.APPROVED }),
      ).toBe(false);
      expect(
        isStagePublishedAndActive({ status: SimulatorStatus.ARCHIVED }),
      ).toBe(false);
    });
  });

  describe("Eventos Idempotentes y Minimización (CM-SIM-004 / S3, RF-SIM-07, RNF-SEC-04)", () => {
    it("valida el catálogo restringido de eventos permitidos para el simulador", () => {
      expect(SIMULATOR_ALLOWED_EVENT_CODES).toContain(
        SimulatorEventCode.STAGE_VIEWED,
      );
      expect(SIMULATOR_ALLOWED_EVENT_CODES).toContain(
        SimulatorEventCode.SCENARIO_VIEWED,
      );
      expect(SIMULATOR_ALLOWED_EVENT_CODES).toContain(
        SimulatorEventCode.JOURNEY_STARTED,
      );
      expect(SIMULATOR_ALLOWED_EVENT_CODES).toContain(
        SimulatorEventCode.JOURNEY_COMPLETED,
      );
    });

    it("valida un payload de evento técnico mínimo conforme a la especificación", () => {
      const validPayload = {
        eventId: "550e8400-e29b-41d4-a716-446655440000",
        eventCode: SimulatorEventCode.STAGE_VIEWED,
        stageCode: SimulatorStageCode.REGISTRATION,
        stepNumber: 1,
        contentVersion: "1.0.0",
      };

      const result = validateSimulatorEventPayload(validPayload);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("rechaza payloads con códigos de evento fuera del catálogo permitido", () => {
      const invalidPayload = {
        eventId: "550e8400-e29b-41d4-a716-446655440000",
        eventCode: "UNAUTHORIZED_CUSTOM_EVENT",
        stageCode: SimulatorStageCode.REGISTRATION,
      };

      const result = validateSimulatorEventPayload(invalidPayload as any);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes("catálogo permitido"))).toBe(
        true,
      );
    });

    it("rechaza payloads sin eventId para garantizar trazabilidad e idempotencia", () => {
      const missingEventId = {
        eventCode: SimulatorEventCode.STAGE_VIEWED,
        stageCode: SimulatorStageCode.REGISTRATION,
      };

      const result = validateSimulatorEventPayload(missingEventId as any);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes("eventId"))).toBe(true);
    });

    it("prohíbe estrictamente campos con texto libre o respuestas personales de salud (RF-SIM-07/CA-01, RNF-SEC-04)", () => {
      for (const field of PROHIBITED_SIMULATOR_EVENT_FIELDS) {
        const prohibitedPayload = {
          eventId: "550e8400-e29b-41d4-a716-446655440000",
          eventCode: SimulatorEventCode.STAGE_VIEWED,
          stageCode: SimulatorStageCode.REGISTRATION,
          [field]: "Texto personal o datos clínicos",
        };

        const result = validateSimulatorEventPayload(prohibitedPayload as any);
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.includes(field))).toBe(true);
      }
    });

    it("afirma que el avance en el simulador no implica reserva ni visita real presencial", () => {
      expect(
        assertAdvanceDoesNotImplyRealVisit(
          SimulatorEventCode.JOURNEY_COMPLETED,
        ),
      ).toBe(true);
      expect(
        assertAdvanceDoesNotImplyRealVisit(SimulatorEventCode.STAGE_VIEWED),
      ).toBe(true);
      expect(() =>
        assertAdvanceDoesNotImplyRealVisit("REAL_APPOINTMENT_BOOKED" as any),
      ).toThrowError(/VIOLATION_SIMULATOR_INTEGRITY/);
    });

    it("verifica que las métricas agregadas omitan identidades individuales y datos personales (RF-SIM-07/CA-01)", () => {
      const cleanMetrics = {
        totalEvents: 42,
        eventsByCode: {
          [SimulatorEventCode.STAGE_VIEWED]: 30,
          [SimulatorEventCode.SCENARIO_VIEWED]: 12,
        },
        stageViews: {
          [SimulatorStageCode.REGISTRATION]: 20,
          [SimulatorStageCode.NURSING_TRIAGE]: 10,
        },
        scenarioViews: { [SimulatorScenarioCode.FEAR_OF_BEING_JUDGED]: 12 },
        generatedAt: new Date().toISOString(),
      };

      expect(assertAggregatedMetricsDoNotExposePii(cleanMetrics)).toBe(true);

      const pollutedMetrics = {
        ...cleanMetrics,
        studentEmail: "estudiante@unsch.edu.pe",
      };

      expect(() =>
        assertAggregatedMetricsDoNotExposePii(pollutedMetrics as any),
      ).toThrowError(/PII_EXPOSURE_VIOLATION/);
    });
  });

  describe("Checklist Personal y Salvaguardas Anti-IDOR (CM-CHK-001 / S4, RF-SIM-06, HU-SIM-04)", () => {
    it("prohíbe estrictamente compartir la checklist automáticamente con profesionales o terceros por defecto (RF-SIM-06/CA-03, HU-SIM-04/CA-02)", () => {
      const privateChecklist = {
        id: "chk-1",
        userId: "student-a-uuid",
        title: "Mi lista de visita",
        sharedWithProfessional: false,
        bringQrPass: false,
        revision: 1,
        items: [],
      };

      expect(assertChecklistNotSharedByDefault(privateChecklist as any)).toBe(
        true,
      );

      const leakedChecklist = {
        ...privateChecklist,
        sharedWithProfessional: true,
      };

      expect(() =>
        assertChecklistNotSharedByDefault(leakedChecklist as any),
      ).toThrowError(/VIOLATION_CHECKLIST_PRIVACY_DEFAULT/);
    });

    it("aplica salvaguarda Anti-IDOR: deniega acceso a StudentB sobre checklist de StudentA (RNF-SEC-04, S4)", () => {
      const ownerId = "student-a-uuid";
      const strangerId = "student-b-uuid";

      expect(assertChecklistOwnership(ownerId, ownerId)).toBe(true);

      expect(() => assertChecklistOwnership(ownerId, strangerId)).toThrowError(
        /OWNERSHIP_VIOLATION_IDOR/,
      );
    });

    it("aplica control de concurrencia optimista validando revision esperada (S4)", () => {
      const currentRevision = 3;

      expect(validateChecklistRevision(currentRevision, 3).match).toBe(true);

      const mismatch = validateChecklistRevision(currentRevision, 2);
      expect(mismatch.match).toBe(false);
      expect(mismatch.error).toContain("Conflicto de concurrencia optimista");
    });

    it("garantiza que la checklist pueda completarse y gestionarse sin requerir llamadas a LLM (RF-SIM-06/CA-01)", () => {
      expect(assertNoLlmRequiredForChecklist()).toBe(true);
    });

    it("valida sugerencias canónicas institucionales para la checklist (motivos, preguntas, documentos)", () => {
      expect(CANONICAL_CHECKLIST_SUGGESTIONS.length).toBeGreaterThanOrEqual(4);
      const categories = CANONICAL_CHECKLIST_SUGGESTIONS.map((s) => s.category);
      expect(categories).toContain(ChecklistItemCategory.DOCUMENT);
      expect(categories).toContain(ChecklistItemCategory.MOTIVE);
      expect(categories).toContain(ChecklistItemCategory.QUESTION);
    });

    it("valida la integridad de los ítems de checklist manteniendo orden y marcado (S4)", () => {
      const validChecklistInput = {
        title: "Preparación para consulta presencial",
        reasonsToCommunicate: "Estrés académico y problemas de sueño",
        questionsToAsk: "¿Cuántas sesiones incluye el servicio?",
        items: [
          {
            text: "Llevar carnet universitario",
            isCompleted: true,
            displayOrder: 1,
          },
          { text: "Anotar horario libre", isCompleted: false, displayOrder: 2 },
        ],
      };

      const result = validateChecklistInput(validChecklistInput);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("rechaza checklists que excedan los límites de caracteres permitidos", () => {
      const oversizedInput = {
        title: "A".repeat(201),
        reasonsToCommunicate: "B".repeat(2001),
      };

      const result = validateChecklistInput(oversizedInput);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(2);
    });
  });
});
