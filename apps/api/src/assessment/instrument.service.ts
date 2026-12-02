import { Injectable, Inject, NotFoundException, Logger } from "@nestjs/common";
import {
  InstrumentCode,
  InstrumentCategory,
  InstrumentVersionStatus,
  CANONICAL_PHQ9_INSTRUMENT,
  CANONICAL_GAD7_INSTRUMENT,
  CANONICAL_COMPLEMENTARY_INSTRUMENT,
  type ActiveInstrumentDTO,
  type CanonicalInstrumentDefinition,
  type InstrumentItem,
  type ScaleOption,
} from "@campusmente/contracts";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";

@Injectable()
export class InstrumentService {
  private readonly logger = new Logger(InstrumentService.name);

  // Mapa en memoria de instrumentos canónicos autorizados como fuente pura de respaldo
  private readonly canonicalInstruments: Record<
    string,
    CanonicalInstrumentDefinition
  > = {
    [InstrumentCode.PHQ9]: CANONICAL_PHQ9_INSTRUMENT,
    [InstrumentCode.GAD7]: CANONICAL_GAD7_INSTRUMENT,
    [InstrumentCode.COMPLEMENTARY]: CANONICAL_COMPLEMENTARY_INSTRUMENT,
  };

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Obtiene la lista de instrumentos clínicos activos y vigentes (/instruments/active).
   * RF-EVAL-02, RF-EVAL-03, RF-EVAL-04.
   * Consulta la base de datos para versiones publicadas o usa las canónicas garantizadas.
   */
  async getActiveInstruments(): Promise<ActiveInstrumentDTO[]> {
    try {
      const dbInstruments = await this.prisma.clinicalInstrument.findMany({
        include: {
          versions: {
            where: {
              status: InstrumentVersionStatus.PUBLISHED,
            },
            orderBy: {
              versionNumber: "desc",
            },
            take: 1,
          },
        },
      });

      if (dbInstruments.length > 0) {
        const activeList: ActiveInstrumentDTO[] = [];

        for (const inst of dbInstruments) {
          const publishedVersion = inst.versions[0];
          if (!publishedVersion) continue;

          activeList.push({
            code: inst.code as InstrumentCode,
            name: inst.name,
            title: publishedVersion.title,
            description:
              publishedVersion.description || inst.description || undefined,
            category: inst.category as InstrumentCategory,
            versionNumber: publishedVersion.versionNumber,
            instructions: publishedVersion.instructions,
            referencePeriod: publishedVersion.referencePeriod,
            language: publishedVersion.language,
            sourceReference: publishedVersion.sourceReference,
            isDemo: publishedVersion.isDemo,
            isComplementary: inst.category === InstrumentCategory.COMPLEMENTARY,
            scaleOptions:
              publishedVersion.scaleOptions as unknown as ScaleOption[],
            items: publishedVersion.items as unknown as InstrumentItem[],
          });
        }

        if (activeList.length > 0) {
          return activeList;
        }
      }
    } catch (err) {
      this.logger.warn(
        `No se pudo consultar la base de datos de instrumentos, usando definiciones canónicas: ${err}`,
      );
    }

    // Retorno canónico garantizado determinista
    return [
      this.toActiveDto(CANONICAL_PHQ9_INSTRUMENT, 1),
      this.toActiveDto(CANONICAL_GAD7_INSTRUMENT, 1),
      this.toActiveDto(CANONICAL_COMPLEMENTARY_INSTRUMENT, 1),
    ];
  }

  /**
   * Obtiene la definición y versión activa de un instrumento por su código.
   */
  async getInstrumentByCode(code: string): Promise<ActiveInstrumentDTO> {
    const normalizedCode = code.trim().toUpperCase();

    try {
      const dbInstrument = await this.prisma.clinicalInstrument.findUnique({
        where: { code: normalizedCode },
        include: {
          versions: {
            where: {
              status: InstrumentVersionStatus.PUBLISHED,
            },
            orderBy: {
              versionNumber: "desc",
            },
            take: 1,
          },
        },
      });

      if (dbInstrument && dbInstrument.versions.length > 0) {
        const version = dbInstrument.versions[0];
        if (version) {
          return {
            code: dbInstrument.code as InstrumentCode,
            name: dbInstrument.name,
            title: version.title,
            description:
              version.description || dbInstrument.description || undefined,
            category: dbInstrument.category as InstrumentCategory,
            versionNumber: version.versionNumber,
            instructions: version.instructions,
            referencePeriod: version.referencePeriod,
            language: version.language,
            sourceReference: version.sourceReference,
            isDemo: version.isDemo,
            isComplementary:
              dbInstrument.category === InstrumentCategory.COMPLEMENTARY,
            scaleOptions: version.scaleOptions as unknown as ScaleOption[],
            items: version.items as unknown as InstrumentItem[],
          };
        }
      }
    } catch (err) {
      this.logger.warn(
        `Error al buscar instrumento en BD (${normalizedCode}), verificando catálogo canónico: ${err}`,
      );
    }

    const canonical = this.canonicalInstruments[normalizedCode];
    if (!canonical) {
      throw new NotFoundException(
        `Instrumento clínico no encontrado: '${code}'`,
      );
    }

    return this.toActiveDto(canonical, 1);
  }

  /**
   * Asegura la persistencia de los instrumentos canónicos en la base de datos.
   */
  async seedCanonicalInstruments(): Promise<{ seeded: number }> {
    let count = 0;
    const instruments = [
      CANONICAL_PHQ9_INSTRUMENT,
      CANONICAL_GAD7_INSTRUMENT,
      CANONICAL_COMPLEMENTARY_INSTRUMENT,
    ];

    for (const def of instruments) {
      const existing = await this.prisma.clinicalInstrument.findUnique({
        where: { code: def.code },
        include: { versions: true },
      });

      if (!existing) {
        const created = await this.prisma.clinicalInstrument.create({
          data: {
            code: def.code,
            name: def.name,
            description: def.description,
            category: def.category,
            versions: {
              create: {
                versionNumber: 1,
                title: def.title,
                description: def.description,
                instructions: def.instructions,
                referencePeriod: def.referencePeriod,
                language: def.language,
                sourceReference: def.sourceReference,
                isDemo: def.isDemo,
                status: InstrumentVersionStatus.PUBLISHED,
                publishedAt: new Date(),
                validFrom: new Date(),
                items: def.items as any,
                scaleOptions: def.scaleOptions as any,
              },
            },
          },
          include: { versions: true },
        });

        // Actualizar currentVersionId
        if (created.versions[0]) {
          await this.prisma.clinicalInstrument.update({
            where: { id: created.id },
            data: { currentVersionId: created.versions[0].id },
          });
        }
        count++;
      }
    }

    return { seeded: count };
  }

  private toActiveDto(
    def: CanonicalInstrumentDefinition,
    versionNumber: number,
  ): ActiveInstrumentDTO {
    return {
      code: def.code,
      name: def.name,
      title: def.title,
      description: def.description,
      category: def.category,
      versionNumber,
      instructions: def.instructions,
      referencePeriod: def.referencePeriod,
      language: def.language,
      sourceReference: def.sourceReference,
      isDemo: def.isDemo,
      isComplementary: def.isComplementary,
      scaleOptions: def.scaleOptions,
      items: def.items,
    };
  }
}
