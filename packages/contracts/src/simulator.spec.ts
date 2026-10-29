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
} from "./simulator.js";

describe("Contratos del Simulador de Primera Visita (CM-SIM-001 / RF-SIM-01, RF-SIM-02, RF-SIM-03, HU-SIM-02, HU-SIM-03, HU-SIM-05)", () => {
  describe("Descargo Canónico e Integridad Presencial (RF-SIM-01/CA-01, CA-02 / HU-SIM-02/CA-02)", () => {
    it("incluye descargo canónico que prohíbe agenda digital e informa confidencialidad según Ley N° 30947", () => {
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain("Simulador de Primera Visita");
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain("No constituye una agenda digital");
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain("manual y presencial por orden de llegada");
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain("Ley N° 30947");
      expect(CANONICAL_SIMULATOR_DISCLAIMER).toContain("secreto profesional");
    });

    it("rechaza etapas que pretendan habilitar agenda digital o citas en línea (RF-SIM-01/CA-01)", () => {
      expect(() =>
        assertNoDigitalBooking({
          hasDigitalBooking: true,
          requiresInPersonRegistration: true,
        })
      ).toThrowError(/VIOLATION_RF_SIM_01/);
    });

    it("rechaza etapas que pretendan omitir el registro presencial manual (RF-SIM-01/CA-02)", () => {
      expect(() =>
        assertNoDigitalBooking({
          hasDigitalBooking: false,
          requiresInPersonRegistration: false,
        })
      ).toThrowError(/VIOLATION_RF_SIM_01/);
    });

    it("aprueba etapas configuradas correctamente con registro presencial y sin agenda digital", () => {
      expect(
        assertNoDigitalBooking({
          hasDigitalBooking: false,
          requiresInPersonRegistration: true,
        })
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
      const isValid = validateSimulatorStageOrder(CANONICAL_SIMULATOR_STAGES_SEED);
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
      const allScenarios = CANONICAL_SIMULATOR_STAGES_SEED.flatMap((s) => s.scenarios);
      expect(allScenarios.length).toBeGreaterThanOrEqual(5);

      const scenarioCodes = allScenarios.map((sc) => sc.code);
      expect(scenarioCodes).toContain(SimulatorScenarioCode.EMBARRASSMENT_REQUESTING_HELP);
      expect(scenarioCodes).toContain(SimulatorScenarioCode.DONT_KNOW_WHAT_TO_SAY);
      expect(scenarioCodes).toContain(SimulatorScenarioCode.DONT_KNOW_NURSING_PROCESS);
      expect(scenarioCodes).toContain(SimulatorScenarioCode.FEAR_OF_BEING_JUDGED);
      expect(scenarioCodes).toContain(SimulatorScenarioCode.DONT_KNOW_HOW_TO_START_WITH_PSYCHOLOGIST);
    });

    it("asegura que las frases sugeridas sean opcionales y no coercitivas (RF-SIM-04/CA-01, CA-02, HU-SIM-03/CA-01)", () => {
      const allScenarios = CANONICAL_SIMULATOR_STAGES_SEED.flatMap((s) => s.scenarios);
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
      const fearJudgedScenario = CANONICAL_SIMULATOR_STAGES_SEED
        .flatMap((s) => s.scenarios)
        .find((sc) => sc.code === SimulatorScenarioCode.FEAR_OF_BEING_JUDGED);

      expect(fearJudgedScenario).toBeDefined();
      expect(validateConfidentialityDisclaimer(fearJudgedScenario!)).toBe(true);
      expect(fearJudgedScenario!.guidanceMarkdown).toContain("Ley N° 30947");
      expect(fearJudgedScenario!.guidanceMarkdown).toContain("riesgo inminente");
    });

    it("rechaza escenarios que prometan confidencialidad absoluta sin excepciones legales", () => {
      const falsePromiseScenario = {
        code: "UNCONFIRMED_CONFIDENTIALITY",
        hasConfidentialityLimitsDisclaimer: true,
        guidanceMarkdown:
          "Aquí hay confidencialidad absoluta y 100% secreto sin excepción alguna bajo ninguna circunstancia.",
      };
      expect(validateConfidentialityDisclaimer(falsePromiseScenario)).toBe(false);
    });
  });

  describe("Navegación Libre y Aislamiento de Etapas (RF-SIM-03/CA-03, HU-SIM-05/CA-01)", () => {
    it("permite navegar directamente a cualquier etapa publicada sin obligar evaluación previa", () => {
      const canJumpToNursing = canNavigateDirectlyToStage(
        SimulatorStageCode.NURSING_TRIAGE,
        CANONICAL_SIMULATOR_STAGES_SEED
      );
      expect(canJumpToNursing).toBe(true);

      const canJumpToPsychology = canNavigateDirectlyToStage(
        SimulatorStageCode.PSYCHOLOGY_CONSULTATION,
        CANONICAL_SIMULATOR_STAGES_SEED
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

      expect(canNavigateDirectlyToStage("EXPERIMENTAL_STAGE", stagesWithDraft)).toBe(false);
      expect(canNavigateDirectlyToStage("NON_EXISTENT_STAGE", stagesWithDraft)).toBe(false);
    });

    it("filtra estrictamente etapas para excluir borradores, revisiones o archivados (CM-SIM-001 Criterio de Aceptación)", () => {
      expect(isStagePublishedAndActive({ status: SimulatorStatus.PUBLISHED })).toBe(true);
      expect(isStagePublishedAndActive({ status: SimulatorStatus.DRAFT })).toBe(false);
      expect(isStagePublishedAndActive({ status: SimulatorStatus.IN_REVIEW })).toBe(false);
      expect(isStagePublishedAndActive({ status: SimulatorStatus.APPROVED })).toBe(false);
      expect(isStagePublishedAndActive({ status: SimulatorStatus.ARCHIVED })).toBe(false);
    });
  });
});
