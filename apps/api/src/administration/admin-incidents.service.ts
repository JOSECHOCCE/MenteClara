import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  IncidentStatus,
  IncidentCategory,
  IncidentSeverity,
  IncidentHealthDataExposureError,
  InvalidIncidentTransitionError,
  MissingIncidentResolutionSummaryError,
  assertIncidentExcludesHealthAndSecrets,
  validateCreateIncidentPayload,
  validateUpdateIncidentPayload,
  type IncidentDto,
  type CreateIncidentDto,
  type UpdateIncidentDto,
  type IncidentFilterQuery,
  type AuthenticatedUser,
} from "@campusmente/contracts";

export interface IncidentContext {
  user: AuthenticatedUser;
}

/**
 * Servicio de gestión de incidentes técnicos y observabilidad (CM-ADM-010 / S10 / RF-ADMIN-07, RNF-OBS-03, HU-ADMIN-05)
 */
@Injectable()
export class AdminIncidentsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Mapea un registro Prisma a IncidentDto sanitizado
   */
  private mapToIncidentDto(incident: {
    id: string;
    title: string;
    description: string | null;
    category: string;
    severity: string;
    status: string;
    reportedByUserId: string | null;
    assignedToUserId: string | null;
    fingerprint: string | null;
    occurrenceCount: number;
    lastOccurredAt: Date;
    resolutionSummary: string | null;
    resolvedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): IncidentDto {
    const dto: IncidentDto = {
      id: incident.id,
      title: incident.title,
      description: incident.description,
      category: incident.category as IncidentCategory,
      severity: incident.severity as IncidentSeverity,
      status: incident.status as IncidentStatus,
      reportedByUserId: incident.reportedByUserId,
      assignedToUserId: incident.assignedToUserId,
      fingerprint: incident.fingerprint,
      occurrenceCount: incident.occurrenceCount,
      lastOccurredAt: incident.lastOccurredAt.toISOString(),
      resolutionSummary: incident.resolutionSummary,
      resolvedAt: incident.resolvedAt
        ? incident.resolvedAt.toISOString()
        : null,
      createdAt: incident.createdAt.toISOString(),
      updatedAt: incident.updatedAt.toISOString(),
    };

    // Salvaguarda: garantiza que el DTO devuelto no expone salud ni secretos (Spec S10)
    assertIncidentExcludesHealthAndSecrets(dto);
    return dto;
  }

  /**
   * Lista incidentes técnicos con filtros opcionales de estado, categoría y severidad (GET /admin/incidents)
   */
  async listIncidents(query?: IncidentFilterQuery): Promise<IncidentDto[]> {
    const where: Record<string, unknown> = {};

    if (query?.status) {
      where.status = query.status;
    }
    if (query?.category) {
      where.category = query.category;
    }
    if (query?.severity) {
      where.severity = query.severity;
    }

    const incidents = await this.prisma.incident.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return incidents.map((inc) => this.mapToIncidentDto(inc));
  }

  /**
   * Consulta un incidente por su ID (GET /admin/incidents/:id)
   */
  async getIncidentById(id: string): Promise<IncidentDto> {
    const incident = await this.prisma.incident.findUnique({
      where: { id },
    });

    if (!incident) {
      throw new NotFoundException(`Incidente con ID "${id}" no encontrado.`);
    }

    return this.mapToIncidentDto(incident);
  }

  /**
   * Crea un incidente o deduplica una alerta técnica por fingerprint (POST /admin/incidents)
   * RF-ADMIN-07, RNF-OBS-03, HU-ADMIN-05
   */
  async createIncident(
    rawPayload: unknown,
    context: IncidentContext,
  ): Promise<IncidentDto> {
    let payload: CreateIncidentDto;
    try {
      payload = validateCreateIncidentPayload(rawPayload);
    } catch (err) {
      if (
        err instanceof IncidentHealthDataExposureError ||
        (err instanceof Error && err.name === "IncidentHealthDataExposureError")
      ) {
        throw new BadRequestException(err.message);
      }
      if (err instanceof Error) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }

    // Deduplicación de alertas técnicas por fingerprint (RNF-OBS-03/CA-01, HU-ADMIN-05)
    if (payload.fingerprint) {
      const existing = await this.prisma.incident.findFirst({
        where: {
          fingerprint: payload.fingerprint,
          status: { not: IncidentStatus.CLOSED },
        },
      });

      if (existing) {
        // Alerta duplicada: incrementa occurrenceCount y actualiza lastOccurredAt
        const updated = await this.prisma.incident.update({
          where: { id: existing.id },
          data: {
            occurrenceCount: existing.occurrenceCount + 1,
            lastOccurredAt: new Date(),
            // Elevar severidad si la nueva es más alta (p.ej. CRITICAL)
            severity:
              payload.severity === IncidentSeverity.CRITICAL
                ? IncidentSeverity.CRITICAL
                : existing.severity,
          },
        });

        await this.auditService.record({
          action: "INCIDENT_ALERT_OCCURRENCE",
          entityType: "Incident",
          entityId: existing.id,
          actorId: context.user.id,
          actorRole: context.user.role,
          outcome: "SUCCESS",
          metadata: {
            fingerprint: payload.fingerprint,
            occurrenceCount: updated.occurrenceCount,
            category: updated.category,
            severity: updated.severity,
          },
        });

        return this.mapToIncidentDto(updated);
      }
    }

    // Creación de nuevo incidente
    const now = new Date();
    const created = await this.prisma.incident.create({
      data: {
        title: payload.title,
        description: payload.description || null,
        category: payload.category,
        severity: payload.severity,
        status: IncidentStatus.OPEN,
        reportedByUserId: context.user.id,
        assignedToUserId: payload.assignedToUserId || null,
        fingerprint: payload.fingerprint || null,
        occurrenceCount: 1,
        lastOccurredAt: now,
        createdAt: now,
        updatedAt: now,
      },
    });

    await this.auditService.record({
      action: "INCIDENT_CREATED",
      entityType: "Incident",
      entityId: created.id,
      actorId: context.user.id,
      actorRole: context.user.role,
      outcome: "SUCCESS",
      metadata: {
        title: created.title,
        category: created.category,
        severity: created.severity,
        status: created.status,
        fingerprint: created.fingerprint,
        assignedToUserId: created.assignedToUserId,
      },
    });

    return this.mapToIncidentDto(created);
  }

  /**
   * Actualiza el estado, responsable o resolución de un incidente (PATCH /admin/incidents/:id)
   * RF-ADMIN-07/CA-01, RF-ADMIN-07/CA-02, HU-ADMIN-05/CA-02, Spec S10
   */
  async updateIncident(
    id: string,
    rawPayload: unknown,
    context: IncidentContext,
  ): Promise<IncidentDto> {
    const existing = await this.prisma.incident.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Incidente con ID "${id}" no encontrado.`);
    }

    let payload: UpdateIncidentDto;
    try {
      payload = validateUpdateIncidentPayload(
        rawPayload,
        existing.status as IncidentStatus,
      );
    } catch (err) {
      if (
        err instanceof InvalidIncidentTransitionError ||
        err instanceof MissingIncidentResolutionSummaryError ||
        err instanceof IncidentHealthDataExposureError
      ) {
        throw new BadRequestException(err.message);
      }
      if (err instanceof Error) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }

    const dataToUpdate: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (payload.status) {
      dataToUpdate.status = payload.status;
      if (payload.status === IncidentStatus.CLOSED) {
        dataToUpdate.resolutionSummary = payload.resolutionSummary;
        dataToUpdate.resolvedAt = new Date();
      } else if (
        payload.status === IncidentStatus.OPEN &&
        existing.status === IncidentStatus.CLOSED
      ) {
        // Reapertura
        dataToUpdate.resolvedAt = null;
      }
    }

    if (payload.severity) {
      dataToUpdate.severity = payload.severity;
    }

    if (payload.assignedToUserId !== undefined) {
      dataToUpdate.assignedToUserId = payload.assignedToUserId;
    }

    const updated = await this.prisma.incident.update({
      where: { id },
      data: dataToUpdate,
    });

    const isClosed = payload.status === IncidentStatus.CLOSED;
    await this.auditService.record({
      action: isClosed ? "INCIDENT_CLOSED" : "INCIDENT_UPDATED",
      entityType: "Incident",
      entityId: updated.id,
      actorId: context.user.id,
      actorRole: context.user.role,
      outcome: "SUCCESS",
      metadata: {
        previousStatus: existing.status,
        newStatus: updated.status,
        assignedToUserId: updated.assignedToUserId,
        severity: updated.severity,
        resolutionSummary: updated.resolutionSummary,
        resolvedAt: updated.resolvedAt
          ? updated.resolvedAt.toISOString()
          : null,
      },
    });

    return this.mapToIncidentDto(updated);
  }
}
