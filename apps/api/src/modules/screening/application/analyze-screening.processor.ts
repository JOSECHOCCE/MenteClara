import { ScreeningAiOutputSchema, type ScreeningSseEvent } from '@campusmente/contracts';
import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import { QUEUE_NAMES, QUEUE_PORT, QueuePort } from '../../../core/ports/queue.port';
import { CompoundAiOrchestrator } from '../../ai-safety/application/compound-ai.orchestrator';
import { extractScreeningOutputTextFields } from '../../ai-safety/domain/ethical-output.validator';
import { RAG_RETRIEVER_PORT, RagRetrieverPort } from '../../rag/application/ports/rag.port';
import type { ScreeningAssessment } from '../domain/psychometric-engine';
import {
  buildDeterministicScreeningFallback,
  buildScreeningPrompts,
} from '../domain/screening-narrative.helper';
import { SCREENING_EVENTS_PORT, ScreeningEventsPort } from './ports/screening-events.port';
import {
  SCREENING_REPOSITORY_PORT,
  ScreeningForWorkerRecord,
  ScreeningRepositoryPort,
} from './ports/screening-repository.port';
import type { AnalyzeScreeningJobPayload } from './screening.service';

const INSTRUMENT_BY_DIMENSION: Readonly<
  Record<string, ScreeningAssessment['dimensions'][number]['instrumentCode']>
> = {
  ANXIETY: 'GAD7',
  MOOD: 'PHQ9',
  ACADEMIC_BURNOUT: 'BURNOUT_UNSCH',
  SLEEP: 'SLEEP_BRIEF',
  ACUTE_RISK: 'SAFETY_CHECK',
};

const DIMENSION_QUERY_KEYWORDS: Readonly<Record<string, string>> = {
  ANXIETY: 'ansiedad exámenes parciales respiración',
  MOOD: 'ánimo desánimo activación conductual',
  ACADEMIC_BURNOUT: 'burnout sobrecarga académica agotamiento',
  SLEEP: 'insomnio sueño amanecidas descanso',
};

function buildRagQuery(record: ScreeningForWorkerRecord): {
  query: string;
  dimensionTags: string[];
} {
  const elevated = record.dimensions.filter(
    (d) => d.dimension !== 'ACUTE_RISK' && d.severity !== 'MINIMAL',
  );
  const dimensionTags = elevated.map((d) => d.dimension);
  const keywordParts = elevated
    .map((d) => DIMENSION_QUERY_KEYWORDS[d.dimension] ?? '')
    .filter((s) => s.length > 0);
  const triggerParts = record.triggersSelected.slice(0, 4);

  const query = [...keywordParts, ...triggerParts].join(' ').trim();
  return {
    query: query.length > 0 ? query : 'bienestar universitario estrés académico descanso UNSCH',
    dimensionTags,
  };
}

@Injectable()
export class AnalyzeScreeningProcessor implements OnModuleInit {
  private readonly logger = new Logger(AnalyzeScreeningProcessor.name);
  private workerStarted = false;

  constructor(
    @Inject(SCREENING_REPOSITORY_PORT)
    private readonly screeningRepository: ScreeningRepositoryPort,
    @Inject(SCREENING_EVENTS_PORT)
    private readonly screeningEvents: ScreeningEventsPort,
    @Inject(RAG_RETRIEVER_PORT)
    private readonly ragRetriever: RagRetrieverPort,
    @Inject(CompoundAiOrchestrator)
    private readonly aiOrchestrator: CompoundAiOrchestrator,
    @Inject(QUEUE_PORT)
    private readonly queuePort: QueuePort,
    @Inject(CRYPTO_PORT)
    private readonly cryptoPort: CryptoPort,
  ) {}

  async onModuleInit(): Promise<void> {
    if (process.env['ENABLE_QUEUE_WORKERS'] === 'true') {
      await this.startWorker();
    }
  }

  async startWorker(): Promise<void> {
    if (this.workerStarted) {
      return;
    }
    this.workerStarted = true;
    try {
      await this.queuePort.registerWorker<AnalyzeScreeningJobPayload>(
        QUEUE_NAMES.ASSESSMENT_ANALYZE,
        async (job) => this.processScreening(job.data.screeningId),
      );
    } catch (error) {
      this.workerStarted = false;
      throw error;
    }
  }

  async processScreening(
    screeningId: string,
  ): Promise<{ screeningId: string; status: 'AI_COMPLETED' | 'AI_FALLBACK' | 'CRISIS_LOCKED' }> {
    const record = await this.screeningRepository.findScreeningForWorker(screeningId);
    if (!record) {
      throw new Error(`Screening ${screeningId} no encontrado para análisis IA.`);
    }

    if (record.status === 'CRISIS_LOCKED') {
      return { screeningId, status: 'CRISIS_LOCKED' };
    }

    let decryptedFreeText: string | null = null;
    if (record.freeTextEncrypted) {
      decryptedFreeText = await this.cryptoPort.decryptText(
        record.freeTextEncrypted,
        `screening:freetext:${record.userId}`,
      );
    }

    const { query, dimensionTags } = buildRagQuery(record);
    const ragChunks = await this.ragRetriever
      .retrieve({
        query,
        topK: 4,
        ...(dimensionTags.length > 0 ? { dimensionTags } : {}),
      })
      .catch((error: unknown) => {
        this.logger.warn(
          `RAG retrieval degradado para screening=${screeningId}: ${error instanceof Error ? error.message : 'unknown'}`,
        );
        return [];
      });

    const assessmentSnapshot: ScreeningAssessment = {
      dimensions: record.dimensions.map((d) => ({
        dimension: d.dimension,
        instrumentCode: INSTRUMENT_BY_DIMENSION[d.dimension] ?? 'GAD7',
        rawScore: d.rawScore,
        maxScore: d.maxScore,
        normalizedPct: d.normalizedPct,
        severity: d.severity,
        interpretationKey: d.interpretationKey,
      })),
      overallRiskLevel: record.overallRiskLevel,
      status: 'SCORED',
      crisis: {
        triggered: false,
        triggerSources: [],
        triggerSource: null,
        matchedPatternIds: [],
        protocol: null,
      },
    };

    const ragSnippets = ragChunks.map((chunk) => ({
      chunkId: chunk.chunkId,
      title: chunk.title,
      dimensionTag: chunk.dimensionTag,
      sourceReference: chunk.sourceReference,
      content: chunk.content,
    }));

    const { systemPrompt, userPrompt } = buildScreeningPrompts({
      assessment: assessmentSnapshot,
      facultyName: record.facultyName,
      schoolName: record.schoolName,
      academicCycle: record.academicCycleSnapshot,
      triggersSelected: record.triggersSelected,
      sanitizedFreeText: decryptedFreeText,
      ragChunks: ragSnippets,
    });

    const aiResult = await this.aiOrchestrator.generateEthicallyValidated({
      tier: 'REASONING',
      systemPrompt,
      userPrompt,
      schema: ScreeningAiOutputSchema,
      extractTextFields: extractScreeningOutputTextFields,
      fallbackFactory: () =>
        buildDeterministicScreeningFallback({
          assessment: assessmentSnapshot,
          triggersSelected: record.triggersSelected,
          ragChunks: ragSnippets,
        }),
      auditContext: {
        actorUserId: record.userId,
        actorRole: 'STUDENT',
        resourceType: 'SCREENING',
        resourceId: record.id,
      },
    });

    const psychologistBriefEncrypted = await this.cryptoPort.encryptText(
      JSON.stringify(aiResult.data.psychologistBrief),
      `screening:psychologist-brief:${record.id}`,
    );
    const encryptionKeyVersion = this.cryptoPort.getActiveKeyVersion();

    const finalStatus = aiResult.telemetry.usedLocalFallback ? 'AI_FALLBACK' : 'AI_COMPLETED';
    const ragChunkIds = ragChunks.map((chunk) => chunk.chunkId);

    const saved = await this.screeningRepository.saveAiPreclinicalReport({
      screeningId: record.id,
      finalStatus,
      studentEmpathicSummary: aiResult.data.studentView.empathicReflection,
      dimensionConnections: aiResult.data.studentView.dimensionConnections,
      primaryAcademicStressors: aiResult.data.psychologistBrief.primaryAcademicStressors,
      suggestUnschVisit: aiResult.data.studentView.suggestUnschVisit,
      practicalNextStep: aiResult.data.studentView.practicalNextStep,
      recommendedTools: aiResult.data.studentView.recommendedTools,
      ragChunkIds,
      psychologistBriefEncrypted,
      encryptionKeyVersion,
      modelUsed: aiResult.telemetry.modelUsed,
      tierUsed: aiResult.telemetry.tierUsed,
      gatewayCached: aiResult.telemetry.gatewayCached,
      latencyMs: aiResult.telemetry.latencyMs,
      totalTokens: aiResult.telemetry.totalTokens,
      fallbackUsed: aiResult.telemetry.fallbackUsed,
    });

    const ssePayload: ScreeningSseEvent = {
      event: finalStatus === 'AI_COMPLETED' ? 'ai.completed' : 'ai.fallback',
      screeningId: record.id,
      status: finalStatus,
      emittedAt: new Date().toISOString(),
      aiReport: {
        empathicReflection: aiResult.data.studentView.empathicReflection,
        dimensionConnections: aiResult.data.studentView.dimensionConnections,
        recommendedTools: aiResult.data.studentView.recommendedTools,
        suggestUnschVisit: aiResult.data.studentView.suggestUnschVisit,
        practicalNextStep: aiResult.data.studentView.practicalNextStep,
        ragChunkIds,
        modelUsed: aiResult.telemetry.modelUsed,
        tierUsed: aiResult.telemetry.tierUsed,
        fallbackUsed: aiResult.telemetry.fallbackUsed,
        createdAt: saved.createdAt.toISOString(),
      },
    };

    await this.screeningEvents.publishScreeningEvent(record.id, ssePayload);
    return { screeningId: record.id, status: finalStatus };
  }
}
