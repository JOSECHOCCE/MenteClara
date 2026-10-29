import { Injectable, Inject, NotFoundException, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  SimulatorStatus,
  CANONICAL_SIMULATOR_DISCLAIMER,
  type SimulatorStagesResponseDto,
  type SimulatorStageItem,
  type SimulatorScenarioItem,
  type RecordSimulatorEventInput,
  type SimulatorAggregatedMetricsDto,
  validateSimulatorEventPayload,
  assertAdvanceDoesNotImplyRealVisit,
  assertAggregatedMetricsDoNotExposePii,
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
   * Registra un evento de avance o consulta en el simulador de forma idempotente y minimizada.
   * CM-SIM-004 / S3 / RF-SIM-07 / RNF-SEC-04.
   * Prohibición absoluta de texto libre o datos personales de salud.
   * Reintento con mismo eventId no duplica.
   */
  async recordEvent(
    input: RecordSimulatorEventInput,
    userId?: string,
  ): Promise<{ idempotent: boolean; event: any }> {
    const validation = validateSimulatorEventPayload(input);
    if (!validation.valid) {
      throw new BadRequestException(validation.errors.join("; "));
    }

    assertAdvanceDoesNotImplyRealVisit(input.eventCode);

    // Idempotencia estricta por eventId
    const existing = await this.prisma.simulatorProgressEvent.findUnique({
      where: { eventId: input.eventId },
    });

    if (existing) {
      return {
        idempotent: true,
        event: existing,
      };
    }

    const event = await this.prisma.simulatorProgressEvent.create({
      data: {
        eventId: input.eventId,
        userId: userId ?? null,
        eventCode: input.eventCode,
        stageCode: input.stageCode ?? null,
        scenarioCode: input.scenarioCode ?? null,
        stepNumber: input.stepNumber ?? null,
        contentVersion: input.contentVersion ?? null,
        clientTimestamp: input.clientTimestamp ? new Date(input.clientTimestamp) : null,
      },
    });

    return {
      idempotent: false,
      event,
    };
  }

  /**
   * Consulta métricas agregadas anónimas del simulador (RF-SIM-07/CA-01).
   * Garantiza que no se revele ninguna identidad individual ni texto personal.
   */
  async getAggregatedMetrics(): Promise<SimulatorAggregatedMetricsDto> {
    const totalEvents = await this.prisma.simulatorProgressEvent.count();

    const byEventCode = await this.prisma.simulatorProgressEvent.groupBy({
      by: ["eventCode"],
      _count: { eventCode: true },
    });

    const byStageCode = await this.prisma.simulatorProgressEvent.groupBy({
      by: ["stageCode"],
      where: { stageCode: { not: null } },
      _count: { stageCode: true },
    });

    const byScenarioCode = await this.prisma.simulatorProgressEvent.groupBy({
      by: ["scenarioCode"],
      where: { scenarioCode: { not: null } },
      _count: { scenarioCode: true },
    });

    const eventsByCode: Record<string, number> = {};
    for (const item of byEventCode) {
      eventsByCode[item.eventCode] = item._count.eventCode;
    }

    const stageViews: Record<string, number> = {};
    for (const item of byStageCode) {
      if (item.stageCode) {
        stageViews[item.stageCode] = item._count.stageCode;
      }
    }

    const scenarioViews: Record<string, number> = {};
    for (const item of byScenarioCode) {
      if (item.scenarioCode) {
        scenarioViews[item.scenarioCode] = item._count.scenarioCode;
      }
    }

    const metrics: SimulatorAggregatedMetricsDto = {
      totalEvents,
      eventsByCode,
      stageViews,
      scenarioViews,
      generatedAt: new Date().toISOString(),
    };

    assertAggregatedMetricsDoNotExposePii(metrics);

    return metrics;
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
