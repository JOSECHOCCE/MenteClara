import {
  Injectable,
  Inject,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditImmutabilityError } from "../common/audit/audit.service.js";
import {
  UserRole,
  type AuthenticatedUser,
  validateAdminAuditQuery,
  sanitizeAuditEventForAdmin,
  assertAdminAuditEventExcludesSecretsAndClinicalBody,
  type SanitizedAdminAuditEventDto,
} from "@campusmente/contracts";

export interface PaginatedAdminAuditResult {
  items: SanitizedAdminAuditEventDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Servicio de auditoría administrativa con minimización de datos, exclusión de cuerpo clínico y salida sin secretos (CM-ADM-007 / S7 / RF-ADMIN-04, HU-ADMIN-04)
 */
@Injectable()
export class AdminAuditService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Consulta registros de auditoría filtrados y paginados garantizando que el admin no vea cuerpo de fichas
   * y que los profesionales solo accedan a sus propios eventos (S7).
   */
  async getAuditEvents(
    query: unknown,
    context: { user: AuthenticatedUser },
  ): Promise<PaginatedAdminAuditResult> {
    const validation = validateAdminAuditQuery(query);
    if (!validation.success || !validation.data) {
      throw new BadRequestException(
        validation.error ||
          "Parámetros de consulta de auditoría inválidos (S7).",
      );
    }

    const {
      startDate,
      endDate,
      action,
      entityType,
      actorId,
      outcome,
      page = 1,
      limit = 20,
    } = validation.data;

    const where: any = {};

    // 1. Regla S7: Query ajena no filtra identidad excesiva
    // Si el usuario es un psicólogo o profesional, SOLO puede consultar sus propios registros
    if (context.user.role === UserRole.PSYCHOLOGIST) {
      if (actorId && actorId !== context.user.id) {
        throw new ForbiddenException(
          "Profesionales solo pueden consultar sus propios registros de auditoría (S7).",
        );
      }
      where.actorId = context.user.id;
    } else if (actorId) {
      where.actorId = actorId;
    }

    // 2. Filtros temporales
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (outcome) where.outcome = outcome;

    const skip = (page - 1) * limit;

    const [rawEvents, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.auditEvent.count({ where }),
    ]);

    // 3. Reglas S7: Admin no ve cuerpo de ficha y Salida sin secretos
    const items = rawEvents.map((raw) => {
      const sanitized = sanitizeAuditEventForAdmin(raw);
      assertAdminAuditEventExcludesSecretsAndClinicalBody(sanitized);
      return sanitized;
    });

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Prohibición estricta de edición de registros de auditoría (RNF-AUD-02, HU-ADMIN-04/CA-02)
   */
  update(_id: string, _data: unknown): never {
    throw new AuditImmutabilityError(
      "Los registros de auditoría son inmutables (append-only) y no pueden modificarse (HU-ADMIN-04/CA-02).",
    );
  }

  /**
   * Prohibición estricta de borrado de registros de auditoría (RNF-AUD-02, HU-ADMIN-04/CA-02)
   */
  delete(_id: string): never {
    throw new AuditImmutabilityError(
      "Los registros de auditoría son inmutables (append-only) y no pueden eliminarse (HU-ADMIN-04/CA-02).",
    );
  }
}
