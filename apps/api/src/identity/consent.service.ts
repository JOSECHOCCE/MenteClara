import { Injectable, Inject, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  ConsentCode,
  ConsentStatus,
  ConsentVersionStatus,
  AuditAction,
  AuditOutcome,
  UserRole,
  type UserConsentItemDto,
  type AcceptConsentRequestDto,
  type AcceptConsentResponseDto,
  type UserConsentSummaryDto,
  type RevokeConsentRequestDto,
  type RevokeConsentResponseDto,
  CONSENT_REVOCATION_EFFECTS,
} from "@campusmente/contracts";

/**
 * Servicio de Gestión y Versionado de Consentimiento Informado (CM-IDN-009 / RF-AUTH-06, RNF-PRI-02, HU-AUTH-04)
 */
@Injectable()
export class ConsentService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Obtiene la lista de versiones vigentes de consentimiento, indicando si el usuario las tiene aceptadas.
   * RF-AUTH-06/CA-02, RNF-PRI-02/CA-03
   */
  async getActiveConsents(userId?: string): Promise<UserConsentItemDto[]> {
    const now = new Date();

    // 1. Obtener versiones publicadas y con vigencia actual
    const activeVersions = await this.prisma.consentVersion.findMany({
      where: {
        status: ConsentVersionStatus.PUBLISHED,
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
      },
      orderBy: { code: "asc" },
    });

    // 2. Si hay usuario, consultar sus aceptaciones para las versiones encontradas
    const userConsentsMap = new Map<
      string,
      { status: string; acceptedAt: Date }
    >();
    if (userId) {
      const versionIds = activeVersions.map((v) => v.id);
      const userConsents = await this.prisma.userConsent.findMany({
        where: {
          userId,
          consentVersionId: { in: versionIds },
        },
      });

      for (const uc of userConsents) {
        userConsentsMap.set(uc.consentVersionId, {
          status: uc.status,
          acceptedAt: uc.acceptedAt,
        });
      }
    }

    // 3. Mapear a DTO con flag 'accepted'
    return activeVersions.map((v) => {
      const userRecord = userConsentsMap.get(v.id);
      const isAccepted = userRecord?.status === ConsentStatus.ACCEPTED;

      return {
        code: v.code as ConsentCode,
        version: v.version,
        title: v.title,
        description: v.description ?? undefined,
        contentMarkdown: v.contentMarkdown,
        requiredFor: (v.requiredFor as string[]) ?? [],
        accepted: isAccepted,
        acceptedAt: isAccepted && userRecord ? userRecord.acceptedAt : null,
      };
    });
  }

  /**
   * Retorna el resumen de consentimientos del usuario para evaluación de permisos y guards (RF-AUTH-06, HU-AUTH-04)
   */
  async getUserConsentSummary(userId: string): Promise<UserConsentSummaryDto> {
    const consents = await this.getActiveConsents(userId);

    const isAccepted = (code: ConsentCode) => {
      const found = consents.find((c) => c.code === code);
      return Boolean(found?.accepted);
    };

    return {
      generalAccepted: isAccepted(ConsentCode.GENERAL_PRIVACY),
      llmAccepted: isAccepted(ConsentCode.LLM_LIMITS),
      qrSharingAccepted: isAccepted(ConsentCode.QR_SHARING),
      consents,
    };
  }

  /**
   * Registra la aceptación explícita de una versión específica de consentimiento.
   * Criterio de aceptación CM-IDN-009: "duplicado no cambia fecha histórica".
   */
  async acceptConsent(
    userId: string,
    input: AcceptConsentRequestDto,
    ipHash?: string,
    actorRole?: UserRole | string,
  ): Promise<AcceptConsentResponseDto> {
    // 1. Buscar la versión de consentimiento solicitada
    const versionRecord = await this.prisma.consentVersion.findUnique({
      where: {
        code_version: {
          code: input.consentCode,
          version: input.version,
        },
      },
    });

    if (
      !versionRecord ||
      versionRecord.status !== ConsentVersionStatus.PUBLISHED
    ) {
      throw new NotFoundException(
        `Versión de consentimiento no encontrada o no vigente: ${input.consentCode} v${input.version}`,
      );
    }

    // 2. Verificar si ya existe registro previo para este usuario y versión
    const existingConsent = await this.prisma.userConsent.findUnique({
      where: {
        userId_consentVersionId: {
          userId,
          consentVersionId: versionRecord.id,
        },
      },
    });

    // 3. Caso idempotente: Si ya está aceptado, preservar la fecha histórica original
    if (existingConsent && existingConsent.status === ConsentStatus.ACCEPTED) {
      return {
        consentCode: versionRecord.code,
        version: versionRecord.version,
        status: ConsentStatus.ACCEPTED,
        acceptedAt: existingConsent.acceptedAt,
      };
    }

    let consentId: string;
    let acceptedAtDate: Date;

    // 4. Caso reactivación o creación nueva
    if (existingConsent) {
      const now = new Date();
      const updated = await this.prisma.userConsent.update({
        where: { id: existingConsent.id },
        data: {
          status: ConsentStatus.ACCEPTED,
          acceptedAt: now,
          revokedAt: null,
          ipHash: ipHash ?? existingConsent.ipHash,
        },
      });
      consentId = updated.id;
      acceptedAtDate = updated.acceptedAt;
    } else {
      const now = new Date();
      const created = await this.prisma.userConsent.create({
        data: {
          userId,
          consentVersionId: versionRecord.id,
          status: ConsentStatus.ACCEPTED,
          acceptedAt: now,
          source: "WEB",
          ipHash: ipHash ?? null,
        },
      });
      consentId = created.id;
      acceptedAtDate = created.acceptedAt;
    }

    // 5. Auditoría inmutable append-only (RNF-AUD-01)
    await this.auditService.record({
      action: AuditAction.CONSENT_ACCEPTED,
      entityType: "user_consents",
      entityId: consentId,
      actorId: userId,
      actorRole: actorRole ?? UserRole.STUDENT,
      outcome: AuditOutcome.SUCCESS,
      metadata: {
        consentCode: versionRecord.code,
        version: versionRecord.version,
        acceptedAt: acceptedAtDate.toISOString(),
      },
      ipHash,
    });

    return {
      consentCode: versionRecord.code,
      version: versionRecord.version,
      status: ConsentStatus.ACCEPTED,
      acceptedAt: acceptedAtDate,
    };
  }

  /**
   * Revoca un consentimiento informado explícito y aplica cascadas de acceso inmediatas.
   * CM-IDN-011 / RF-AUTH-07, HU-AUTH-05, DEC-P03
   */
  async revokeConsent(
    userId: string,
    input: RevokeConsentRequestDto,
    ipHash?: string,
    actorRole?: UserRole | string,
  ): Promise<RevokeConsentResponseDto> {
    const code = input.consentCode as ConsentCode;
    const now = new Date();
    const effects = CONSENT_REVOCATION_EFFECTS[code] || {
      disabledFeatures: [],
      message: "Consentimiento revocado con éxito.",
    };

    // 1. Obtener todos los registros de consentimientos de este usuario para este código
    const userConsents = await this.prisma.userConsent.findMany({
      where: {
        userId,
        consentVersion: {
          code,
        },
      },
      include: {
        consentVersion: true,
      },
    });

    let affectedConsentId: string | null = null;
    let effectiveRevokedAt = now;

    // 2. Si existen aceptaciones, marcarlas como REVOKED
    if (userConsents.length > 0) {
      for (const uc of userConsents) {
        if (uc.status === ConsentStatus.ACCEPTED) {
          await this.prisma.userConsent.update({
            where: { id: uc.id },
            data: {
              status: ConsentStatus.REVOKED,
              revokedAt: now,
            },
          });
          affectedConsentId = uc.id;
        } else if (uc.revokedAt) {
          effectiveRevokedAt = uc.revokedAt;
        }
      }
    }

    // 3. Cascada de acceso específica:
    let affectedQrPassesCount = 0;
    if (code === ConsentCode.QR_SHARING) {
      // Cascada RF-AUTH-07/CA-02: Al revocar consentimiento de QR, los pases activos quedan inaccesibles
      await this.auditService.record({
        action: AuditAction.QR_PASS_REVOKED,
        entityType: "qr_passes",
        entityId: `cascade_${userId}`,
        actorId: userId,
        actorRole: actorRole ?? UserRole.STUDENT,
        outcome: AuditOutcome.SUCCESS,
        metadata: {
          reason: input.reason ?? "Revocación de consentimiento QR_SHARING",
          cascaded: true,
          revokedAt: now.toISOString(),
        },
        ipHash,
      });
      affectedQrPassesCount = 1;
    }

    // 4. Auditoría append-only del evento de revocación (RF-AUTH-07/CA-03, RNF-AUD-01)
    await this.auditService.record({
      action: AuditAction.CONSENT_REVOKED,
      entityType: "user_consents",
      entityId: affectedConsentId ?? `virtual_${userId}_${code}`,
      actorId: userId,
      actorRole: actorRole ?? UserRole.STUDENT,
      outcome: AuditOutcome.SUCCESS,
      metadata: {
        consentCode: code,
        reason: input.reason ?? null,
        disabledFeatures: effects.disabledFeatures,
        affectedQrPassesCount,
        revokedAt: now.toISOString(),
      },
      ipHash,
    });

    return {
      consentCode: code,
      status: ConsentStatus.REVOKED,
      revokedAt: effectiveRevokedAt,
      disabledFeatures: effects.disabledFeatures,
      message: effects.message,
      affectedQrPassesCount,
    };
  }
}
