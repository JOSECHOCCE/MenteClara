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
  type SimulatorChecklistDto,
  type SimulatorChecklistItemDto,
  validateChecklistInput,
  validateChecklistRevision,
  assertChecklistNotSharedByDefault,
  CANONICAL_CHECKLIST_SUGGESTIONS,
} from "@campusmente/contracts";
import {
  CreateSimulatorChecklistDto,
  UpdateSimulatorChecklistDto,
} from "./dto/checklist.dto.js";

/**
 * Servicio de persistencia y gestión de checklists privadas de primera visita (CM-CHK-001)
 * RF-SIM-06, HU-SIM-04, RNF-SEC-04.
 */
@Injectable()
export class ChecklistService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  /**
   * Crea una nueva checklist privada de preparación para el estudiante autenticado.
   * RF-SIM-06/CA-01..03, HU-SIM-04/CA-01.
   * Si no se especifican ítems, precarga las sugerencias institucionales canónicas.
   */
  async createChecklist(
    userId: string,
    dto: CreateSimulatorChecklistDto,
  ): Promise<SimulatorChecklistDto> {
    const val = validateChecklistInput(dto);
    if (!val.valid) {
      throw new BadRequestException(val.errors.join("; "));
    }

    const itemsToCreate =
      dto.items && dto.items.length > 0
        ? dto.items.map((it, idx) => ({
            text: it.text,
            isCompleted: it.isCompleted ?? false,
            displayOrder: it.displayOrder ?? idx + 1,
            category: it.category ?? null,
          }))
        : CANONICAL_CHECKLIST_SUGGESTIONS.map((sug) => ({
            text: sug.text,
            isCompleted: false,
            displayOrder: sug.displayOrder,
            category: sug.category,
          }));

    const created = await this.prisma.simulatorChecklist.create({
      data: {
        userId,
        title: dto.title ?? "Mi lista de preparación",
        reasonsToCommunicate: dto.reasonsToCommunicate ?? null,
        questionsToAsk: dto.questionsToAsk ?? null,
        locationNotes: dto.locationNotes ?? null,
        validatedScheduleNotes: dto.validatedScheduleNotes ?? null,
        requiredDocuments: dto.requiredDocuments ?? null,
        bringQrPass: dto.bringQrPass ?? false,
        sharedWithProfessional: false, // RF-SIM-06/CA-03: privada por defecto
        revision: 1,
        items: {
          create: itemsToCreate,
        },
      },
      include: {
        items: {
          orderBy: { displayOrder: "asc" },
        },
      },
    });

    assertChecklistNotSharedByDefault(created);

    return this.mapChecklist(created);
  }

  /**
   * Lista todas las checklists privadas del estudiante autenticado.
   * Anti-IDOR: filtra estrictamente por userId del token de sesión.
   */
  async listMyChecklists(userId: string): Promise<SimulatorChecklistDto[]> {
    const lists = await this.prisma.simulatorChecklist.findMany({
      where: { userId },
      include: {
        items: {
          orderBy: { displayOrder: "asc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return lists.map((l) => this.mapChecklist(l));
  }

  /**
   * Consulta el detalle de una checklist por identificador.
   * Anti-IDOR: StudentB denegado con 403 Forbidden (RNF-SEC-04).
   */
  async getChecklistById(
    userId: string,
    checklistId: string,
  ): Promise<SimulatorChecklistDto> {
    const checklist = await this.prisma.simulatorChecklist.findUnique({
      where: { id: checklistId },
      include: {
        items: {
          orderBy: { displayOrder: "asc" },
        },
      },
    });

    if (!checklist) {
      throw new NotFoundException("Checklist de preparación no encontrada.");
    }

    if (checklist.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene acceso a esta checklist (RNF-SEC-04, S4).",
      );
    }

    return this.mapChecklist(checklist);
  }

  /**
   * Actualiza el contenido e ítems de la checklist con control de concurrencia optimista.
   * Anti-IDOR: StudentB denegado con 403 Forbidden.
   * Concurrencia: 409 Conflict si la revisión esperada no coincide.
   */
  async updateChecklist(
    userId: string,
    checklistId: string,
    dto: UpdateSimulatorChecklistDto,
  ): Promise<SimulatorChecklistDto> {
    const checklist = await this.prisma.simulatorChecklist.findUnique({
      where: { id: checklistId },
    });

    if (!checklist) {
      throw new NotFoundException("Checklist de preparación no encontrada.");
    }

    // Anti-IDOR (RNF-SEC-04, S4)
    if (checklist.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene autorización para modificar esta checklist (RNF-SEC-04, S4).",
      );
    }

    // Control de concurrencia optimista (S4)
    const revCheck = validateChecklistRevision(
      checklist.revision,
      dto.expectedRevision,
    );
    if (!revCheck.match) {
      throw new ConflictException({
        code: "OPTIMISTIC_CONCURRENCY_CONFLICT",
        message: revCheck.error,
        currentRevision: checklist.revision,
      });
    }

    const val = validateChecklistInput(dto);
    if (!val.valid) {
      throw new BadRequestException(val.errors.join("; "));
    }

    const nextRevision = checklist.revision + 1;

    return this.prisma.$transaction(async (tx) => {
      if (dto.items) {
        // Reemplazar ítems manteniendo orden y estado de completitud
        await tx.simulatorChecklistItem.deleteMany({
          where: { checklistId },
        });

        await tx.simulatorChecklistItem.createMany({
          data: dto.items.map((it, idx) => ({
            checklistId,
            text: it.text,
            isCompleted: it.isCompleted,
            displayOrder: it.displayOrder ?? idx + 1,
            category: it.category ?? null,
          })),
        });
      }

      const updated = await tx.simulatorChecklist.update({
        where: { id: checklistId },
        data: {
          ...(dto.title !== undefined && { title: dto.title }),
          ...(dto.reasonsToCommunicate !== undefined && {
            reasonsToCommunicate: dto.reasonsToCommunicate,
          }),
          ...(dto.questionsToAsk !== undefined && {
            questionsToAsk: dto.questionsToAsk,
          }),
          ...(dto.locationNotes !== undefined && {
            locationNotes: dto.locationNotes,
          }),
          ...(dto.validatedScheduleNotes !== undefined && {
            validatedScheduleNotes: dto.validatedScheduleNotes,
          }),
          ...(dto.requiredDocuments !== undefined && {
            requiredDocuments: dto.requiredDocuments,
          }),
          ...(dto.bringQrPass !== undefined && {
            bringQrPass: dto.bringQrPass,
          }),
          revision: nextRevision,
        },
        include: {
          items: {
            orderBy: { displayOrder: "asc" },
          },
        },
      });

      return this.mapChecklist(updated);
    });
  }

  /**
   * Elimina una checklist privada.
   * Anti-IDOR: StudentB denegado con 403 Forbidden.
   * El borrado no afecta a otros módulos ni fichas existentes.
   */
  async deleteChecklist(
    userId: string,
    checklistId: string,
  ): Promise<{ deleted: boolean; id: string }> {
    const checklist = await this.prisma.simulatorChecklist.findUnique({
      where: { id: checklistId },
    });

    if (!checklist) {
      throw new NotFoundException("Checklist de preparación no encontrada.");
    }

    if (checklist.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No tiene autorización para eliminar esta checklist (RNF-SEC-04, S4).",
      );
    }

    await this.prisma.simulatorChecklist.delete({
      where: { id: checklistId },
    });

    return {
      deleted: true,
      id: checklistId,
    };
  }

  private mapChecklist(checklist: any): SimulatorChecklistDto {
    return {
      id: checklist.id,
      userId: checklist.userId,
      title: checklist.title,
      reasonsToCommunicate: checklist.reasonsToCommunicate,
      questionsToAsk: checklist.questionsToAsk,
      locationNotes: checklist.locationNotes,
      validatedScheduleNotes: checklist.validatedScheduleNotes,
      requiredDocuments: checklist.requiredDocuments,
      bringQrPass: checklist.bringQrPass,
      sharedWithProfessional: checklist.sharedWithProfessional,
      revision: checklist.revision,
      items: (checklist.items ?? []).map(
        (it: any): SimulatorChecklistItemDto => ({
          id: it.id,
          checklistId: it.checklistId,
          text: it.text,
          isCompleted: it.isCompleted,
          displayOrder: it.displayOrder,
          category: it.category,
          createdAt: it.createdAt,
          updatedAt: it.updatedAt,
        }),
      ),
      createdAt: checklist.createdAt,
      updatedAt: checklist.updatedAt,
    };
  }
}
