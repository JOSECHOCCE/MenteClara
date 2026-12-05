import type {
  Dimension,
  DimensionSeverity,
  RecommendedToolCode,
  RiskLevel,
  ScreeningStatus,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  CreateScreeningRecordInput,
  PaginatedScreeningsResult,
  SaveAiReportInput,
  ScreeningDimensionRecord,
  ScreeningForWorkerRecord,
  ScreeningRepositoryPort,
  StoredAiReportStudentView,
  StoredScreeningDetail,
  StudentAcademicSnapshot,
} from '../../modules/screening/application/ports/screening-repository.port';
import { PrismaService } from '../database/prisma.service';

const DIMENSION_ORDER: Readonly<Record<Dimension, number>> = {
  ANXIETY: 0,
  MOOD: 1,
  ACADEMIC_BURNOUT: 2,
  SLEEP: 3,
  ACUTE_RISK: 4,
};

interface StoredStressorsEnvelope {
  primaryAcademicStressors?: unknown;
  dimensionConnections?: unknown;
  suggestUnschVisit?: unknown;
  practicalNextStep?: unknown;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string');
}

function asRecommendedTools(value: unknown): RecommendedToolCode[] {
  const valid = new Set<RecommendedToolCode>([
    'BREATHING',
    'GROUNDING_54321',
    'COGNITIVE_REFRAMER',
    'ACADEMIC_UNBLOCKER',
  ]);
  return asStringArray(value).filter((item): item is RecommendedToolCode =>
    valid.has(item as RecommendedToolCode),
  );
}

function sortDimensions(rows: ScreeningDimensionRecord[]): ScreeningDimensionRecord[] {
  return [...rows].sort((a, b) => DIMENSION_ORDER[a.dimension] - DIMENSION_ORDER[b.dimension]);
}

function mapAiReportStudentView(
  report: {
    studentEmpathicSummary: string;
    identifiedStressors: Prisma.JsonValue;
    recommendedTools: Prisma.JsonValue;
    ragChunkIds: Prisma.JsonValue;
    modelUsed: string;
    tierUsed: string;
    fallbackUsed: boolean;
    createdAt: Date;
  } | null,
): StoredAiReportStudentView | null {
  if (!report) {
    return null;
  }

  let dimensionConnections: string[] = [];
  let suggestUnschVisit = false;
  let practicalNextStep = '';

  if (
    report.identifiedStressors &&
    typeof report.identifiedStressors === 'object' &&
    !Array.isArray(report.identifiedStressors)
  ) {
    const envelope = report.identifiedStressors as StoredStressorsEnvelope;
    dimensionConnections = asStringArray(envelope.dimensionConnections);
    suggestUnschVisit = envelope.suggestUnschVisit === true;
    practicalNextStep =
      typeof envelope.practicalNextStep === 'string' ? envelope.practicalNextStep : '';
  }

  return {
    empathicReflection: report.studentEmpathicSummary,
    dimensionConnections,
    recommendedTools: asRecommendedTools(report.recommendedTools),
    suggestUnschVisit,
    practicalNextStep,
    ragChunkIds: asStringArray(report.ragChunkIds),
    modelUsed: report.modelUsed,
    tierUsed: report.tierUsed,
    fallbackUsed: report.fallbackUsed,
    createdAt: report.createdAt,
  };
}

@Injectable()
export class PrismaScreeningRepository implements ScreeningRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getStudentAcademicSnapshot(userId: string): Promise<StudentAcademicSnapshot | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        schoolId: true,
        academicCycle: true,
        school: {
          select: {
            name: true,
            faculty: {
              select: { name: true },
            },
          },
        },
      },
    });

    if (!user || !user.schoolId || !user.school) {
      return null;
    }

    return {
      schoolId: user.schoolId,
      schoolName: user.school.name,
      facultyName: user.school.faculty.name,
      academicCycle: user.academicCycle,
    };
  }

  async createScreening(
    input: CreateScreeningRecordInput,
  ): Promise<{ id: string; completedAt: Date }> {
    return this.prisma.screening.create({
      data: {
        ...(input.id ? { id: input.id } : {}),
        userId: input.userId,
        schoolIdSnapshot: input.schoolIdSnapshot,
        academicCycleSnapshot: input.academicCycleSnapshot,
        status: input.status,
        overallRiskLevel: input.overallRiskLevel,
        triggersSelected: input.triggersSelected,
        freeTextEncrypted: input.freeTextEncrypted,
        encryptionKeyVersion: input.encryptionKeyVersion,
        ...(input.aiJobId !== undefined ? { aiJobId: input.aiJobId } : {}),
        answers: {
          createMany: {
            data: input.answers.map((answer) => ({
              instrumentCode: answer.instrumentCode,
              questionCode: answer.questionCode,
              rawValue: answer.rawValue,
            })),
          },
        },
        dimensionScores: {
          createMany: {
            data: input.dimensions.map((dim) => ({
              dimension: dim.dimension,
              rawScore: dim.rawScore,
              maxScore: dim.maxScore,
              normalizedPct: dim.normalizedPct,
              severity: dim.severity,
              interpretationKey: dim.interpretationKey,
            })),
          },
        },
        ...(input.crisisTriggerSource !== null
          ? {
              crisisEvent: {
                create: {
                  userId: input.userId,
                  triggerSource: input.crisisTriggerSource,
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        completedAt: true,
      },
    });
  }

  async updateAiJobId(screeningId: string, aiJobId: string): Promise<void> {
    await this.prisma.screening.update({
      where: { id: screeningId },
      data: { aiJobId },
    });
  }

  async findStudentScreeningById(
    screeningId: string,
    userId: string,
  ): Promise<StoredScreeningDetail | null> {
    const row = await this.prisma.screening.findFirst({
      where: { id: screeningId, userId },
      select: {
        id: true,
        userId: true,
        schoolIdSnapshot: true,
        academicCycleSnapshot: true,
        status: true,
        overallRiskLevel: true,
        triggersSelected: true,
        completedAt: true,
        dimensionScores: {
          select: {
            dimension: true,
            rawScore: true,
            maxScore: true,
            normalizedPct: true,
            severity: true,
            interpretationKey: true,
          },
        },
        aiReport: {
          select: {
            studentEmpathicSummary: true,
            identifiedStressors: true,
            recommendedTools: true,
            ragChunkIds: true,
            modelUsed: true,
            tierUsed: true,
            fallbackUsed: true,
            createdAt: true,
          },
        },
        crisisEvent: {
          select: {
            triggerSource: true,
            acknowledgedResourcesAt: true,
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      userId: row.userId,
      schoolIdSnapshot: row.schoolIdSnapshot,
      academicCycleSnapshot: row.academicCycleSnapshot,
      status: row.status as ScreeningStatus,
      overallRiskLevel: row.overallRiskLevel as RiskLevel,
      triggersSelected: asStringArray(row.triggersSelected),
      completedAt: row.completedAt,
      dimensions: sortDimensions(
        row.dimensionScores.map((d) => ({
          dimension: d.dimension as Dimension,
          rawScore: d.rawScore,
          maxScore: d.maxScore,
          normalizedPct: Number(d.normalizedPct),
          severity: d.severity as DimensionSeverity,
          interpretationKey: d.interpretationKey,
        })),
      ),
      aiReport: mapAiReportStudentView(row.aiReport),
      crisisEvent: row.crisisEvent
        ? {
            triggerSource: row.crisisEvent.triggerSource,
            acknowledgedResourcesAt: row.crisisEvent.acknowledgedResourcesAt,
          }
        : null,
    };
  }

  async listStudentScreenings(
    userId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedScreeningsResult> {
    const skip = (page - 1) * limit;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.screening.count({ where: { userId } }),
      this.prisma.screening.findMany({
        where: { userId },
        orderBy: [{ completedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        select: {
          id: true,
          userId: true,
          schoolIdSnapshot: true,
          academicCycleSnapshot: true,
          status: true,
          overallRiskLevel: true,
          triggersSelected: true,
          completedAt: true,
          dimensionScores: {
            select: {
              dimension: true,
              rawScore: true,
              maxScore: true,
              normalizedPct: true,
              severity: true,
              interpretationKey: true,
            },
          },
          aiReport: {
            select: {
              studentEmpathicSummary: true,
              identifiedStressors: true,
              recommendedTools: true,
              ragChunkIds: true,
              modelUsed: true,
              tierUsed: true,
              fallbackUsed: true,
              createdAt: true,
            },
          },
          crisisEvent: {
            select: {
              triggerSource: true,
              acknowledgedResourcesAt: true,
            },
          },
        },
      }),
    ]);

    return {
      total,
      items: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        schoolIdSnapshot: row.schoolIdSnapshot,
        academicCycleSnapshot: row.academicCycleSnapshot,
        status: row.status as ScreeningStatus,
        overallRiskLevel: row.overallRiskLevel as RiskLevel,
        triggersSelected: asStringArray(row.triggersSelected),
        completedAt: row.completedAt,
        dimensions: sortDimensions(
          row.dimensionScores.map((d) => ({
            dimension: d.dimension as Dimension,
            rawScore: d.rawScore,
            maxScore: d.maxScore,
            normalizedPct: Number(d.normalizedPct),
            severity: d.severity as DimensionSeverity,
            interpretationKey: d.interpretationKey,
          })),
        ),
        aiReport: mapAiReportStudentView(row.aiReport),
        crisisEvent: row.crisisEvent
          ? {
              triggerSource: row.crisisEvent.triggerSource,
              acknowledgedResourcesAt: row.crisisEvent.acknowledgedResourcesAt,
            }
          : null,
      })),
    };
  }

  async findScreeningForWorker(screeningId: string): Promise<ScreeningForWorkerRecord | null> {
    const row = await this.prisma.screening.findUnique({
      where: { id: screeningId },
      select: {
        id: true,
        userId: true,
        status: true,
        overallRiskLevel: true,
        academicCycleSnapshot: true,
        triggersSelected: true,
        freeTextEncrypted: true,
        school: {
          select: {
            name: true,
            faculty: {
              select: { name: true },
            },
          },
        },
        dimensionScores: {
          select: {
            dimension: true,
            rawScore: true,
            maxScore: true,
            normalizedPct: true,
            severity: true,
            interpretationKey: true,
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      userId: row.userId,
      status: row.status as ScreeningStatus,
      overallRiskLevel: row.overallRiskLevel as RiskLevel,
      schoolName: row.school.name,
      facultyName: row.school.faculty.name,
      academicCycleSnapshot: row.academicCycleSnapshot,
      triggersSelected: asStringArray(row.triggersSelected),
      freeTextEncrypted: row.freeTextEncrypted,
      dimensions: sortDimensions(
        row.dimensionScores.map((d) => ({
          dimension: d.dimension as Dimension,
          rawScore: d.rawScore,
          maxScore: d.maxScore,
          normalizedPct: Number(d.normalizedPct),
          severity: d.severity as DimensionSeverity,
          interpretationKey: d.interpretationKey,
        })),
      ),
    };
  }

  async saveAiPreclinicalReport(input: SaveAiReportInput): Promise<{ createdAt: Date }> {
    const stressorsEnvelope: Prisma.InputJsonObject = {
      primaryAcademicStressors: input.primaryAcademicStressors,
      dimensionConnections: input.dimensionConnections,
      suggestUnschVisit: input.suggestUnschVisit,
      practicalNextStep: input.practicalNextStep,
    };

    return this.prisma.$transaction(async (tx) => {
      const saved = await tx.aiPreclinicalReport.upsert({
        where: { screeningId: input.screeningId },
        update: {
          studentEmpathicSummary: input.studentEmpathicSummary,
          identifiedStressors: stressorsEnvelope,
          recommendedTools: input.recommendedTools,
          ragChunkIds: input.ragChunkIds,
          psychologistBriefEncrypted: input.psychologistBriefEncrypted,
          encryptionKeyVersion: input.encryptionKeyVersion,
          modelUsed: input.modelUsed,
          tierUsed: input.tierUsed,
          gatewayCached: input.gatewayCached,
          latencyMs: input.latencyMs,
          totalTokens: input.totalTokens,
          fallbackUsed: input.fallbackUsed,
        },
        create: {
          screeningId: input.screeningId,
          studentEmpathicSummary: input.studentEmpathicSummary,
          identifiedStressors: stressorsEnvelope,
          recommendedTools: input.recommendedTools,
          ragChunkIds: input.ragChunkIds,
          psychologistBriefEncrypted: input.psychologistBriefEncrypted,
          encryptionKeyVersion: input.encryptionKeyVersion,
          modelUsed: input.modelUsed,
          tierUsed: input.tierUsed,
          gatewayCached: input.gatewayCached,
          latencyMs: input.latencyMs,
          totalTokens: input.totalTokens,
          fallbackUsed: input.fallbackUsed,
        },
        select: { createdAt: true },
      });

      await tx.screening.update({
        where: { id: input.screeningId },
        data: { status: input.finalStatus },
      });

      return saved;
    });
  }

  async acknowledgeCrisisResources(
    screeningId: string,
    userId: string,
    acknowledgedAt: Date,
  ): Promise<{ acknowledgedResourcesAt: Date } | null> {
    const existing = await this.prisma.crisisEvent.findFirst({
      where: { screeningId, userId },
      select: { id: true, acknowledgedResourcesAt: true },
    });

    if (!existing) {
      return null;
    }

    if (existing.acknowledgedResourcesAt) {
      return { acknowledgedResourcesAt: existing.acknowledgedResourcesAt };
    }

    const updated = await this.prisma.crisisEvent.update({
      where: { id: existing.id },
      data: { acknowledgedResourcesAt: acknowledgedAt },
      select: { acknowledgedResourcesAt: true },
    });

    return {
      acknowledgedResourcesAt: updated.acknowledgedResourcesAt ?? acknowledgedAt,
    };
  }
}
