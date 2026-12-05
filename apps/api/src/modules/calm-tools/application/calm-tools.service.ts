import {
  CognitiveReframerAiOutputSchema,
  type CalmToolHistoryResponse,
  type CognitiveReframerRequest,
  type CognitiveReframerResponse,
  type CreateCalmToolSessionRequest,
  type CreateCalmToolSessionResponse,
} from '@campusmente/contracts';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../../../core/audit/audit-log.service';
import { CRYPTO_PORT, CryptoPort } from '../../../core/ports/crypto.port';
import { CompoundAiOrchestrator } from '../../ai-safety/application/compound-ai.orchestrator';
import {
  CRISIS_CONTAINMENT_PROTOCOL,
  evaluateCrisisFirewall,
} from '../../screening/domain/crisis-firewall';
import { sanitizeStudentFreeText } from '../../screening/domain/screening-narrative.helper';
import {
  buildCognitiveReframerPrompts,
  buildDeterministicCognitiveReframerFallback,
  computeCalmToolHistorySummary,
  extractCognitiveReframerTextFields,
} from '../domain/cognitive-reframer.helper';
import {
  CALM_TOOLS_REPOSITORY_PORT,
  CalmToolsRepositoryPort,
} from './ports/calm-tools-repository.port';

function cloneCrisisProtocol() {
  return {
    emergencyContacts: CRISIS_CONTAINMENT_PROTOCOL.emergencyContacts.map((c) => ({ ...c })),
    safetySteps: [...CRISIS_CONTAINMENT_PROTOCOL.safetySteps],
    groundingBreathing: CRISIS_CONTAINMENT_PROTOCOL.groundingBreathing,
  };
}

function computeDistressDelta(pre: number | null, post: number | null): number | null {
  if (pre === null || post === null) {
    return null;
  }
  return pre - post;
}

@Injectable()
export class CalmToolsService {
  constructor(
    @Inject(CALM_TOOLS_REPOSITORY_PORT)
    private readonly calmToolsRepository: CalmToolsRepositoryPort,
    @Inject(CRYPTO_PORT)
    private readonly cryptoPort: CryptoPort,
    @Inject(CompoundAiOrchestrator)
    private readonly aiOrchestrator: CompoundAiOrchestrator,
    @Inject(AuditLogService)
    private readonly auditLogService: AuditLogService,
  ) {}

  async createSession(
    userId: string,
    dto: CreateCalmToolSessionRequest,
    clientIp: string | null,
  ): Promise<CreateCalmToolSessionResponse> {
    if (dto.screeningId) {
      const ownsScreening = await this.calmToolsRepository.verifyScreeningOwnership(
        dto.screeningId,
        userId,
      );
      if (!ownsScreening) {
        throw new NotFoundException('Tamizaje asociado no encontrado para el estudiante.');
      }
    }

    const freeTextFragments = [
      dto.groundingMeta?.reflectionNote ?? '',
      dto.unblockerMeta?.overwhelmingTask ?? '',
      ...(dto.unblockerMeta?.microSteps.map((s) => s.label) ?? []),
    ]
      .join(' ')
      .trim();

    if (freeTextFragments.length > 0) {
      const crisis = evaluateCrisisFirewall({
        phq9Item9: 0,
        safetyDirectConfirmation: 0,
        freeText: freeTextFragments,
      });
      if (crisis.triggered) {
        await this.auditLogService.recordEvent({
          actorUserId: userId,
          actorRole: 'STUDENT',
          action: 'CALM_TOOL_CRISIS_INTERCEPTED',
          resourceType: 'CALM_TOOL_SESSION',
          resourceId: dto.screeningId ?? null,
          outcome: 'SUCCESS',
          ipAddress: clientIp,
          metadata: {
            toolType: dto.toolType,
            triggerSource: crisis.triggerSource,
          },
        });

        return {
          sessionId: null,
          toolType: dto.toolType,
          crisisDetected: true,
          crisisProtocol: cloneCrisisProtocol(),
          preDistressLevel: dto.preDistressLevel ?? null,
          postDistressLevel: dto.postDistressLevel ?? null,
          distressDelta: computeDistressDelta(
            dto.preDistressLevel ?? null,
            dto.postDistressLevel ?? null,
          ),
          completed: false,
          durationSeconds: dto.durationSeconds ?? null,
          hasEncryptedPayload: false,
          createdAt: new Date().toISOString(),
        };
      }
    }

    let structuredPayloadEncrypted: string | null = null;
    let encryptionKeyVersion: number | null = null;

    if (!dto.ephemeralMode) {
      const structuredData: Record<string, unknown> = {};
      if (dto.breathingMeta) structuredData['breathingMeta'] = dto.breathingMeta;
      if (dto.groundingMeta) structuredData['groundingMeta'] = dto.groundingMeta;
      if (dto.unblockerMeta) structuredData['unblockerMeta'] = dto.unblockerMeta;

      if (Object.keys(structuredData).length > 0) {
        structuredPayloadEncrypted = await this.cryptoPort.encryptText(
          JSON.stringify(structuredData),
          `calm-tool:payload:${userId}`,
        );
        encryptionKeyVersion = this.cryptoPort.getActiveKeyVersion();
      }
    }

    const pre = dto.preDistressLevel ?? null;
    const post = dto.postDistressLevel ?? null;
    const created = await this.calmToolsRepository.createSession({
      userId,
      screeningId: dto.screeningId ?? null,
      toolType: dto.toolType,
      preDistressLevel: pre,
      postDistressLevel: post,
      structuredPayloadEncrypted,
      encryptionKeyVersion,
      completed: dto.completed,
      durationSeconds: dto.durationSeconds ?? null,
    });

    return {
      sessionId: created.id,
      toolType: dto.toolType,
      crisisDetected: false,
      crisisProtocol: null,
      preDistressLevel: pre,
      postDistressLevel: post,
      distressDelta: computeDistressDelta(pre, post),
      completed: dto.completed,
      durationSeconds: dto.durationSeconds ?? null,
      hasEncryptedPayload: structuredPayloadEncrypted !== null,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async runCognitiveReframer(
    userId: string,
    dto: CognitiveReframerRequest,
    clientIp: string | null,
  ): Promise<CognitiveReframerResponse> {
    if (dto.screeningId) {
      const ownsScreening = await this.calmToolsRepository.verifyScreeningOwnership(
        dto.screeningId,
        userId,
      );
      if (!ownsScreening) {
        throw new NotFoundException('Tamizaje asociado no encontrado para el estudiante.');
      }
    }

    const cleanSituation = sanitizeStudentFreeText(dto.situation) ?? dto.situation.trim();
    const cleanThought =
      sanitizeStudentFreeText(dto.automaticThought) ?? dto.automaticThought.trim();

    // Cortafuegos determinista de crisis ANTES de invocar el LLM (`RF-CAL-03 CA-01`)
    const crisis = evaluateCrisisFirewall({
      phq9Item9: 0,
      safetyDirectConfirmation: 0,
      freeText: `${cleanSituation} ${cleanThought}`,
    });

    if (crisis.triggered) {
      await this.auditLogService.recordEvent({
        actorUserId: userId,
        actorRole: 'STUDENT',
        action: 'COGNITIVE_REFRAMER_CRISIS_INTERCEPTED',
        resourceType: 'CALM_TOOL_SESSION',
        resourceId: dto.screeningId ?? null,
        outcome: 'SUCCESS',
        ipAddress: clientIp,
        metadata: {
          triggerSource: crisis.triggerSource,
          identifiedBias: dto.identifiedBias,
        },
      });

      return {
        sessionId: null,
        crisisDetected: true,
        crisisProtocol: cloneCrisisProtocol(),
        reframe: null,
        fallbackUsed: false,
        modelUsed: null,
        createdAt: new Date().toISOString(),
      };
    }

    const { systemPrompt, userPrompt } = buildCognitiveReframerPrompts({
      situation: cleanSituation,
      automaticThought: cleanThought,
      identifiedBias: dto.identifiedBias,
    });

    const aiResult = await this.aiOrchestrator.generateEthicallyValidated({
      tier: 'FAST',
      systemPrompt,
      userPrompt,
      schema: CognitiveReframerAiOutputSchema,
      extractTextFields: extractCognitiveReframerTextFields,
      fallbackFactory: () =>
        buildDeterministicCognitiveReframerFallback({ identifiedBias: dto.identifiedBias }),
      auditContext: {
        actorUserId: userId,
        actorRole: 'STUDENT',
        resourceType: 'CALM_TOOL_SESSION',
        resourceId: dto.screeningId ?? null,
      },
    });

    // Cifrado obligatorio en reposo del payload reflexivo (`RF-CAL-03 CA-02`)
    const structuredPayloadEncrypted = await this.cryptoPort.encryptText(
      JSON.stringify({
        situation: cleanSituation,
        automaticThought: cleanThought,
        identifiedBias: dto.identifiedBias,
        reframe: aiResult.data,
      }),
      `calm-tool:cognitive-reframer:${userId}`,
    );
    const encryptionKeyVersion = this.cryptoPort.getActiveKeyVersion();

    const created = await this.calmToolsRepository.createSession({
      userId,
      screeningId: dto.screeningId ?? null,
      toolType: 'COGNITIVE_REFRAMER',
      preDistressLevel: dto.preDistressLevel ?? null,
      postDistressLevel: dto.postDistressLevel ?? null,
      structuredPayloadEncrypted,
      encryptionKeyVersion,
      completed: true,
      durationSeconds: dto.durationSeconds ?? null,
    });

    return {
      sessionId: created.id,
      crisisDetected: false,
      crisisProtocol: null,
      reframe: aiResult.data,
      fallbackUsed: aiResult.telemetry.fallbackUsed,
      modelUsed: aiResult.telemetry.modelUsed,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async getHistory(userId: string, limit: number): Promise<CalmToolHistoryResponse> {
    const rows = await this.calmToolsRepository.listUserSessions(userId, limit);
    const summary = computeCalmToolHistorySummary(rows);

    return {
      sessions: rows.map((row) => ({
        sessionId: row.id,
        toolType: row.toolType,
        screeningId: row.screeningId,
        preDistressLevel: row.preDistressLevel,
        postDistressLevel: row.postDistressLevel,
        distressDelta: computeDistressDelta(row.preDistressLevel, row.postDistressLevel),
        completed: row.completed,
        durationSeconds: row.durationSeconds,
        hasEncryptedPayload: row.hasEncryptedPayload,
        createdAt: row.createdAt.toISOString(),
      })),
      summary,
    };
  }
}
