import { randomUUID } from 'node:crypto';
import type {
  CreateScreeningRequest,
  CreateScreeningResponse,
  CrisisAckResponse,
  ListScreeningsResponse,
  ScreeningDetailResponse,
  ScreeningSseEvent,
  ScreeningStudentAiReportDto,
} from '@campusmente/contracts';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../../../core/audit/audit-log.service';
import { DomainHttpException } from '../../../core/http/domain-http.exception';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import { QUEUE_NAMES, QUEUE_PORT, QueuePort } from '../../../core/ports/queue.port';
import { CRISIS_CONTAINMENT_PROTOCOL } from '../domain/crisis-firewall';
import { assessScreening } from '../domain/psychometric-engine';
import { sanitizeStudentFreeText } from '../domain/screening-narrative.helper';
import { SCREENING_EVENTS_PORT, ScreeningEventsPort } from './ports/screening-events.port';
import {
  SCREENING_REPOSITORY_PORT,
  ScreeningAnswerInput,
  ScreeningRepositoryPort,
  StoredAiReportStudentView,
} from './ports/screening-repository.port';

export interface AnalyzeScreeningJobPayload {
  screeningId: string;
  userId: string;
}

function buildScreeningAnswers(dto: CreateScreeningRequest): ScreeningAnswerInput[] {
  const answers: ScreeningAnswerInput[] = [];
  dto.gad7.forEach((rawValue, idx) => {
    answers.push({ instrumentCode: 'GAD7', questionCode: `GAD7_Q${idx + 1}`, rawValue });
  });
  dto.phq9.forEach((rawValue, idx) => {
    answers.push({ instrumentCode: 'PHQ9', questionCode: `PHQ9_Q${idx + 1}`, rawValue });
  });
  dto.burnoutUnsch.forEach((rawValue, idx) => {
    answers.push({
      instrumentCode: 'BURNOUT_UNSCH',
      questionCode: `BURNOUT_Q${idx + 1}`,
      rawValue,
    });
  });
  dto.sleepBrief.forEach((rawValue, idx) => {
    answers.push({ instrumentCode: 'SLEEP_BRIEF', questionCode: `SLEEP_Q${idx + 1}`, rawValue });
  });
  return answers;
}

function toStudentAiReportDto(
  report: StoredAiReportStudentView | null,
): ScreeningStudentAiReportDto | null {
  if (!report) {
    return null;
  }
  return {
    empathicReflection: report.empathicReflection,
    dimensionConnections: report.dimensionConnections,
    recommendedTools: report.recommendedTools,
    suggestUnschVisit: report.suggestUnschVisit,
    practicalNextStep: report.practicalNextStep,
    ragChunkIds: report.ragChunkIds,
    modelUsed: report.modelUsed,
    tierUsed: report.tierUsed,
    fallbackUsed: report.fallbackUsed,
    createdAt: report.createdAt.toISOString(),
  };
}

function cloneCrisisProtocol() {
  return {
    emergencyContacts: CRISIS_CONTAINMENT_PROTOCOL.emergencyContacts.map((c) => ({ ...c })),
    safetySteps: [...CRISIS_CONTAINMENT_PROTOCOL.safetySteps],
    groundingBreathing: CRISIS_CONTAINMENT_PROTOCOL.groundingBreathing,
  };
}

@Injectable()
export class ScreeningService {
  constructor(
    @Inject(SCREENING_REPOSITORY_PORT)
    private readonly screeningRepository: ScreeningRepositoryPort,
    @Inject(SCREENING_EVENTS_PORT)
    private readonly screeningEvents: ScreeningEventsPort,
    @Inject(QUEUE_PORT) private readonly queuePort: QueuePort,
    @Inject(CRYPTO_PORT) private readonly cryptoPort: CryptoPort,
    @Inject(AuditLogService) private readonly auditLogService: AuditLogService,
  ) {}

  async createScreening(
    userId: string,
    dto: CreateScreeningRequest,
    clientIp: string | null,
  ): Promise<CreateScreeningResponse> {
    const sanitizedFreeText = sanitizeStudentFreeText(dto.freeText);

    const assessment = assessScreening(
      {
        gad7: dto.gad7,
        phq9: dto.phq9,
        burnoutUnsch: dto.burnoutUnsch,
        sleepBrief: dto.sleepBrief,
        safetyDirectConfirmation: dto.safetyDirectConfirmation,
      },
      { freeText: sanitizedFreeText },
    );

    const [academicSnapshot, freeTextEncrypted] = await Promise.all([
      this.screeningRepository.getStudentAcademicSnapshot(userId),
      sanitizedFreeText !== null
        ? this.cryptoPort.encryptText(sanitizedFreeText, `screening:freetext:${userId}`)
        : Promise.resolve<string | null>(null),
    ]);
    if (!academicSnapshot) {
      throw new DomainHttpException(
        400,
        'VALIDATION_ERROR',
        'El perfil del estudiante debe tener una escuela profesional UNSCH asignada para registrar un tamizaje.',
      );
    }

    const encryptionKeyVersion =
      freeTextEncrypted !== null ? this.cryptoPort.getActiveKeyVersion() : null;
    const screeningId = randomUUID();
    const plannedAiJobId = assessment.crisis.triggered ? null : `assessment-analyze-${screeningId}`;

    const created = await this.screeningRepository.createScreening({
      id: screeningId,
      userId,
      schoolIdSnapshot: academicSnapshot.schoolId,
      academicCycleSnapshot: academicSnapshot.academicCycle,
      status: assessment.status,
      overallRiskLevel: assessment.overallRiskLevel,
      triggersSelected: dto.triggersSelected,
      freeTextEncrypted,
      encryptionKeyVersion,
      aiJobId: plannedAiJobId,
      answers: buildScreeningAnswers(dto),
      dimensions: assessment.dimensions.map((d) => ({
        dimension: d.dimension,
        rawScore: d.rawScore,
        maxScore: d.maxScore,
        normalizedPct: d.normalizedPct,
        severity: d.severity,
        interpretationKey: d.interpretationKey,
      })),
      crisisTriggerSource: assessment.crisis.triggerSource,
    });

    if (assessment.crisis.triggered) {
      await this.screeningEvents.publishScreeningEvent(created.id, {
        event: 'crisis.locked',
        screeningId: created.id,
        status: 'CRISIS_LOCKED',
        emittedAt: new Date().toISOString(),
        aiReport: null,
      });

      await this.auditLogService.recordEvent({
        actorUserId: userId,
        actorRole: 'STUDENT',
        action: 'CRISIS_LOCKED_TRIGGERED',
        resourceType: 'SCREENING',
        resourceId: created.id,
        outcome: 'SUCCESS',
        ipAddress: clientIp,
        metadata: {
          triggerSource: assessment.crisis.triggerSource,
        },
      });

      return {
        screeningId: created.id,
        status: 'CRISIS_LOCKED',
        overallRiskLevel: 'CRISIS',
        crisisDetected: true,
        dimensions: assessment.dimensions.map((d) => ({
          dimension: d.dimension,
          rawScore: d.rawScore,
          maxScore: d.maxScore,
          normalizedPct: d.normalizedPct,
          severity: d.severity,
          interpretationKey: d.interpretationKey,
        })),
        aiAnalysis: {
          status: 'NOT_APPLICABLE',
          streamUrl: null,
        },
        crisisProtocol: cloneCrisisProtocol(),
        completedAt: created.completedAt.toISOString(),
      };
    }

    await this.queuePort.enqueue<AnalyzeScreeningJobPayload>(
      QUEUE_NAMES.ASSESSMENT_ANALYZE,
      {
        screeningId: created.id,
        userId,
      },
      {
        jobId: plannedAiJobId!,
      },
    );

    return {
      screeningId: created.id,
      status: 'SCORED',
      overallRiskLevel: assessment.overallRiskLevel,
      crisisDetected: false,
      dimensions: assessment.dimensions.map((d) => ({
        dimension: d.dimension,
        rawScore: d.rawScore,
        maxScore: d.maxScore,
        normalizedPct: d.normalizedPct,
        severity: d.severity,
        interpretationKey: d.interpretationKey,
      })),
      aiAnalysis: {
        status: 'PROCESSING',
        streamUrl: `/api/v1/screenings/${created.id}/stream`,
      },
      crisisProtocol: null,
      completedAt: created.completedAt.toISOString(),
    };
  }

  async listStudentScreenings(
    userId: string,
    page: number,
    limit: number,
  ): Promise<ListScreeningsResponse> {
    const result = await this.screeningRepository.listStudentScreenings(userId, page, limit);
    return {
      items: result.items.map((item) => ({
        screeningId: item.id,
        status: item.status,
        overallRiskLevel: item.overallRiskLevel,
        crisisDetected: item.status === 'CRISIS_LOCKED' || item.crisisEvent !== null,
        triggersSelected: item.triggersSelected,
        dimensions: item.dimensions,
        hasAiReport: item.aiReport !== null,
        completedAt: item.completedAt.toISOString(),
      })),
      page,
      limit,
      total: result.total,
      totalPages: result.total === 0 ? 0 : Math.ceil(result.total / limit),
    };
  }

  async getStudentScreeningDetail(
    userId: string,
    screeningId: string,
  ): Promise<ScreeningDetailResponse> {
    const row = await this.screeningRepository.findStudentScreeningById(screeningId, userId);
    if (!row) {
      throw new NotFoundException('Evaluación no encontrada para el estudiante autenticado.');
    }

    return {
      screeningId: row.id,
      status: row.status,
      overallRiskLevel: row.overallRiskLevel,
      crisisDetected: row.status === 'CRISIS_LOCKED' || row.crisisEvent !== null,
      schoolIdSnapshot: row.schoolIdSnapshot,
      academicCycleSnapshot: row.academicCycleSnapshot,
      triggersSelected: row.triggersSelected,
      dimensions: row.dimensions,
      aiReport: toStudentAiReportDto(row.aiReport),
      crisis: row.crisisEvent
        ? {
            triggerSource: row.crisisEvent.triggerSource,
            acknowledgedResourcesAt: row.crisisEvent.acknowledgedResourcesAt
              ? row.crisisEvent.acknowledgedResourcesAt.toISOString()
              : null,
            protocol: cloneCrisisProtocol(),
          }
        : null,
      completedAt: row.completedAt.toISOString(),
    };
  }

  async acknowledgeCrisis(
    userId: string,
    screeningId: string,
    clientIp: string | null,
  ): Promise<CrisisAckResponse> {
    const now = new Date();
    const ack = await this.screeningRepository.acknowledgeCrisisResources(screeningId, userId, now);
    if (!ack) {
      throw new NotFoundException('No existe un evento de crisis asociado a esta evaluación.');
    }

    await this.auditLogService.recordEvent({
      actorUserId: userId,
      actorRole: 'STUDENT',
      action: 'CRISIS_RESOURCES_ACKNOWLEDGED',
      resourceType: 'SCREENING',
      resourceId: screeningId,
      outcome: 'SUCCESS',
      ipAddress: clientIp,
      metadata: {
        acknowledgedResourcesAt: ack.acknowledgedResourcesAt.toISOString(),
      },
    });

    return {
      screeningId,
      acknowledgedResourcesAt: ack.acknowledgedResourcesAt.toISOString(),
    };
  }

  /**
   * Valida propiedad del estudiante y devuelve el evento terminal si ya está disponible
   * en Redis (`mc:sse:state:{id}`) o en PostgreSQL (para reconexiones inmediatas).
   */
  async resolveTerminalStreamEvent(
    userId: string,
    screeningId: string,
  ): Promise<ScreeningSseEvent | null> {
    const row = await this.screeningRepository.findStudentScreeningById(screeningId, userId);
    if (!row) {
      throw new NotFoundException('Evaluación no encontrada para el estudiante autenticado.');
    }

    const cached = await this.screeningEvents.getLastScreeningEvent(screeningId);
    if (cached) {
      return cached;
    }

    if (row.status === 'CRISIS_LOCKED') {
      return {
        event: 'crisis.locked',
        screeningId: row.id,
        status: 'CRISIS_LOCKED',
        emittedAt: row.completedAt.toISOString(),
        aiReport: null,
      };
    }

    if (row.status === 'AI_COMPLETED' || row.status === 'AI_FALLBACK') {
      return {
        event: row.status === 'AI_COMPLETED' ? 'ai.completed' : 'ai.fallback',
        screeningId: row.id,
        status: row.status,
        emittedAt: (row.aiReport?.createdAt ?? row.completedAt).toISOString(),
        aiReport: toStudentAiReportDto(row.aiReport),
      };
    }

    return null;
  }
}
