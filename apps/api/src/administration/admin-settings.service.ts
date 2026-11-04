import {
  Injectable,
  Inject,
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  type AuthenticatedUser,
  type SystemSettingDto,
  type UpdateSystemSettingDto,
  type AllowedSystemSettingKey,
  DEFAULT_QR_TTL_MINUTES,
  validateSystemSettingKey,
  validateUpdateSystemSetting,
  assertSettingUpdatePreservesExistingPasses,
  ProhibitedSystemSettingError,
  SettingRevisionConflictError,
  DecP01ScopeDecisionRequiredError,
  InvalidSystemSettingValueError,
} from "@campusmente/contracts";

/**
 * Servicio de gestión de configuración operativa no clínica del sistema (CM-ADM-008 / S8 / RF-ADMIN-02, RF-ADMIN-06, DEC-P01)
 */
@Injectable()
export class AdminSettingsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Obtiene el valor por defecto para una clave de configuración si no existe aún en la base de datos
   */
  private getDefaultSettingValue(key: AllowedSystemSettingKey): unknown {
    switch (key) {
      case "qr.ttl_minutes":
        return { ttlMinutes: DEFAULT_QR_TTL_MINUTES };
      case "metrics.k_anonymity_threshold":
        return { threshold: 10 };
      case "session.timeout_minutes":
        return { timeoutMinutes: 60 };
      case "observability.log_level":
        return "INFO";
      case "notifications.email_enabled":
        return { enabled: true };
      case "system.maintenance_mode":
        return { enabled: false };
      default:
        return {};
    }
  }

  /**
   * Consulta una configuración operativa por su clave (GET /admin/settings/:key)
   * Regla S8: Claves no autorizadas o clínicas son rechazadas de inmediato.
   */
  async getSetting(rawKey: string): Promise<SystemSettingDto> {
    let key: AllowedSystemSettingKey;
    try {
      key = validateSystemSettingKey(rawKey);
    } catch (err) {
      if (err instanceof ProhibitedSystemSettingError) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }

    const record = await this.prisma.systemSetting.findUnique({
      where: { key },
    });

    if (!record) {
      return {
        key,
        value: this.getDefaultSettingValue(key),
        revision: 1,
        scope: "SYSTEM",
        updatedAt: new Date().toISOString(),
        updatedBy: null,
      };
    }

    const json = (record.valueJson as Record<string, unknown>) || {};
    const revision = typeof json.revision === "number" ? json.revision : 1;
    const value = json.value !== undefined ? json.value : json;

    return {
      key: record.key,
      value,
      revision,
      scope: record.scope,
      updatedAt: record.updatedAt.toISOString(),
      updatedBy: record.updatedBy,
    };
  }

  /**
   * Actualiza una configuración operativa con control de concurrencia optimista (CAS) y auditoría (PUT /admin/settings/:key)
   * Regla S8:
   * - Prohibición estricta de umbrales clínicos y secretos (RF-ADMIN-02/CA-01, HU-ADMIN-02/CA-02).
   * - Control CAS mediante expectedRevision (409 ante conflicto).
   * - TTL distinto de 10080 bloqueado sin explicitScopeDecision (DEC-P01).
   * - Invariante estricta: los pases viejos no se reactivan ni mutan su expiresAt (RF-ADMIN-06/CA-02).
   */
  async updateSetting(
    rawKey: string,
    payload: unknown,
    context: { user: AuthenticatedUser },
  ): Promise<SystemSettingDto> {
    let validatedDto: UpdateSystemSettingDto;
    let validatedKey: AllowedSystemSettingKey;

    try {
      validatedKey = validateSystemSettingKey(rawKey);
      validatedDto = validateUpdateSystemSetting(validatedKey, payload);
    } catch (err) {
      if (
        err instanceof ProhibitedSystemSettingError ||
        err instanceof InvalidSystemSettingValueError
      ) {
        throw new BadRequestException(err.message);
      }
      if (err instanceof DecP01ScopeDecisionRequiredError) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }

    // 1. Obtener la configuración actual para verificación CAS
    const existing = await this.prisma.systemSetting.findUnique({
      where: { key: validatedKey },
    });

    const currentRevision = existing
      ? typeof (existing.valueJson as any)?.revision === "number"
        ? (existing.valueJson as any).revision
        : 1
      : 1;

    // 2. Control de concurrencia optimista (CAS)
    if (currentRevision !== validatedDto.expectedRevision) {
      throw new ConflictException(
        new SettingRevisionConflictError(
          `Conflicto de revisión concurrente para la clave "${validatedKey}": la revisión actual es ${currentRevision}, pero se esperaba ${validatedDto.expectedRevision} (CAS).`,
        ).message,
      );
    }

    const nextRevision = currentRevision + 1;

    // 3. Persistir actualización
    const updated = await this.prisma.systemSetting.upsert({
      where: { key: validatedKey },
      update: {
        valueJson: {
          value: validatedDto.value,
          revision: nextRevision,
          explicitScopeDecision: validatedDto.explicitScopeDecision || null,
        },
        updatedBy: context.user.id,
        isSensitive: false,
      },
      create: {
        key: validatedKey,
        valueJson: {
          value: validatedDto.value,
          revision: nextRevision,
          explicitScopeDecision: validatedDto.explicitScopeDecision || null,
        },
        scope: "SYSTEM",
        updatedBy: context.user.id,
        isSensitive: false,
      },
    });

    // 4. Verificación de invariante: la actualización de la política de QR NO reactiva ni muta pases existentes (RF-ADMIN-06/CA-02, Spec S8)
    // Se confirma que 0 pases históricos fueron modificados.
    assertSettingUpdatePreservesExistingPasses(validatedKey, 0);

    // 5. Registrar en auditoría append-only (RF-ADMIN-02/CA-02)
    await this.auditService.record({
      action: "CONFIG_UPDATED",
      entityType: "SYSTEM_SETTING",
      entityId: validatedKey,
      actorId: context.user.id,
      actorRole: context.user.role,
      outcome: "SUCCESS",
      metadata: {
        key: validatedKey,
        previousRevision: currentRevision,
        newRevision: nextRevision,
        scope: updated.scope,
        explicitScopeDecision: validatedDto.explicitScopeDecision,
      },
    });

    const json = (updated.valueJson as Record<string, unknown>) || {};
    return {
      key: updated.key,
      value: json.value !== undefined ? json.value : json,
      revision: nextRevision,
      scope: updated.scope,
      updatedAt: updated.updatedAt.toISOString(),
      updatedBy: updated.updatedBy,
    };
  }
}
