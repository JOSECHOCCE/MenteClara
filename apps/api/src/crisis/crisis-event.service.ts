import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  CrisisEvent,
  CrisisEventStatus,
  AcknowledgeCrisisEventResponse,
  validateCrisisEventPayload,
} from "@campusmente/contracts";
import {
  CreateCrisisEventDto,
  AcknowledgeCrisisEventDto,
} from "./dto/crisis-event.dto.js";

/**
 * Servicio de registro técnico de eventos de crisis y confirmación de lectura (CM-CRI-004)
 * RF-CRISIS-06, HU-CRISIS-04, RNF-AUD-03, RNF-PRI-04, DEC-P02
 */
@Injectable()
export class CrisisEventService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Registra un evento técnico de activación de crisis con minimización de datos (RF-CRISIS-06/CA-01)
   * Prohibición absoluta de guardar narrativa o contenido innecesario.
   */
  async createCrisisEvent(
    userId: string | undefined,
    dto: CreateCrisisEventDto,
  ): Promise<CrisisEvent> {
    const val = validateCrisisEventPayload(dto);
    if (!val.valid) {
      throw new ForbiddenException(val.errors.join("; "));
    }

    const event = await this.prisma.crisisEvent.create({
      data: {
        userId: userId ?? null,
        triggerSource: dto.triggerSource,
        ruleCode: dto.ruleCode,
        protocolCode: dto.protocolCode,
        protocolVersion: dto.protocolVersion,
        status: CrisisEventStatus.TRIGGERED,
      },
    });

    try {
      await this.auditService.record({
        action: "CRISIS_EVENT_TRIGGERED",
        entityType: "CrisisEvent",
        entityId: event.id,
        actorId: userId ?? "ANONYMOUS_HELP_TRIGGER",
        metadata: {
          triggerSource: event.triggerSource,
          ruleCode: event.ruleCode,
          protocolCode: event.protocolCode,
          protocolVersion: event.protocolVersion,
        },
      });
    } catch {
      // La auditoría no debe bloquear el registro del evento
    }

    return {
      id: event.id,
      userId: event.userId ?? undefined,
      triggerSource: event.triggerSource as any,
      ruleCode: event.ruleCode,
      protocolCode: event.protocolCode,
      protocolVersion: event.protocolVersion,
      status: event.status as any,
      acknowledgedAt: event.acknowledgedAt ?? undefined,
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
    };
  }

  /**
   * Registra la confirmación técnica de visualización de la pantalla de auxilio (acknowledgement)
   * Reglas estrictas (CM-CRI-004 / DEC-P02):
   * 1. Acknowledge no marca resolución clínica.
   * 2. Usuario ajeno no puede modificar el evento (Anti-IDOR / RNF-SEC-04).
   * 3. La auditoría no contiene texto crítico ni narrativa sensible.
   */
  async acknowledgeCrisisEvent(
    userId: string,
    eventId: string,
    dto?: AcknowledgeCrisisEventDto,
  ): Promise<AcknowledgeCrisisEventResponse> {
    const event = await this.prisma.crisisEvent.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      throw new NotFoundException(
        `Evento de crisis con ID ${eventId} no encontrado.`,
      );
    }

    // Salvaguarda Anti-IDOR: Un usuario ajeno no puede alterar eventos de otro estudiante
    if (event.userId && event.userId !== userId) {
      throw new ForbiddenException(
        "OWNERSHIP_VIOLATION_IDOR: No puede confirmar eventos de otros usuarios.",
      );
    }

    const nextStatus = dto?.routedToSafeResource
      ? CrisisEventStatus.SAFE_RESOURCE_ROUTED
      : CrisisEventStatus.ACKNOWLEDGED;

    const updated = await this.prisma.crisisEvent.update({
      where: { id: eventId },
      data: {
        status: nextStatus,
        acknowledgedAt: new Date(),
      },
    });

    try {
      await this.auditService.record({
        action: "CRISIS_EVENT_ACKNOWLEDGED",
        entityType: "CrisisEvent",
        entityId: eventId,
        actorId: userId,
        metadata: {
          status: nextStatus,
          triggerSource: updated.triggerSource,
          ruleCode: updated.ruleCode,
        },
      });
    } catch {
      // No bloqueante
    }

    return {
      event: {
        id: updated.id,
        userId: updated.userId ?? undefined,
        triggerSource: updated.triggerSource as any,
        ruleCode: updated.ruleCode,
        protocolCode: updated.protocolCode,
        protocolVersion: updated.protocolVersion,
        status: updated.status as any,
        acknowledgedAt: updated.acknowledgedAt ?? undefined,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
      clinicalResolution: false, // RF-CRISIS-06 / DEC-P02: Acknowledge jamás marca resolución clínica
      message:
        "Confirmación técnica de visualización registrada. El sistema distingue la confirmación de la atención clínica profesional.",
    };
  }

  /**
   * Consulta los eventos de crisis recientes del estudiante autenticado (Anti-IDOR)
   */
  async getMyRecentEvents(userId: string): Promise<CrisisEvent[]> {
    const events = await this.prisma.crisisEvent.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return events.map((e) => ({
      id: e.id,
      userId: e.userId ?? undefined,
      triggerSource: e.triggerSource as any,
      ruleCode: e.ruleCode,
      protocolCode: e.protocolCode,
      protocolVersion: e.protocolVersion,
      status: e.status as any,
      acknowledgedAt: e.acknowledgedAt ?? undefined,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    }));
  }
}
