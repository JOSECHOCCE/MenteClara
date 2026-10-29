import { describe, it, expect, vi, beforeEach } from "vitest";
import { NotFoundException } from "@nestjs/common";
import { SimulatorService } from "./simulator.service.js";
import {
  SimulatorStageCode,
  SimulatorStatus,
  CANONICAL_SIMULATOR_DISCLAIMER,
  SIMULATOR_STAGE_ORDER,
} from "@campusmente/contracts";

describe("SimulatorService (CM-SIM-002 / RF-SIM-01..05, HU-SIM-02, HU-SIM-03, HU-SIM-05)", () => {
  let service: SimulatorService;
  let prismaMock: any;

  const mockPublishedStage = (
    code: string,
    order: number,
    scenarios: any[] = [],
  ) => ({
    id: `stage-${code}`,
    code,
    title: `Etapa ${code}`,
    descriptionMarkdown: `Descripción de ${code}`,
    displayOrder: order,
    status: SimulatorStatus.PUBLISHED,
    contentVersion: "1.0.0",
    sourceReference: "Ref institucional",
    isInstitutionalValidationPending: false,
    requiresInPersonRegistration: true,
    hasDigitalBooking: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    scenarios,
  });

  const mockPublishedScenario = (
    code: string,
    order: number,
    opts: Partial<{
      suggestedPhrase: string | null;
      hasConfidentialityLimitsDisclaimer: boolean;
      isInstitutionalValidationPending: boolean;
    }> = {},
  ) => ({
    id: `scen-${code}`,
    stageId: "stage-any",
    code,
    title: `Escenario ${code}`,
    promptMarkdown: `Prompt de ${code}`,
    guidanceMarkdown: `Orientación de ${code}`,
    suggestedPhrase: opts.suggestedPhrase ?? null,
    isSuggestedPhraseOptional: true,
    displayOrder: order,
    status: SimulatorStatus.PUBLISHED,
    isInstitutionalValidationPending:
      opts.isInstitutionalValidationPending ?? false,
    hasConfidentialityLimitsDisclaimer:
      opts.hasConfidentialityLimitsDisclaimer ?? true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  beforeEach(() => {
    prismaMock = {
      simulatorStage: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
      },
    };
    service = new SimulatorService(prismaMock);
  });

  // ---------------------------------------------------------------------------
  // GET /simulator/stages — Recorrido completo
  // ---------------------------------------------------------------------------

  describe("getStages() — Recorrido completo publicado", () => {
    it("retorna las 4 etapas PUBLISHED con sus escenarios PUBLISHED, disclaimer canónico y versión (RF-SIM-01..05, HU-SIM-02/CA-01)", async () => {
      const stages = SIMULATOR_STAGE_ORDER.map((code, i) =>
        mockPublishedStage(code, i + 1, [
          mockPublishedScenario(`scen-${code}-1`, 1),
        ]),
      );
      prismaMock.simulatorStage.findMany.mockResolvedValue(stages);

      const result = await service.getStages();

      expect(result.stages).toHaveLength(4);
      expect(result.disclaimer).toBe(CANONICAL_SIMULATOR_DISCLAIMER);
      expect(result.version).toBeDefined();
      expect(result.stages.map((s: any) => s.code)).toEqual([
        SimulatorStageCode.REGISTRATION,
        SimulatorStageCode.NURSING_TRIAGE,
        SimulatorStageCode.WAITING_ROOM,
        SimulatorStageCode.PSYCHOLOGY_CONSULTATION,
      ]);

      // Verifica que Prisma fue consultado solo por PUBLISHED
      expect(prismaMock.simulatorStage.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: SimulatorStatus.PUBLISHED },
        }),
      );
    });

    it("excluye etapas en DRAFT, IN_REVIEW, APPROVED o ARCHIVED del resultado público (RF-SIM-05/CA-01)", async () => {
      // Solo retorna las publicadas (Prisma filtra)
      prismaMock.simulatorStage.findMany.mockResolvedValue([]);

      const result = await service.getStages();

      expect(result.stages).toHaveLength(0);
      expect(result.disclaimer).toBe(CANONICAL_SIMULATOR_DISCLAIMER);
    });

    it("filtra escenarios no publicados dentro de etapas publicadas", async () => {
      const mixedStage = mockPublishedStage(
        SimulatorStageCode.REGISTRATION,
        1,
        [
          mockPublishedScenario("scen-pub", 1),
          {
            ...mockPublishedScenario("scen-draft", 2),
            status: SimulatorStatus.DRAFT,
          },
        ],
      );
      prismaMock.simulatorStage.findMany.mockResolvedValue([mixedStage]);

      const result = await service.getStages();

      expect(result.stages[0].scenarios).toHaveLength(1);
      expect(result.stages[0].scenarios[0].code).toBe("scen-pub");
    });

    it("cada etapa contiene requiresInPersonRegistration=true y hasDigitalBooking=false (RF-SIM-01/CA-01, CA-02)", async () => {
      const stages = [
        mockPublishedStage(SimulatorStageCode.REGISTRATION, 1),
      ];
      prismaMock.simulatorStage.findMany.mockResolvedValue(stages);

      const result = await service.getStages();

      for (const stage of result.stages) {
        expect(stage.requiresInPersonRegistration).toBe(true);
        expect(stage.hasDigitalBooking).toBe(false);
      }
    });

    it("los escenarios incluyen isSuggestedPhraseOptional=true y isInstitutionalValidationPending (RF-SIM-04/CA-01, RF-SIM-05/CA-02)", async () => {
      const stage = mockPublishedStage(SimulatorStageCode.REGISTRATION, 1, [
        mockPublishedScenario("scen-opt", 1, {
          suggestedPhrase: "Frase sugerida opcional",
          isInstitutionalValidationPending: true,
        }),
      ]);
      prismaMock.simulatorStage.findMany.mockResolvedValue([stage]);

      const result = await service.getStages();

      const scenario = result.stages[0].scenarios[0];
      expect(scenario.isSuggestedPhraseOptional).toBe(true);
      expect(scenario.isInstitutionalValidationPending).toBe(true);
      expect(scenario.suggestedPhrase).toBe("Frase sugerida opcional");
    });
  });

  // ---------------------------------------------------------------------------
  // GET /simulator/stages/:code — Navegación libre a una etapa específica
  // ---------------------------------------------------------------------------

  describe("getStageByCode() — Navegación libre por etapa (RF-SIM-03/CA-03, HU-SIM-05/CA-01)", () => {
    it("retorna una etapa específica publicada con sus escenarios cuando se accede directamente (HU-SIM-05/CA-01)", async () => {
      const stage = mockPublishedStage(
        SimulatorStageCode.NURSING_TRIAGE,
        2,
        [mockPublishedScenario("scen-nursing-1", 1)],
      );
      prismaMock.simulatorStage.findFirst.mockResolvedValue(stage);

      const result = await service.getStageByCode(
        SimulatorStageCode.NURSING_TRIAGE,
      );

      expect(result.code).toBe(SimulatorStageCode.NURSING_TRIAGE);
      expect(result.scenarios).toHaveLength(1);
      expect(prismaMock.simulatorStage.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            code: SimulatorStageCode.NURSING_TRIAGE,
            status: SimulatorStatus.PUBLISHED,
          },
        }),
      );
    });

    it("permite acceder directamente a PSYCHOLOGY_CONSULTATION sin pasar por etapas previas (RF-SIM-03/CA-03)", async () => {
      const stage = mockPublishedStage(
        SimulatorStageCode.PSYCHOLOGY_CONSULTATION,
        4,
        [mockPublishedScenario("scen-psych-1", 1)],
      );
      prismaMock.simulatorStage.findFirst.mockResolvedValue(stage);

      const result = await service.getStageByCode(
        SimulatorStageCode.PSYCHOLOGY_CONSULTATION,
      );

      expect(result.code).toBe(SimulatorStageCode.PSYCHOLOGY_CONSULTATION);
    });

    it("lanza NotFoundException para etapas no publicadas o inexistentes", async () => {
      prismaMock.simulatorStage.findFirst.mockResolvedValue(null);

      await expect(
        service.getStageByCode("NON_EXISTENT_STAGE"),
      ).rejects.toThrow(NotFoundException);
    });

    it("lanza NotFoundException para etapas en estado DRAFT aunque existan en BD", async () => {
      // Prisma filtra por PUBLISHED, así que un DRAFT retorna null
      prismaMock.simulatorStage.findFirst.mockResolvedValue(null);

      await expect(
        service.getStageByCode(SimulatorStageCode.REGISTRATION),
      ).rejects.toThrow(NotFoundException);
    });

    it("filtra escenarios no publicados dentro de la etapa específica", async () => {
      const stage = mockPublishedStage(
        SimulatorStageCode.WAITING_ROOM,
        3,
        [
          mockPublishedScenario("scen-pub", 1),
          {
            ...mockPublishedScenario("scen-archived", 2),
            status: SimulatorStatus.ARCHIVED,
          },
        ],
      );
      prismaMock.simulatorStage.findFirst.mockResolvedValue(stage);

      const result = await service.getStageByCode(
        SimulatorStageCode.WAITING_ROOM,
      );

      expect(result.scenarios).toHaveLength(1);
      expect(result.scenarios[0].code).toBe("scen-pub");
    });
  });
});
