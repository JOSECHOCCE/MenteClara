import { Injectable, Inject, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  SimulatorStatus,
  CANONICAL_SIMULATOR_DISCLAIMER,
  type SimulatorStagesResponseDto,
  type SimulatorStageItem,
  type SimulatorScenarioItem,
} from "@campusmente/contracts";

@Injectable()
export class SimulatorService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  /**
   * Retorna el recorrido completo del simulador de primera visita.
   * Solo etapas y escenarios en estado PUBLISHED.
   * RF-SIM-01..05, HU-SIM-02/CA-01, RF-SIM-05/CA-01.
   */
  async getStages(): Promise<SimulatorStagesResponseDto> {
    const stages = await this.prisma.simulatorStage.findMany({
      where: { status: SimulatorStatus.PUBLISHED },
      include: {
        scenarios: {
          orderBy: { displayOrder: "asc" },
        },
      },
      orderBy: { displayOrder: "asc" },
    });

    return {
      stages: stages.map((stage) => this.mapStage(stage)),
      disclaimer: CANONICAL_SIMULATOR_DISCLAIMER,
      version: this.deriveVersion(stages),
    };
  }

  /**
   * Retorna una etapa específica publicada por su código.
   * Navegación libre e independiente: no requiere haber visitado etapas previas.
   * RF-SIM-03/CA-03, HU-SIM-05/CA-01.
   */
  async getStageByCode(code: string): Promise<SimulatorStageItem> {
    const stage = await this.prisma.simulatorStage.findFirst({
      where: {
        code,
        status: SimulatorStatus.PUBLISHED,
      },
      include: {
        scenarios: {
          orderBy: { displayOrder: "asc" },
        },
      },
    });

    if (!stage) {
      throw new NotFoundException(
        "Etapa del simulador no encontrada o no disponible.",
      );
    }

    return this.mapStage(stage);
  }

  /**
   * Mapea un registro Prisma de etapa a la interfaz del contrato,
   * filtrando escenarios no publicados.
   */
  private mapStage(stage: any): SimulatorStageItem {
    const publishedScenarios = (stage.scenarios ?? []).filter(
      (s: any) => s.status === SimulatorStatus.PUBLISHED,
    );

    return {
      id: stage.id,
      code: stage.code,
      title: stage.title,
      descriptionMarkdown: stage.descriptionMarkdown,
      displayOrder: stage.displayOrder,
      status: stage.status,
      contentVersion: stage.contentVersion,
      sourceReference: stage.sourceReference,
      isInstitutionalValidationPending: stage.isInstitutionalValidationPending,
      requiresInPersonRegistration: stage.requiresInPersonRegistration,
      hasDigitalBooking: stage.hasDigitalBooking,
      scenarios: publishedScenarios.map(
        (sc: any): SimulatorScenarioItem => ({
          id: sc.id,
          stageId: sc.stageId,
          code: sc.code,
          title: sc.title,
          promptMarkdown: sc.promptMarkdown,
          guidanceMarkdown: sc.guidanceMarkdown,
          suggestedPhrase: sc.suggestedPhrase,
          isSuggestedPhraseOptional: sc.isSuggestedPhraseOptional,
          displayOrder: sc.displayOrder,
          status: sc.status,
          isInstitutionalValidationPending:
            sc.isInstitutionalValidationPending,
          hasConfidentialityLimitsDisclaimer:
            sc.hasConfidentialityLimitsDisclaimer,
          createdAt: sc.createdAt,
          updatedAt: sc.updatedAt,
        }),
      ),
      createdAt: stage.createdAt,
      updatedAt: stage.updatedAt,
    };
  }

  /**
   * Deriva una versión compuesta a partir de las versiones de contenido de las etapas.
   */
  private deriveVersion(
    stages: { contentVersion: string }[],
  ): string {
    if (stages.length === 0) return "0.0.0";
    const versions = stages.map((s) => s.contentVersion);
    return versions.join("+");
  }
}
