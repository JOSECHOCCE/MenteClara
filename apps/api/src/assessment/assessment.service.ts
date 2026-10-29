import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  AssessmentDraftDto,
  AssessmentStatus,
  CANONICAL_ASSESSMENT_DISCLAIMER,
  FixedInstrumentBinding,
  ApiErrorCode,
} from "@campusmente/contracts";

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

      if (instrument && instrument.versions.length > 0) {
        const version = instrument.versions[0];
        const ruleConfig = instrument.ruleConfigurations[0];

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
      fixedInstruments: fixedBindings,
      answers: answersRecord,
      disclaimer: CANONICAL_ASSESSMENT_DISCLAIMER,
    };
  }
}
