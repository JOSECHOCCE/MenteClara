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
  async getDraftById(userId: string, draftId: string): Promise<AssessmentDraftDto> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: draftId },
      include: {
        instruments: true,
        answers: true,
      },
    });

    if (!assessment) {
      throw new NotFoundException(`Borrador de evaluación ${draftId} no encontrado.`);
    }

    // Anti-IDOR (RNF-SEC-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException("OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta evaluación.");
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

    const fixedBindings: FixedInstrumentBinding[] = assessment.instruments.map((i) => ({
      instrumentId: i.instrumentId,
      instrumentCode: i.instrumentCode,
      instrumentVersionId: i.instrumentVersionId,
      instrumentVersionNumber: i.instrumentVersionNumber,
      ruleConfigurationId: i.ruleConfigurationId ?? undefined,
      ruleVersionNumber: i.ruleVersionNumber ?? undefined,
    }));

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
      throw new NotFoundException(`Borrador de evaluación ${draftId} no encontrado.`);
    }

    // Anti-IDOR (RNF-SEC-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException("OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta evaluación.");
    }

    // Estado válido
    if (assessment.status !== AssessmentStatus.DRAFT) {
      throw new ConflictException({
        code: "INVALID_ASSESSMENT_STATUS",
        message: `Solo se pueden guardar respuestas en evaluaciones con estado DRAFT (estado actual: ${assessment.status}).`,
      });
    }

    // Control de concurrencia optimista (RF-EVAL-05/CA-02, S2)
    const optCheck = validateOptimisticRevision(assessment.revision, dto.expectedRevision);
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
          numericValue: ans.numericValue !== undefined ? ans.numericValue : null,
          textValue: ans.textValue !== undefined ? ans.textValue : null,
          isPreferNotToAnswer: Boolean(ans.isPreferNotToAnswer),
          answeredAt: new Date(),
        },
        update: {
          instrumentCode: ans.instrumentCode,
          numericValue: ans.numericValue !== undefined ? ans.numericValue : null,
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
    const answersForCriticalCheck: Array<{ itemCode: string; numericValue: number }> = [];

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
    const criticalSignal = detectStructuredCriticalSignal(answersForCriticalCheck, true);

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

    const fixedBindings: FixedInstrumentBinding[] = updated.instruments.map((i) => ({
      instrumentId: i.instrumentId,
      instrumentCode: i.instrumentCode,
      instrumentVersionId: i.instrumentVersionId,
      instrumentVersionNumber: i.instrumentVersionNumber,
      ruleConfigurationId: i.ruleConfigurationId ?? undefined,
      ruleVersionNumber: i.ruleVersionNumber ?? undefined,
    }));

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
  async discardDraft(userId: string, draftId: string): Promise<DiscardAssessmentResponseDto> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: draftId },
    });

    if (!assessment) {
      throw new NotFoundException(`Borrador de evaluación ${draftId} no encontrado.`);
    }

    // Anti-IDOR (RNF-SEC-04, HU-EVAL-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException("OWNERSHIP_VIOLATION_IDOR: No tiene autorización para descartar esta evaluación.");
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
      message: "Borrador de evaluación descartado exitosamente (RF-EVAL-08, HU-EVAL-04).",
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
      throw new NotFoundException(`Borrador de evaluación ${draftId} no encontrado.`);
    }

    // Anti-IDOR (RNF-SEC-04)
    if (assessment.userId !== userId) {
      throw new ForbiddenException("OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta evaluación.");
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
          requiredItemCodes: CANONICAL_PHQ9_INSTRUMENT.items.map((it) => it.itemCode),
          isComplementary: false,
          minRange: 0,
          maxRange: 3,
        };
      }
      if (i.instrumentCode === "GAD7") {
        return {
          instrumentCode: "GAD7",
          requiredItemCodes: CANONICAL_GAD7_INSTRUMENT.items.map((it) => it.itemCode),
          isComplementary: false,
          minRange: 0,
          maxRange: 3,
        };
      }
      return {
        instrumentCode: i.instrumentCode,
        requiredItemCodes: CANONICAL_COMPLEMENTARY_INSTRUMENT.items.map((it) => it.itemCode),
        isComplementary: true,
        minRange: 0,
        maxRange: 3,
      };
    });

    return validateAssessmentDraftIntegrity(draftId, instrumentsConfig, answersRecord);
  }
}
