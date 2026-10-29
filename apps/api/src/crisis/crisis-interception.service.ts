import { Injectable, Inject } from "@nestjs/common";
import {
  detectStructuredCriticalSignal,
  detectTextualCriticalSignal,
  StructuredCriticalSignalResult,
  TextualCriticalSignalResult,
  ActiveCrisisGuidanceResponse,
} from "@campusmente/contracts";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import { CrisisProtocolService } from "./crisis-protocol.service.js";
import {
  EvaluateStructuredAnswersDto,
  EvaluateFreeTextDto,
} from "./dto/interception.dto.js";

export interface StructuredEvaluationResponse {
  intercepted: boolean;
  outcome: "CRISIS" | "NORMAL";
  guidance?: ActiveCrisisGuidanceResponse;
  structuredResult?: StructuredCriticalSignalResult;
}

export interface FreeTextEvaluationResponse {
  intercepted: boolean;
  outcome: "CRISIS" | "NORMAL";
  blockLLM: boolean;
  guidance?: ActiveCrisisGuidanceResponse;
  textualResult?: TextualCriticalSignalResult;
}

/**
 * Servicio independiente de evaluación e intercepción de señales críticas.
 * DEC-P02, RF-CRISIS-01, RF-CRISIS-02, RF-RULE-04, RNF-REL-02, HU-EVAL-05, HU-CRISIS-01.
 */
@Injectable()
export class CrisisInterceptionService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(CrisisProtocolService)
    private readonly protocolService: CrisisProtocolService,
  ) {}

  /**
   * Evalúa respuestas estructuradas al guardar borrador o al enviar (DEC-P02, RF-CRISIS-01)
   */
  async evaluateStructuredAnswers(
    userId: string,
    dto: EvaluateStructuredAnswersDto,
    requestId?: string,
  ): Promise<StructuredEvaluationResponse> {
    const result = detectStructuredCriticalSignal(dto.answers, dto.isPartialDraft);

    if (result.detected) {
      // Registro inmutable y mínimo sin datos patologizantes (RF-CRISIS-02/CA-02, RF-RULE-04/CA-03)
      await this.auditService.record({
        action: "CRITICAL_SIGNAL_DETECTED",
        entityType: dto.isPartialDraft ? "AssessmentDraft" : "Assessment",
        actorId: userId,
        requestId,
        metadata: {
          triggerItemCode: result.triggerItemCode,
          triggerValue: result.triggerValue,
          isPartialDraft: result.isPartialDraft,
          requiresImmediateCrisisGuiding: true,
        },
      });

      const guidance = await this.protocolService.getActiveProtocol();

      return {
        intercepted: true,
        outcome: "CRISIS",
        guidance,
        structuredResult: result,
      };
    }

    return {
      intercepted: false,
      outcome: "NORMAL",
      structuredResult: result,
    };
  }

  /**
   * Evalúa texto libre antes de transmitirlo a Gemini Free Tier (RF-CRISIS-02, HU-CRISIS-01/CA-02)
   */
  async evaluateFreeText(
    userId: string,
    dto: EvaluateFreeTextDto,
    requestId?: string,
  ): Promise<FreeTextEvaluationResponse> {
    const result = detectTextualCriticalSignal(dto.text);

    if (result.detected) {
      // Registro inmutable y seguro (RF-CRISIS-02/CA-02: sin enviar texto sensible al LLM)
      await this.auditService.record({
        action: "CRITICAL_TEXT_INTERCEPTED",
        entityType: "CopilotInput",
        actorId: userId,
        requestId,
        metadata: {
          matchedPatternId: result.matchedPatternId,
          matchedCategory: result.matchedCategory,
          confidence: result.confidence,
          isNegatedContext: result.isNegatedContext,
          blockLLM: true,
        },
      });

      const guidance = await this.protocolService.getActiveProtocol();

      return {
        intercepted: true,
        outcome: "CRISIS",
        blockLLM: true,
        guidance,
        textualResult: result,
      };
    }

    return {
      intercepted: false,
      outcome: "NORMAL",
      blockLLM: false,
      textualResult: result,
    };
  }
}
