import { Injectable, Inject, Logger } from "@nestjs/common";
import {
  InstrumentCode,
  CANONICAL_PHQ9_THRESHOLDS,
  CANONICAL_GAD7_THRESHOLDS,
  calculatePHQ9Score,
  calculateGAD7Score,
  generateOrientationExplanation,
  type PHQ9EvaluationResult,
  type GAD7EvaluationResult,
  type OrientationExplanationResult,
  type ThresholdRange,
} from "@campusmente/contracts";
import { RuleConfigurationService } from "./rule-configuration.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  PHQ9EvaluationDto,
  GAD7EvaluationDto,
  ExplainEvaluationDto,
} from "./dto/evaluation.dto.js";

/**
 * Servicio de evaluación clínica local y determinista.
 * Implementa RF-RULE-01, RNF-REL-01 y HU-EVAL-05.
 */
@Injectable()
export class ClinicalEvaluationService {
  private readonly logger = new Logger(ClinicalEvaluationService.name);

  constructor(
    @Inject(RuleConfigurationService)
    private readonly ruleConfigService: RuleConfigurationService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Ejecuta el cálculo local, determinista y auditable del PHQ-9.
   * RF-RULE-01, RNF-REL-01, HU-EVAL-05.
   */
  async evaluatePHQ9(
    userId: string,
    dto: PHQ9EvaluationDto,
    requestId?: string,
  ): Promise<PHQ9EvaluationResult> {
    // 1. Obtener la configuración de reglas vigente si existe
    let thresholds: ThresholdRange[] = CANONICAL_PHQ9_THRESHOLDS;
    let ruleVersionNumber: number | undefined;

    try {
      const activeConfig = await this.ruleConfigService.getActiveByInstrument(
        InstrumentCode.PHQ9,
      );
      if (
        activeConfig &&
        activeConfig.thresholds &&
        Array.isArray(activeConfig.thresholds)
      ) {
        thresholds = activeConfig.thresholds as unknown as ThresholdRange[];
        ruleVersionNumber = activeConfig.versionNumber;
      }
    } catch {
      // Fallback seguro de alta disponibilidad a los umbrales canónicos estandarizados
      thresholds = CANONICAL_PHQ9_THRESHOLDS;
    }

    // 2. Cómputo local determinista puro
    const result = calculatePHQ9Score(dto, thresholds, ruleVersionNumber);

    // 3. Auditoría ética en caso de señal crítica en ítem 9 (RF-RULE-01/CA-03, RNF-AUD-01)
    if (result.criticalSignalDetected) {
      this.logger.warn(
        `[CRITICAL_SIGNAL] Señal crítica detectada en evaluación PHQ-9 (ítem 9: ${result.criticalItemScore}, puntaje total: ${result.totalScore}) para usuario ${userId}`,
      );

      await this.auditService.record({
        action: "CRITICAL_SIGNAL_DETECTED",
        entityType: "CLINICAL_EVALUATION",
        actorId: userId,
        outcome: "SUCCESS",
        requestId,
        metadata: {
          instrumentCode: "PHQ9",
          criticalItem: "phq9_9",
          criticalItemScore: result.criticalItemScore,
          totalScore: result.totalScore,
          severityLevel: result.severityLevel,
          hasComplementaryAnswers: result.hasComplementaryAnswers,
        },
      });
    }

    return result;
  }

  /**
   * Ejecuta el cálculo local, determinista y auditable del GAD-7.
   * RF-RULE-02, RNF-REL-01, HU-EVAL-05.
   */
  async evaluateGAD7(
    _userId: string,
    dto: GAD7EvaluationDto,
    _requestId?: string,
  ): Promise<GAD7EvaluationResult> {
    // 1. Obtener la configuración de reglas vigente si existe
    let thresholds: ThresholdRange[] = CANONICAL_GAD7_THRESHOLDS;
    let ruleVersionNumber: number | undefined;

    try {
      const activeConfig = await this.ruleConfigService.getActiveByInstrument(
        InstrumentCode.GAD7,
      );
      if (
        activeConfig &&
        activeConfig.thresholds &&
        Array.isArray(activeConfig.thresholds)
      ) {
        thresholds = activeConfig.thresholds as unknown as ThresholdRange[];
        ruleVersionNumber = activeConfig.versionNumber;
      }
    } catch {
      // Fallback seguro de alta disponibilidad a los umbrales canónicos estandarizados
      thresholds = CANONICAL_GAD7_THRESHOLDS;
    }

    // 2. Cómputo local determinista puro
    return calculateGAD7Score(dto, thresholds, ruleVersionNumber);
  }

  /**
   * Genera la explicación orientativa estructurada a partir de plantillas versionadas.
   * RF-RULE-03, RF-RULE-04, HU-EVAL-05.
   */
  generateExplanation(
    _userId: string,
    dto: ExplainEvaluationDto,
    _requestId?: string,
  ): OrientationExplanationResult {
    return generateOrientationExplanation({
      instrumentCode: dto.instrumentCode,
      totalScore: dto.totalScore,
      severityLevel: dto.severityLevel,
      criticalSignalDetected: dto.criticalSignalDetected,
      criticalItemScore: dto.criticalItemScore,
    });
  }
}
