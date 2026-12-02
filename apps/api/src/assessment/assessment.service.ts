import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
  UnprocessableEntityException,
  ConflictException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  AssessmentDraftDto,
  AssessmentStatus,
  CANONICAL_ASSESSMENT_DISCLAIMER,
  FixedInstrumentBinding,
  ApiErrorCode,
  validateOptimisticRevision,
  detectStructuredCriticalSignal,
  canDiscardAssessment,
  DiscardAssessmentResponseDto,
  AssessmentAnswerItem,
  AssessmentIntegrityValidationResultDto,
  validateAssessmentDraftIntegrity,
  CANONICAL_PHQ9_INSTRUMENT,
  CANONICAL_GAD7_INSTRUMENT,
  CANONICAL_COMPLEMENTARY_INSTRUMENT,
  AssessmentSubmissionResponseDto,
  AssessmentResultItemDto,
  STATIC_HARD_FALLBACK_CRISIS_GUIDANCE,
  calculatePHQ9Score,
  calculateGAD7Score,
  generateOrientationExplanation,
  CANONICAL_PHQ9_THRESHOLDS,
  CANONICAL_GAD7_THRESHOLDS,
  OrientationLevel,
  AssessmentHistoryItemDto,
  AssessmentHistoryResponseDto,
  AssessmentDetailResponseDto,
  AuthenticatedUser,
  UserRole,
} from "@campusmente/contracts";
import { SaveAssessmentDraftDto } from "./dto/assessment.dto.js";

/**
 * Servicio para la gestión de evaluaciones psicométricas estructuradas y versiones fijadas (CM-EVA-001)
 * Fuentes: RF-EVAL-01, RF-EVAL-06, RF-RULE-07, HU-EVAL-01, HU-EVAL-02
 */
@Injectable()
export class AssessmentService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Crea un nuevo borrador de evaluación fijando inmutablemente las versiones de instrumentos y reglas (CM-EVA-001)
   * Valida consentimiento vigente previo (HU-EVAL-01/CA-02).
   */
  async createDraft(
    userId: string,
    requestedInstrumentCodes: string[] = ["PHQ9", "GAD7"],
  ): Promise<AssessmentDraftDto> {
    // 1. Validar consentimiento vigente (HU-EVAL-01/CA-02)
    const activeConsentVersion = await this.prisma.consentVersion.findFirst({
      where: {
        code: "GENERAL_PRIVACY",
        status: "PUBLISHED",
      },
      orderBy: { effectiveFrom: "desc" },
    });

    if (activeConsentVersion) {
      const userConsent = await this.prisma.userConsent.findFirst({
        where: {
          userId,
          consentVersionId: activeConsentVersion.id,
          status: "ACCEPTED",
        },
      });

      if (!userConsent) {
        throw new UnprocessableEntityException({
          code: ApiErrorCode.CONSENT_REQUIRED,
          message:
            "Se requiere aceptar el consentimiento informado vigente antes de iniciar la evaluación (HU-EVAL-01/CA-02).",
        });
      }
    }

    // 2. Resolver versiones publicadas de los instrumentos solicitados para fijación inmutable (RF-RULE-07/CA-01)
    const fixedBindings: FixedInstrumentBinding[] = [];

    for (const code of requestedInstrumentCodes) {
      const instrument = await this.prisma.clinicalInstrument.findUnique({
        where: { code },
        include: {
          versions: {
            where: { status: "PUBLISHED" },
            orderBy: { versionNumber: "desc" },
            take: 1,
          },
          ruleConfigurations: {
            where: { status: "PUBLISHED" },
            orderBy: { versionNumber: "desc" },
            take: 1,
          },
        },
      });

      const version = instrument?.versions[0];
      const ruleConfig = instrument?.ruleConfigurations[0];

      if (instrument && version) {
        fixedBindings.push({
          instrumentId: instrument.id,
          instrumentCode: instrument.code,
          instrumentVersionId: version.id,
          instrumentVersionNumber: version.versionNumber,
          ruleConfigurationId: ruleConfig?.id,
          ruleVersionNumber: ruleConfig?.versionNumber || 1,
        });
      } else {
        // Fallback para entornos de prueba / demo inicial
        fixedBindings.push({
          instrumentId: `demo-inst-${code.toLowerCase()}`,
          instrumentCode: code,
          instrumentVersionId: `demo-ver-${code.toLowerCase()}-1`,
          instrumentVersionNumber: 1,
          ruleConfigurationId: `demo-rule-${code.toLowerCase()}-1`,
          ruleVersionNumber: 1,
        });
      }
    }

    // 3. Crear el borrador con sus instrumentos fijados (RF-EVAL-01/CA-01)
    const assessment = await this.prisma.assessment.create({
      data: {
        userId,
        status: AssessmentStatus.DRAFT,
        revision: 1,
        instruments: {
          create: fixedBindings.map((b) => ({
            instrumentId: b.instrumentId,
            instrumentVersionId: b.instrumentVersionId,
            ruleConfigurationId: b.ruleConfigurationId,
            instrumentCode: b.instrumentCode,
            instrumentVersionNumber: b.instrumentVersionNumber,
            ruleVersionNumber: b.ruleVersionNumber,
          })),
        },
      },
      include: {
        instruments: true,
      },
    });

    try {
      await this.auditService.record({
        action: "ASSESSMENT_DRAFT_CREATED",
        entityType: "Assessment",
        entityId: assessment.id,
        actorId: userId,
        metadata: {
          instruments: fixedBindings.map((b) => ({
            code: b.instrumentCode,
            v: b.instrumentVersionNumber,
            rv: b.ruleVersionNumber,
          })),
        },
      });
    } catch {
      // Auditoría no bloqueante
    }

    return {
      id: assessment.id,
      userId: assessment.userId,
      status: assessment.status as AssessmentStatus,
      revision: assessment.revision,
      startedAt: assessment.startedAt,
      fixedInstruments: fixedBindings,
      answers: {},
      disclaimer: CANONICAL_ASSESSMENT_DISCLAIMER, // RF-EVAL-01/CA-02
    };
  }

  /**
   * Consulta el borrador por ID con validación Anti-IDOR
   */
  async getDraftById(
    userId: string,
    draftId: string,
  ): Promise<AssessmentDraftDto> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: draftId },
      include: {
        instruments: true,
        answers: true,
      },
    });

    if (!assessment) {
      throw new NotFoundException(
        `Borrador de evaluación ${draftId} no encontrado.`,
      );
    }

    // Anti-IDOR (RNF-SEC-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta evaluación.",
      );
    }

    const answersRecord: Record<string, any> = {};
    for (const a of assessment.answers) {
      answersRecord[a.itemCode] = {
        itemCode: a.itemCode,
        numericValue: a.numericValue ?? undefined,
        textValue: a.textValue ?? undefined,
        isPreferNotToAnswer: a.isPreferNotToAnswer,
        answeredAt: a.answeredAt,
      };
    }

    const fixedBindings: FixedInstrumentBinding[] = assessment.instruments.map(
      (i) => ({
        instrumentId: i.instrumentId,
        instrumentCode: i.instrumentCode,
        instrumentVersionId: i.instrumentVersionId,
        instrumentVersionNumber: i.instrumentVersionNumber,
        ruleConfigurationId: i.ruleConfigurationId ?? undefined,
        ruleVersionNumber: i.ruleVersionNumber ?? undefined,
      }),
    );

    return {
      id: assessment.id,
      userId: assessment.userId,
      status: assessment.status as AssessmentStatus,
      revision: assessment.revision,
      startedAt: assessment.startedAt,
      submittedAt: assessment.submittedAt ?? undefined,
      processedAt: assessment.processedAt ?? undefined,
      discardedAt: assessment.discardedAt ?? undefined,
      fixedInstruments: fixedBindings,
      answers: answersRecord,
      disclaimer: CANONICAL_ASSESSMENT_DISCLAIMER,
    };
  }

  /**
   * Guarda o actualiza respuestas progresivamente en un borrador con concurrencia optimista (CM-EVA-002)
   * Fuentes: RF-EVAL-01/CA-03, RF-EVAL-05, RF-CRISIS-01/CA-01, HU-EVAL-03, DEC-P02
   */
  async saveDraft(
    userId: string,
    draftId: string,
    dto: SaveAssessmentDraftDto,
  ): Promise<AssessmentDraftDto> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: draftId },
      include: {
        instruments: true,
        answers: true,
      },
    });

    if (!assessment) {
      throw new NotFoundException(
        `Borrador de evaluación ${draftId} no encontrado.`,
      );
    }

    // Anti-IDOR (RNF-SEC-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta evaluación.",
      );
    }

    // Estado válido
    if (assessment.status !== AssessmentStatus.DRAFT) {
      throw new ConflictException({
        code: "INVALID_ASSESSMENT_STATUS",
        message: `Solo se pueden guardar respuestas en evaluaciones con estado DRAFT (estado actual: ${assessment.status}).`,
      });
    }

    // Control de concurrencia optimista (RF-EVAL-05/CA-02, S2)
    const optCheck = validateOptimisticRevision(
      assessment.revision,
      dto.expectedRevision,
    );
    if (!optCheck.match) {
      throw new ConflictException({
        code: "OPTIMISTIC_CONCURRENCY_CONFLICT",
        message: optCheck.error,
        currentRevision: assessment.revision,
      });
    }

    // Upsert progresivo de respuestas
    for (const ans of dto.answers) {
      await this.prisma.assessmentAnswer.upsert({
        where: {
          assessmentId_itemCode: {
            assessmentId: draftId,
            itemCode: ans.itemCode,
          },
        },
        create: {
          assessmentId: draftId,
          instrumentCode: ans.instrumentCode,
          itemCode: ans.itemCode,
          numericValue:
            ans.numericValue !== undefined ? ans.numericValue : null,
          textValue: ans.textValue !== undefined ? ans.textValue : null,
          isPreferNotToAnswer: Boolean(ans.isPreferNotToAnswer),
          answeredAt: new Date(),
        },
        update: {
          instrumentCode: ans.instrumentCode,
          numericValue:
            ans.numericValue !== undefined ? ans.numericValue : null,
          textValue: ans.textValue !== undefined ? ans.textValue : null,
          isPreferNotToAnswer: Boolean(ans.isPreferNotToAnswer),
          answeredAt: new Date(),
        },
      });
    }

    // Incrementar revisión en assessment
    const updated = await this.prisma.assessment.update({
      where: { id: draftId },
      data: {
        revision: { increment: 1 },
      },
      include: {
        instruments: true,
        answers: true,
      },
    });

    // Mapear respuestas consolidadas
    const answersRecord: Record<string, any> = {};
    const answersForCriticalCheck: Array<{
      itemCode: string;
      numericValue: number;
    }> = [];

    for (const a of updated.answers) {
      answersRecord[a.itemCode] = {
        itemCode: a.itemCode,
        numericValue: a.numericValue ?? undefined,
        textValue: a.textValue ?? undefined,
        isPreferNotToAnswer: a.isPreferNotToAnswer,
        answeredAt: a.answeredAt,
      };

      if (typeof a.numericValue === "number") {
        answersForCriticalCheck.push({
          itemCode: a.itemCode,
          numericValue: a.numericValue,
        });
      }
    }

    // Detección determinista estructurada de señal crítica en borrador parcial (DEC-P02, RF-CRISIS-01/CA-01)
    const criticalSignal = detectStructuredCriticalSignal(
      answersForCriticalCheck,
      true,
    );

    try {
      await this.auditService.record({
        action: "ASSESSMENT_DRAFT_UPDATED",
        entityType: "Assessment",
        entityId: draftId,
        actorId: userId,
        metadata: {
          previousRevision: assessment.revision,
          newRevision: updated.revision,
          updatedCount: dto.answers.length,
          criticalSignalDetected: criticalSignal.detected,
        },
      });

      if (criticalSignal.detected) {
        await this.auditService.record({
          action: "CRITICAL_SIGNAL_DETECTED",
          entityType: "Assessment",
          entityId: draftId,
          actorId: userId,
          metadata: {
            source: "STRUCTURED_ANSWER",
            triggerItemCode: criticalSignal.triggerItemCode,
            triggerValue: criticalSignal.triggerValue,
            isPartialDraft: true,
          },
        });
      }
    } catch {
      // Auditoría no bloqueante
    }

    const fixedBindings: FixedInstrumentBinding[] = updated.instruments.map(
      (i) => ({
        instrumentId: i.instrumentId,
        instrumentCode: i.instrumentCode,
        instrumentVersionId: i.instrumentVersionId,
        instrumentVersionNumber: i.instrumentVersionNumber,
        ruleConfigurationId: i.ruleConfigurationId ?? undefined,
        ruleVersionNumber: i.ruleVersionNumber ?? undefined,
      }),
    );

    return {
      id: updated.id,
      userId: updated.userId,
      status: updated.status as AssessmentStatus,
      revision: updated.revision,
      startedAt: updated.startedAt,
      submittedAt: updated.submittedAt ?? undefined,
      processedAt: updated.processedAt ?? undefined,
      discardedAt: updated.discardedAt ?? undefined,
      fixedInstruments: fixedBindings,
      answers: answersRecord,
      disclaimer: CANONICAL_ASSESSMENT_DISCLAIMER,
      criticalSignalDetected: criticalSignal.detected,
    };
  }

  /**
   * Descarta un borrador de evaluación en progreso (CM-EVA-003)
   * Fuentes: RF-EVAL-08, HU-EVAL-04, S3
   */
  async discardDraft(
    userId: string,
    draftId: string,
  ): Promise<DiscardAssessmentResponseDto> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: draftId },
    });

    if (!assessment) {
      throw new NotFoundException(
        `Borrador de evaluación ${draftId} no encontrado.`,
      );
    }

    // Anti-IDOR (RNF-SEC-04, HU-EVAL-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene autorización para descartar esta evaluación.",
      );
    }

    // Validación de estado de ciclo de vida (RF-EVAL-08, S3)
    const discardCheck = canDiscardAssessment(assessment.status);
    if (!discardCheck.allowed) {
      throw new ConflictException({
        code: "INVALID_ASSESSMENT_STATUS",
        message: discardCheck.reason,
        currentStatus: assessment.status,
      });
    }

    const now = new Date();
    const updated = await this.prisma.assessment.update({
      where: { id: draftId },
      data: {
        status: AssessmentStatus.DISCARDED,
        discardedAt: now,
      },
    });

    try {
      await this.auditService.record({
        action: "ASSESSMENT_DRAFT_DISCARDED",
        entityType: "Assessment",
        entityId: draftId,
        actorId: userId,
        metadata: {
          discardedAt: now.toISOString(),
          previousStatus: assessment.status,
          revision: assessment.revision,
        },
      });
    } catch {
      // Auditoría no bloqueante
    }

    return {
      id: updated.id,
      status: AssessmentStatus.DISCARDED,
      discardedAt: updated.discardedAt || now,
      message:
        "Borrador de evaluación descartado exitosamente (RF-EVAL-08, HU-EVAL-04).",
    };
  }

  /**
   * Valida la integridad y completitud de un borrador de evaluación (CM-EVA-005)
   * Fuentes: RF-EVAL-06/CA-01..03, HU-EVAL-02, S4
   */
  async validateDraftIntegrity(
    userId: string,
    draftId: string,
  ): Promise<AssessmentIntegrityValidationResultDto> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: draftId },
      include: {
        instruments: true,
        answers: true,
      },
    });

    if (!assessment) {
      throw new NotFoundException(
        `Borrador de evaluación ${draftId} no encontrado.`,
      );
    }

    // Anti-IDOR (RNF-SEC-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta evaluación.",
      );
    }

    const answersRecord: Record<string, Partial<AssessmentAnswerItem>> = {};
    for (const a of assessment.answers) {
      answersRecord[a.itemCode] = {
        itemCode: a.itemCode,
        numericValue: a.numericValue ?? undefined,
        textValue: a.textValue ?? undefined,
        isPreferNotToAnswer: a.isPreferNotToAnswer,
      };
    }

    const instrumentsConfig = assessment.instruments.map((i) => {
      if (i.instrumentCode === "PHQ9") {
        return {
          instrumentCode: "PHQ9",
          requiredItemCodes: CANONICAL_PHQ9_INSTRUMENT.items.map(
            (it) => it.itemCode,
          ),
          isComplementary: false,
          minRange: 0,
          maxRange: 3,
        };
      }
      if (i.instrumentCode === "GAD7") {
        return {
          instrumentCode: "GAD7",
          requiredItemCodes: CANONICAL_GAD7_INSTRUMENT.items.map(
            (it) => it.itemCode,
          ),
          isComplementary: false,
          minRange: 0,
          maxRange: 3,
        };
      }
      return {
        instrumentCode: i.instrumentCode,
        requiredItemCodes: CANONICAL_COMPLEMENTARY_INSTRUMENT.items.map(
          (it) => it.itemCode,
        ),
        isComplementary: true,
        minRange: 0,
        maxRange: 3,
      };
    });

    return validateAssessmentDraftIntegrity(
      draftId,
      instrumentsConfig,
      answersRecord,
    );
  }

  /**
   * Procesa el envío completo de una evaluación con prioridad ética de crisis (CM-EVA-006)
   * Fuentes: RF-EVAL-07, RF-RULE-04, RF-CRISIS-05, HU-EVAL-05, HU-CRISIS-01, S5, DEC-P02
   */
  async submitDraft(
    userId: string,
    draftId: string,
  ): Promise<AssessmentSubmissionResponseDto> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: draftId },
      include: {
        instruments: true,
        answers: true,
        results: true,
      },
    });

    if (!assessment) {
      throw new NotFoundException(`Evaluación ${draftId} no encontrada.`);
    }

    // Anti-IDOR (RNF-SEC-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta evaluación.",
      );
    }

    // Si ya está descartada
    if (assessment.status === AssessmentStatus.DISCARDED) {
      throw new ConflictException({
        code: "INVALID_ASSESSMENT_STATUS",
        message:
          "No se puede enviar una evaluación que ha sido descartada (RF-EVAL-08).",
      });
    }

    // Control de Reintentos Idempotentes: Si ya fue procesada, retornar sin duplicar ni alterar versiones (S5)
    if (assessment.status === AssessmentStatus.PROCESSED) {
      const fixedBindings: FixedInstrumentBinding[] =
        assessment.instruments.map((i) => ({
          instrumentId: i.instrumentId,
          instrumentCode: i.instrumentCode,
          instrumentVersionId: i.instrumentVersionId,
          instrumentVersionNumber: i.instrumentVersionNumber,
          ruleConfigurationId: i.ruleConfigurationId ?? undefined,
          ruleVersionNumber: i.ruleVersionNumber ?? undefined,
        }));

      const existingResults: AssessmentResultItemDto[] = assessment.results.map(
        (r) => ({
          instrumentCode: r.instrumentCode,
          score: r.score ?? undefined,
          orientationLevel: r.orientationLevel as OrientationLevel,
          ruleVersionApplied: r.ruleVersionApplied,
          explanationSnapshot: r.explanationSnapshot as any,
          calculatedAt: r.calculatedAt,
        }),
      );

      return {
        id: assessment.id,
        userId: assessment.userId,
        status: AssessmentStatus.PROCESSED,
        submittedAt: assessment.submittedAt || assessment.createdAt,
        processedAt: assessment.processedAt || assessment.updatedAt,
        revision: assessment.revision,
        fixedInstruments: fixedBindings,
        results: existingResults,
        disclaimer: CANONICAL_ASSESSMENT_DISCLAIMER,
      };
    }

    // Si ya fue derivada a crisis, retornar de forma idempotente la guía de crisis (422) sin alterar versiones (S5)
    if (assessment.status === AssessmentStatus.CRISIS_ROUTED) {
      throw new UnprocessableEntityException({
        code: "CRISIS_ROUTED",
        message:
          "Se ha detectado una señal de alerta prioritaria en las respuestas del instrumento. Se activa el protocolo institucional de auxilio inmediato conforme a la Ley N° 30947.",
        assessmentId: assessment.id,
        status: AssessmentStatus.CRISIS_ROUTED,
        crisisGuidance: STATIC_HARD_FALLBACK_CRISIS_GUIDANCE,
      });
    }

    // 1. Validar integridad y completitud (CM-EVA-005, RF-EVAL-06, S4)
    const validation = await this.validateDraftIntegrity(userId, draftId);
    if (!validation.canSubmit) {
      throw new UnprocessableEntityException({
        code: "ASSESSMENT_INCOMPLETE",
        message: validation.message,
        missingRequiredItems: validation.missingRequiredItems,
        invalidItems: validation.invalidItems,
      });
    }

    const now = new Date();

    // 2. Comprobar señal crítica estructurada (phq9_9 > 0) (DEC-P02, RF-CRISIS-01/CA-01, RF-CRISIS-05, S5)
    const answersForCriticalCheck: Array<{
      itemCode: string;
      numericValue: number;
    }> = [];
    for (const a of assessment.answers) {
      if (typeof a.numericValue === "number") {
        answersForCriticalCheck.push({
          itemCode: a.itemCode,
          numericValue: a.numericValue,
        });
      }
    }

    const criticalSignal = detectStructuredCriticalSignal(
      answersForCriticalCheck,
      false,
    );

    if (criticalSignal.detected) {
      // Prioridad ética de crisis: transicionar a CRISIS_ROUTED, NO generar orientación diagnóstica ordinaria (S5)
      await this.prisma.assessment.update({
        where: { id: draftId },
        data: {
          status: AssessmentStatus.CRISIS_ROUTED,
          submittedAt: now,
          processedAt: now,
        },
      });

      try {
        await this.auditService.record({
          action: "CRITICAL_SIGNAL_DETECTED",
          entityType: "Assessment",
          entityId: draftId,
          actorId: userId,
          metadata: {
            source: "STRUCTURED_ANSWER",
            triggerItemCode: criticalSignal.triggerItemCode,
            triggerValue: criticalSignal.triggerValue,
            isPartialDraft: false,
          },
        });

        await this.auditService.record({
          action: "ASSESSMENT_CRISIS_ROUTED",
          entityType: "Assessment",
          entityId: draftId,
          actorId: userId,
          metadata: {
            submittedAt: now.toISOString(),
            status: AssessmentStatus.CRISIS_ROUTED,
          },
        });
      } catch {
        // Auditoría no bloqueante
      }

      // S5: "crítico produce guía 422 y sin orientación ordinaria"
      throw new UnprocessableEntityException({
        code: "CRISIS_ROUTED",
        message:
          "Se ha detectado una señal de alerta prioritaria en las respuestas del instrumento. Se activa el protocolo institucional de auxilio inmediato conforme a la Ley N° 30947.",
        assessmentId: assessment.id,
        status: AssessmentStatus.CRISIS_ROUTED,
        crisisGuidance: STATIC_HARD_FALLBACK_CRISIS_GUIDANCE,
      });
    }

    // 3. Flujo Ordinario Completo Válido (Sin crisis): Cómputo local y plantillas versionadas (S5 / 201 Created)
    const answersMap: Record<string, number> = {};
    const complementaryMap: Record<string, any> = {};

    for (const a of assessment.answers) {
      if (typeof a.numericValue === "number") {
        answersMap[a.itemCode] = a.numericValue;
      } else if (a.isPreferNotToAnswer) {
        complementaryMap[a.itemCode] = "PREFER_NOT_TO_ANSWER";
      } else if (a.textValue) {
        complementaryMap[a.itemCode] = a.textValue;
      }
    }

    const createdResults: AssessmentResultItemDto[] = [];

    for (const inst of assessment.instruments) {
      if (inst.instrumentCode === "PHQ9") {
        const phq9Result = calculatePHQ9Score(
          { responses: answersMap, complementaryResponses: complementaryMap },
          CANONICAL_PHQ9_THRESHOLDS,
          inst.ruleVersionNumber || 1,
        );

        const explanation = generateOrientationExplanation({
          instrumentCode: "PHQ9",
          totalScore: phq9Result.totalScore,
          severityLevel: phq9Result.severityLevel,
          criticalSignalDetected: false,
          ruleVersionNumber: inst.ruleVersionNumber || 1,
        });

        const savedResult = await this.prisma.assessmentResult.create({
          data: {
            assessmentId: draftId,
            instrumentCode: "PHQ9",
            score: phq9Result.totalScore,
            orientationLevel: phq9Result.severityLevel,
            ruleVersionApplied: inst.ruleVersionNumber || 1,
            explanationSnapshot: {
              summary: explanation.summaryCopy,
              title: explanation.title,
              detailedExplanation: explanation.detailedExplanation,
              actionRecommendations: explanation.actionRecommendations,
              disclaimer: explanation.disclaimer,
            },
            calculatedAt: now,
          },
        });

        createdResults.push({
          instrumentCode: "PHQ9",
          score: savedResult.score ?? phq9Result.totalScore,
          orientationLevel: savedResult.orientationLevel as OrientationLevel,
          ruleVersionApplied: savedResult.ruleVersionApplied,
          explanationSnapshot: savedResult.explanationSnapshot as any,
          calculatedAt: savedResult.calculatedAt,
        });
      } else if (inst.instrumentCode === "GAD7") {
        const gad7Result = calculateGAD7Score(
          { responses: answersMap, complementaryResponses: complementaryMap },
          CANONICAL_GAD7_THRESHOLDS,
          inst.ruleVersionNumber || 1,
        );

        const explanation = generateOrientationExplanation({
          instrumentCode: "GAD7",
          totalScore: gad7Result.totalScore,
          severityLevel: gad7Result.severityLevel,
          criticalSignalDetected: false,
          ruleVersionNumber: inst.ruleVersionNumber || 1,
        });

        const savedResult = await this.prisma.assessmentResult.create({
          data: {
            assessmentId: draftId,
            instrumentCode: "GAD7",
            score: gad7Result.totalScore,
            orientationLevel: gad7Result.severityLevel,
            ruleVersionApplied: inst.ruleVersionNumber || 1,
            explanationSnapshot: {
              summary: explanation.summaryCopy,
              title: explanation.title,
              detailedExplanation: explanation.detailedExplanation,
              actionRecommendations: explanation.actionRecommendations,
              disclaimer: explanation.disclaimer,
            },
            calculatedAt: now,
          },
        });

        createdResults.push({
          instrumentCode: "GAD7",
          score: savedResult.score ?? gad7Result.totalScore,
          orientationLevel: savedResult.orientationLevel as OrientationLevel,
          ruleVersionApplied: savedResult.ruleVersionApplied,
          explanationSnapshot: savedResult.explanationSnapshot as any,
          calculatedAt: savedResult.calculatedAt,
        });
      }
    }

    // Actualizar estado a PROCESSED
    const updated = await this.prisma.assessment.update({
      where: { id: draftId },
      data: {
        status: AssessmentStatus.PROCESSED,
        submittedAt: now,
        processedAt: now,
      },
      include: {
        instruments: true,
      },
    });

    try {
      await this.auditService.record({
        action: "ASSESSMENT_SUBMITTED",
        entityType: "Assessment",
        entityId: draftId,
        actorId: userId,
        metadata: {
          submittedAt: now.toISOString(),
          resultsCount: createdResults.length,
        },
      });

      await this.auditService.record({
        action: "ASSESSMENT_PROCESSED",
        entityType: "Assessment",
        entityId: draftId,
        actorId: userId,
        metadata: {
          processedAt: now.toISOString(),
          instruments: createdResults.map((r) => ({
            code: r.instrumentCode,
            score: r.score,
            level: r.orientationLevel,
          })),
        },
      });
    } catch {
      // Auditoría no bloqueante
    }

    const fixedBindings: FixedInstrumentBinding[] = updated.instruments.map(
      (i) => ({
        instrumentId: i.instrumentId,
        instrumentCode: i.instrumentCode,
        instrumentVersionId: i.instrumentVersionId,
        instrumentVersionNumber: i.instrumentVersionNumber,
        ruleConfigurationId: i.ruleConfigurationId ?? undefined,
        ruleVersionNumber: i.ruleVersionNumber ?? undefined,
      }),
    );

    return {
      id: updated.id,
      userId: updated.userId,
      status: AssessmentStatus.PROCESSED,
      submittedAt: updated.submittedAt || now,
      processedAt: updated.processedAt || now,
      revision: updated.revision,
      fixedInstruments: fixedBindings,
      results: createdResults,
      disclaimer: CANONICAL_ASSESSMENT_DISCLAIMER,
    };
  }

  /**
   * Consulta el historial de evaluaciones del estudiante autenticado (CM-EVA-008)
   * Fuentes: RF-EVAL-09, HU-EVAL-06, S6
   */
  async getMyHistory(userId: string): Promise<AssessmentHistoryResponseDto> {
    const assessments = await this.prisma.assessment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        instruments: true,
        results: true,
      },
    });

    const items: AssessmentHistoryItemDto[] = assessments.map((a: any) => {
      const instruments = (a.instruments || []).map((i: any) => ({
        instrumentCode: i.instrumentCode,
        instrumentVersionNumber: i.instrumentVersionNumber,
        ruleVersionNumber: i.ruleVersionNumber ?? undefined,
      }));

      // S6: "historial distingue CRISIS_ROUTED"
      const isCrisisRouted = a.status === AssessmentStatus.CRISIS_ROUTED;

      const resultsSummary =
        a.status === AssessmentStatus.PROCESSED && Array.isArray(a.results)
          ? a.results.map((r: any) => ({
              instrumentCode: r.instrumentCode,
              score: r.score ?? undefined,
              orientationLevel: r.orientationLevel as OrientationLevel,
            }))
          : undefined;

      return {
        id: a.id,
        userId: a.userId,
        status: a.status as AssessmentStatus,
        createdAt: a.createdAt,
        submittedAt: a.submittedAt,
        processedAt: a.processedAt,
        instruments,
        resultsSummary,
        crisisRouted: isCrisisRouted,
      };
    });

    return {
      items,
      total: items.length,
    };
  }

  /**
   * Consulta el detalle auditado de resultados con salvaguardas Anti-IDOR y Privacidad Clínica (CM-EVA-008)
   * Fuentes: RF-EVAL-09, RNF-SEC-03, RNF-SEC-04, HU-EVAL-06, S6
   */
  async getAssessmentResults(
    user: AuthenticatedUser,
    assessmentId: string,
  ): Promise<AssessmentDetailResponseDto> {
    // 1. Salvaguarda de Privacidad Clínica RNF-SEC-03 / S6: "StudentB/admin no ve detalle"
    // Los administradores de TI no tienen autorización para acceder al detalle de evaluaciones
    if (user.roles?.includes(UserRole.ADMIN) || user.role === UserRole.ADMIN) {
      throw new ForbiddenException(
        "CLINICAL_PRIVACY_VIOLATION: Los administradores de TI no tienen autorización para acceder al detalle clínico de evaluaciones (RNF-SEC-03, S6).",
      );
    }

    const assessment = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        instruments: true,
        results: true,
      },
    });

    if (!assessment) {
      throw new NotFoundException(`Evaluación ${assessmentId} no encontrada.`);
    }

    // 2. Salvaguarda Anti-IDOR RNF-SEC-04 / S6: "StudentB/admin no ve detalle"
    if (assessment.userId !== user.id) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta evaluación (RNF-SEC-04, S6).",
      );
    }

    const fixedBindings: FixedInstrumentBinding[] = assessment.instruments.map(
      (i: any) => ({
        instrumentId: i.instrumentId,
        instrumentCode: i.instrumentCode,
        instrumentVersionId: i.instrumentVersionId,
        instrumentVersionNumber: i.instrumentVersionNumber,
        ruleConfigurationId: i.ruleConfigurationId ?? undefined,
        ruleVersionNumber: i.ruleVersionNumber ?? undefined,
      }),
    );

    // Inmutabilidad histórica S6: "cambio de reglas no altera resultado anterior"
    // Se leen directamente los resultados y explicaciones almacenados en la base de datos sin recalcular con reglas nuevas
    const storedResults: AssessmentResultItemDto[] = (
      assessment.results || []
    ).map((r: any) => ({
      instrumentCode: r.instrumentCode,
      score: r.score ?? undefined,
      orientationLevel: r.orientationLevel as OrientationLevel,
      ruleVersionApplied: r.ruleVersionApplied,
      explanationSnapshot: r.explanationSnapshot as any,
      calculatedAt: r.calculatedAt,
    }));

    return {
      id: assessment.id,
      userId: assessment.userId,
      status: assessment.status as AssessmentStatus,
      createdAt: assessment.createdAt,
      submittedAt: assessment.submittedAt,
      processedAt: assessment.processedAt,
      revision: assessment.revision,
      fixedInstruments: fixedBindings,
      results: storedResults,
      crisisGuidance:
        assessment.status === AssessmentStatus.CRISIS_ROUTED
          ? STATIC_HARD_FALLBACK_CRISIS_GUIDANCE
          : undefined,
      disclaimer: CANONICAL_ASSESSMENT_DISCLAIMER,
    };
  }
}
