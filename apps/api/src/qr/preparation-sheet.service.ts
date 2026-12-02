import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  type PreparationSheetDto,
  PreparationSheetSource,
  validatePreparationSheetInput,
  validatePreparationSheetRevision,
  sanitizePreparationSheetTexts,
  assertPreparationSheetOwnership,
  resolvePreparationSheetSource,
  createPreparationDraftPreview,
  handleDraftActionContract,
  type PreparationDraftPreview,
  type DraftActionOutcome,
} from "@campusmente/contracts";
import {
  CreatePreparationSheetDto,
  UpdatePreparationSheetDto,
  ImportPreparationDraftDto,
} from "./dto/preparation-sheet.dto.js";

/**
 * Servicio de gestión y persistencia de fichas privadas de preparación presencial (CM-FIC-001)
 * RF-QR-01, HU-QR-01, HU-QR-02, RNF-SEC-04.
 */
@Injectable()
export class PreparationSheetService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Crea una nueva ficha privada de preparación para el estudiante autenticado.
   * RF-QR-01/CA-01..03, HU-QR-01/CA-01.
   */
  async create(
    userId: string,
    dto: CreatePreparationSheetDto,
  ): Promise<PreparationSheetDto> {
    const sanitized = sanitizePreparationSheetTexts(dto);
    const val = validatePreparationSheetInput(sanitized);
    if (!val.valid) {
      throw new BadRequestException(val.errors.join("; "));
    }

    const created = await this.prisma.preparationSheet.create({
      data: {
        userId,
        concerns: sanitized.concerns ?? null,
        questions: sanitized.questions ?? null,
        goals: sanitized.goals ?? null,
        selectedTopicIds: sanitized.selectedTopicIds ?? [],
        source: sanitized.source ?? PreparationSheetSource.MANUAL,
        revision: 1,
      },
    });

    return this.mapSheet(created);
  }

  /**
   * Lista todas las fichas privadas pertenecientes al estudiante autenticado.
   * Anti-IDOR: filtra estrictamente por userId de la sesión.
   */
  async listMySheets(userId: string): Promise<PreparationSheetDto[]> {
    const sheets = await this.prisma.preparationSheet.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });

    return sheets.map((s) => this.mapSheet(s));
  }

  /**
   * Consulta una ficha específica por identificador.
   * Anti-IDOR: StudentB denegado con 403 Forbidden (RNF-SEC-04).
   */
  async getById(userId: string, sheetId: string): Promise<PreparationSheetDto> {
    const sheet = await this.prisma.preparationSheet.findUnique({
      where: { id: sheetId },
    });

    if (!sheet) {
      throw new NotFoundException("Ficha de preparación no encontrada.");
    }

    try {
      assertPreparationSheetOwnership(sheet.userId, userId);
    } catch {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta ficha de preparación (RNF-SEC-04, S1).",
      );
    }

    return this.mapSheet(sheet);
  }

  /**
   * Actualiza los campos de la ficha con control de concurrencia optimista y Anti-IDOR.
   * Anti-IDOR: 403 Forbidden para StudentB.
   * Concurrencia: 409 Conflict si la revisión esperada no coincide.
   */
  async update(
    userId: string,
    sheetId: string,
    dto: UpdatePreparationSheetDto,
  ): Promise<PreparationSheetDto> {
    const sheet = await this.prisma.preparationSheet.findUnique({
      where: { id: sheetId },
    });

    if (!sheet) {
      throw new NotFoundException("Ficha de preparación no encontrada.");
    }

    // Anti-IDOR
    if (sheet.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene autorización para modificar esta ficha de preparación (RNF-SEC-04, S1).",
      );
    }

    // Control de concurrencia optimista (S1)
    const revCheck = validatePreparationSheetRevision(
      sheet.revision,
      dto.expectedRevision,
    );
    if (!revCheck.match) {
      throw new ConflictException({
        code: "OPTIMISTIC_CONCURRENCY_CONFLICT",
        message: revCheck.error,
        currentRevision: sheet.revision,
      });
    }

    const sanitized = sanitizePreparationSheetTexts(dto);
    const val = validatePreparationSheetInput(sanitized);
    if (!val.valid) {
      throw new BadRequestException(val.errors.join("; "));
    }

    const nextRevision = sheet.revision + 1;

    const updated = await this.prisma.preparationSheet.update({
      where: { id: sheetId },
      data: {
        ...(sanitized.concerns !== undefined && {
          concerns: sanitized.concerns,
        }),
        ...(sanitized.questions !== undefined && {
          questions: sanitized.questions,
        }),
        ...(sanitized.goals !== undefined && {
          goals: sanitized.goals,
        }),
        ...(sanitized.selectedTopicIds !== undefined && {
          selectedTopicIds: sanitized.selectedTopicIds,
        }),
        ...(sanitized.source !== undefined && {
          source: sanitized.source,
        }),
        revision: nextRevision,
      },
    });

    return this.mapSheet(updated);
  }

  /**
   * Elimina una ficha de preparación privada.
   * Anti-IDOR: StudentB denegado con 403 Forbidden.
   */
  async delete(
    userId: string,
    sheetId: string,
  ): Promise<{ deleted: boolean; id: string }> {
    const sheet = await this.prisma.preparationSheet.findUnique({
      where: { id: sheetId },
    });

    if (!sheet) {
      throw new NotFoundException("Ficha de preparación no encontrada.");
    }

    if (sheet.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene autorización para eliminar esta ficha de preparación (RNF-SEC-04, S1).",
      );
    }

    await this.prisma.preparationSheet.delete({
      where: { id: sheetId },
    });

    return {
      deleted: true,
      id: sheetId,
    };
  }

  /**
   * Genera una plantilla de previsualización local editable de borrador sin persistencia en base de datos.
   * RF-LLM-05/CA-01, Spec S13.
   */
  getDraftPreview(opts?: {
    concerns?: string | null;
    questions?: string | null;
    goals?: string | null;
    selectedTopicIds?: string[];
  }): PreparationDraftPreview {
    return createPreparationDraftPreview(opts);
  }

  /**
   * Importa o descarta un borrador de preparación con aislamiento de persistencia y preservación de origen.
   * Spec S13: "Cancelar no escribe; editar conserva source correcto; proveedor no ve ficha completada (CM-LLM-009)."
   * RF-LLM-05, HU-QR-02/CA-01, CA-02.
   */
  async importDraft(
    userId: string,
    dto: ImportPreparationDraftDto,
  ): Promise<DraftActionOutcome & { sheet?: PreparationSheetDto }> {
    // 1. Cancelar/Descartar no escribe (0 llamadas a la base de datos)
    if (dto.action === "DISCARD") {
      const outcome = handleDraftActionContract("DISCARD");
      return outcome;
    }

    // 2. Aplicar borrador a una ficha existente
    if (dto.sheetId) {
      const sheet = await this.prisma.preparationSheet.findUnique({
        where: { id: dto.sheetId },
      });

      if (!sheet) {
        throw new NotFoundException("Ficha de preparación no encontrada.");
      }

      // Anti-IDOR (RNF-SEC-04, S1)
      if (sheet.userId !== userId) {
        throw new ForbiddenException(
          "OWNERSHIP_VIOLATION_IDOR: No tiene autorización para modificar esta ficha de preparación (RNF-SEC-04, S1).",
        );
      }

      // Concurrencia optimista
      if (dto.expectedRevision !== undefined) {
        const revCheck = validatePreparationSheetRevision(
          sheet.revision,
          dto.expectedRevision,
        );
        if (!revCheck.match) {
          throw new ConflictException({
            code: "OPTIMISTIC_CONCURRENCY_CONFLICT",
            message: revCheck.error,
            currentRevision: sheet.revision,
          });
        }
      }

      const sanitized = sanitizePreparationSheetTexts(dto);
      const val = validatePreparationSheetInput(sanitized);
      if (!val.valid) {
        throw new BadRequestException(val.errors.join("; "));
      }

      const nextRevision = sheet.revision + 1;
      const targetSource = resolvePreparationSheetSource({
        currentSource: sheet.source,
        isFromLlmDraft: true,
        hasManualEdits: dto.hasManualEdits ?? false,
      });

      const updated = await this.prisma.preparationSheet.update({
        where: { id: dto.sheetId },
        data: {
          ...(sanitized.concerns !== undefined && {
            concerns: sanitized.concerns,
          }),
          ...(sanitized.questions !== undefined && {
            questions: sanitized.questions,
          }),
          ...(sanitized.goals !== undefined && { goals: sanitized.goals }),
          ...(sanitized.selectedTopicIds !== undefined && {
            selectedTopicIds: sanitized.selectedTopicIds,
          }),
          source: targetSource,
          revision: nextRevision,
        },
      });

      return {
        action: "APPLY",
        persisted: true,
        discarded: false,
        message: "Borrador aplicado exitosamente a la ficha existente.",
        sheet: this.mapSheet(updated),
      };
    }

    // 3. Aplicar borrador creando una nueva ficha privada
    const sanitized = sanitizePreparationSheetTexts(dto);
    const val = validatePreparationSheetInput(sanitized);
    if (!val.valid) {
      throw new BadRequestException(val.errors.join("; "));
    }

    const computedSource = resolvePreparationSheetSource({
      isFromLlmDraft: true,
      hasManualEdits: dto.hasManualEdits ?? false,
    });

    const created = await this.prisma.preparationSheet.create({
      data: {
        userId,
        concerns: sanitized.concerns ?? null,
        questions: sanitized.questions ?? null,
        goals: sanitized.goals ?? null,
        selectedTopicIds: sanitized.selectedTopicIds ?? [],
        source: computedSource,
        revision: 1,
      },
    });

    return {
      action: "APPLY",
      persisted: true,
      discarded: false,
      message:
        "Borrador aplicado exitosamente creando una nueva ficha privada.",
      sheet: this.mapSheet(created),
    };
  }

  private mapSheet(sheet: any): PreparationSheetDto {
    return {
      id: sheet.id,
      userId: sheet.userId,
      concerns: sheet.concerns,
      questions: sheet.questions,
      goals: sheet.goals,
      selectedTopicIds: sheet.selectedTopicIds ?? [],
      source: sheet.source,
      revision: sheet.revision,
      createdAt: sheet.createdAt,
      updatedAt: sheet.updatedAt,
    };
  }
}
