import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import {
  InstrumentCode,
  RuleConfigurationStatus,
  CANONICAL_PHQ9_THRESHOLDS,
  CANONICAL_GAD7_THRESHOLDS,
  validateThresholdRanges,
  type ThresholdRange,
} from "@campusmente/contracts";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  CreateRuleConfigurationDto,
  UpdateRuleConfigurationDto,
} from "./dto/rule-configuration.dto.js";

@Injectable()
export class RuleConfigurationService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Crea un nuevo borrador de configuración de reglas para un instrumento.
   * RF-RULE-06/CA-01, CA-02: Se validan solapamientos y cobertura de rangos.
   */
  async createDraft(data: CreateRuleConfigurationDto, userId: string) {
    const maxScore = data.instrumentCode === InstrumentCode.PHQ9 ? 27 : 21;
    const validation = validateThresholdRanges(
      data.thresholds as ThresholdRange[],
      maxScore,
    );
    if (!validation.isValid) {
      throw new BadRequestException(
        `Configuración de umbrales inválida: ${validation.errors.join("; ")}`,
      );
    }

    // Buscar instrumento o crearlo si no existe aún
    let instrument = await this.prisma.clinicalInstrument.findUnique({
      where: { code: data.instrumentCode },
    });

    if (!instrument) {
      instrument = await this.prisma.clinicalInstrument.create({
        data: {
          code: data.instrumentCode,
          name: data.instrumentCode === InstrumentCode.PHQ9 ? "PHQ-9" : "GAD-7",
          category:
            data.instrumentCode === InstrumentCode.PHQ9
              ? "DEPRESSION"
              : "ANXIETY",
        },
      });
    }

    // Calcular siguiente version_number
    const lastVersion = await this.prisma.ruleConfiguration.findFirst({
      where: { instrumentId: instrument.id },
      orderBy: { versionNumber: "desc" },
    });
    const nextVersionNumber = lastVersion ? lastVersion.versionNumber + 1 : 1;

    const created = await this.prisma.ruleConfiguration.create({
      data: {
        instrumentId: instrument.id,
        versionNumber: nextVersionNumber,
        title: data.title,
        description: data.description,
        sourceReference: data.sourceReference,
        status: RuleConfigurationStatus.DRAFT,
        thresholds: data.thresholds as any,
        createdByUserId: userId,
      },
      include: {
        instrument: true,
      },
    });

    return created;
  }

  /**
   * Obtiene la lista de configuraciones de reglas con filtros opcionales.
   */
  async getConfigurations(instrumentCode?: string) {
    const where: any = {};
    if (instrumentCode) {
      const inst = await this.prisma.clinicalInstrument.findUnique({
        where: { code: instrumentCode.toUpperCase() },
      });
      if (inst) {
        where.instrumentId = inst.id;
      }
    }

    return this.prisma.ruleConfiguration.findMany({
      where,
      orderBy: [{ instrumentId: "asc" }, { versionNumber: "desc" }],
      include: { instrument: true },
    });
  }

  /**
   * Obtiene una configuración por su identificador único UUID.
   */
  async getConfigurationById(id: string) {
    const config = await this.prisma.ruleConfiguration.findUnique({
      where: { id },
      include: { instrument: true },
    });

    if (!config) {
      throw new NotFoundException(
        `Configuración de reglas no encontrada: '${id}'`,
      );
    }

    return config;
  }

  /**
   * Obtiene la configuración de reglas activa y publicada para un instrumento.
   */
  async getActiveByInstrument(instrumentCode: string) {
    const normalized = instrumentCode.toUpperCase();
    const inst = await this.prisma.clinicalInstrument.findUnique({
      where: { code: normalized },
    });

    if (inst) {
      const published = await this.prisma.ruleConfiguration.findFirst({
        where: {
          instrumentId: inst.id,
          status: RuleConfigurationStatus.PUBLISHED,
        },
        orderBy: { versionNumber: "desc" },
        include: { instrument: true },
      });

      if (published) {
        return published;
      }
    }

    // Fallback canónico garantizado
    const canonicalThresholds =
      normalized === InstrumentCode.PHQ9
        ? CANONICAL_PHQ9_THRESHOLDS
        : CANONICAL_GAD7_THRESHOLDS;

    return {
      id: `canonical-${normalized.toLowerCase()}-v1`,
      instrumentCode: normalized,
      versionNumber: 1,
      title: `Umbrales canónicos estandarizados ${normalized}`,
      status: RuleConfigurationStatus.PUBLISHED,
      thresholds: canonicalThresholds,
      sourceReference:
        normalized === InstrumentCode.PHQ9
          ? "Kroenke et al. (2001)"
          : "Spitzer et al. (2006)",
      isCanonicalFallback: true,
    };
  }

  /**
   * Actualiza los datos de un borrador existente (DRAFT).
   */
  async updateDraft(
    id: string,
    data: UpdateRuleConfigurationDto,
    _userId: string,
  ) {
    const config = await this.getConfigurationById(id);

    if (config.status !== RuleConfigurationStatus.DRAFT) {
      throw new ConflictException(
        `Solo es posible editar configuraciones en estado DRAFT (estado actual: ${config.status})`,
      );
    }

    if (data.thresholds) {
      const maxScore = config.instrument.code === InstrumentCode.PHQ9 ? 27 : 21;
      const validation = validateThresholdRanges(
        data.thresholds as ThresholdRange[],
        maxScore,
      );
      if (!validation.isValid) {
        throw new BadRequestException(
          `Configuración de umbrales inválida: ${validation.errors.join("; ")}`,
        );
      }
    }

    return this.prisma.ruleConfiguration.update({
      where: { id },
      data: {
        ...(data.title ? { title: data.title } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.sourceReference
          ? { sourceReference: data.sourceReference }
          : {}),
        ...(data.thresholds ? { thresholds: data.thresholds as any } : {}),
      },
      include: { instrument: true },
    });
  }

  /**
   * Envía un borrador a revisión clínica (DRAFT -> IN_REVIEW).
   */
  async submitReview(id: string, _userId: string) {
    const config = await this.getConfigurationById(id);

    if (config.status !== RuleConfigurationStatus.DRAFT) {
      throw new ConflictException(
        `Solo se puede enviar a revisión desde estado DRAFT (estado actual: ${config.status})`,
      );
    }

    return this.prisma.ruleConfiguration.update({
      where: { id },
      data: { status: RuleConfigurationStatus.IN_REVIEW },
      include: { instrument: true },
    });
  }

  /**
   * Aprueba una configuración en revisión (IN_REVIEW -> APPROVED).
   * RF-RULE-06/CA-03: Exige referencia de revisión y rol autorizado.
   */
  async approve(id: string, reviewerId: string, reviewReference: string) {
    const config = await this.getConfigurationById(id);

    if (config.status !== RuleConfigurationStatus.IN_REVIEW) {
      throw new ConflictException(
        `Solo se pueden aprobar configuraciones en estado IN_REVIEW (estado actual: ${config.status})`,
      );
    }

    return this.prisma.ruleConfiguration.update({
      where: { id },
      data: {
        status: RuleConfigurationStatus.APPROVED,
        approvedByUserId: reviewerId,
        reviewReference,
      },
      include: { instrument: true },
    });
  }

  /**
   * Publica una configuración aprobada (APPROVED -> PUBLISHED).
   * RNF-MOD-03: Archiva atómicamente la versión vigente previa para evitar solapamientos.
   */
  async publish(id: string, _userId: string) {
    const config = await this.getConfigurationById(id);

    if (config.status !== RuleConfigurationStatus.APPROVED) {
      throw new ConflictException(
        `Solo se pueden publicar configuraciones en estado APPROVED (estado actual: ${config.status})`,
      );
    }

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      // 1. Archivar versión previa vigente si existe
      await tx.ruleConfiguration.updateMany({
        where: {
          instrumentId: config.instrumentId,
          status: RuleConfigurationStatus.PUBLISHED,
        },
        data: {
          status: RuleConfigurationStatus.ARCHIVED,
          archivedAt: now,
          validTo: now,
        },
      });

      // 2. Publicar nueva versión
      return tx.ruleConfiguration.update({
        where: { id },
        data: {
          status: RuleConfigurationStatus.PUBLISHED,
          publishedAt: now,
          validFrom: now,
          validTo: null,
        },
        include: { instrument: true },
      });
    });
  }

  /**
   * Archiva una configuración (PUBLISHED -> ARCHIVED).
   */
  async archive(id: string, _userId: string) {
    const config = await this.getConfigurationById(id);

    if (config.status === RuleConfigurationStatus.ARCHIVED) {
      throw new BadRequestException(
        "La configuración ya se encuentra archivada.",
      );
    }

    const now = new Date();
    return this.prisma.ruleConfiguration.update({
      where: { id },
      data: {
        status: RuleConfigurationStatus.ARCHIVED,
        archivedAt: now,
        validTo: now,
      },
      include: { instrument: true },
    });
  }
}
