import { Injectable, Inject } from "@nestjs/common";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import {
  AuditEventPayload,
  sanitizeAuditMetadata,
} from "@campusmente/contracts";

/**
 * Error lanzado ante cualquier intento de mutación destructiva o edición sobre auditoría (RNF-AUD-02)
 */
export class AuditImmutabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuditImmutabilityError";
  }
}

/**
 * Servicio central de auditoría append-only para eventos del sistema (RNF-AUD-01, RNF-AUD-02, DOC-22)
 */
@Injectable()
export class AuditService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Registra un evento de auditoría de solo adición asegurando redacción de metadatos (RNF-AUD-01)
   */
  async record(payload: AuditEventPayload) {
    const rawMeta = payload.metadata ? { ...payload.metadata } : {};
    if (payload.requestId && !rawMeta.requestId) {
      rawMeta.requestId = payload.requestId;
    }

    const sanitizedMeta = sanitizeAuditMetadata(rawMeta);
    const outcome = payload.outcome || "SUCCESS";

    return await this.prisma.auditEvent.create({
      data: {
        action: String(payload.action),
        entityType: payload.entityType,
        entityId: payload.entityId ?? null,
        actorId: payload.actorId ?? null,
        actorRole: payload.actorRole ? String(payload.actorRole) : null,
        outcome: String(outcome),
        metadata: sanitizedMeta as any,
        ipHash: payload.ipHash ?? null,
      },
    });
  }

  /**
   * Prohíbe terminantemente la edición de registros de auditoría (RNF-AUD-02)
   */
  update(_id: string, _data: unknown): never {
    throw new AuditImmutabilityError(
      "Los registros de auditoría son inmutables (append-only) y no pueden modificarse (RNF-AUD-02).",
    );
  }

  /**
   * Prohíbe terminantemente el borrado de registros de auditoría (RNF-AUD-02)
   */
  delete(_id: string): never {
    throw new AuditImmutabilityError(
      "Los registros de auditoría son inmutables (append-only) y no pueden eliminarse (RNF-AUD-02).",
    );
  }

  /**
   * Consulta de solo lectura paginada de eventos para paneles autorizados
   */
  async findRecentEvents(
    options: {
      limit?: number;
      entityType?: string;
      actorId?: string;
      action?: string;
    } = {},
  ) {
    return await this.prisma.auditEvent.findMany({
      where: {
        ...(options.entityType ? { entityType: options.entityType } : {}),
        ...(options.actorId ? { actorId: options.actorId } : {}),
        ...(options.action ? { action: options.action } : {}),
      },
      take: Math.min(options.limit || 20, 100),
      orderBy: { createdAt: "desc" },
    });
  }
}
