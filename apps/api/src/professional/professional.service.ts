import {
  Injectable,
  Inject,
  ForbiddenException,
  NotFoundException,
  GoneException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
  type ProfessionalProfileDto,
  type ProfessionalAccessCheckDto,
  assertProfessionalAuthorized,
  AuditAction,
  AuditOutcome,
  QrPassStatus,
  hashQrToken,
  assertCanConsultQrPass,
  assertConsultResponseHasNoSecrets,
  assertAdminAuthorizedForAudit,
  assertAuditLogHasNoSensitiveData,
  assertCanMarkPassAttended,
  assertNoClinicalNotesOrDiagnosis,
  PROFESSIONAL_QR_CONSULT_WARNING_NOTICE,
  type ProfessionalQrPassConsultResponseDto,
  type MinimizedQrPassAuditDto,
  type QrPassConsultAuditCategory,
  type MarkPassAttendedResponseDto,
} from "@campusmente/contracts";
import type {
  ConsultQrPassDto,
  MarkPassAttendedDto,
} from "./dto/professional.dto.js";

/**
 * Servicio de Dominio Profesional (Bloque F6 / CM-PSY-001)
 * Implementa la lógica de autorización, verificación de rol en vivo y auditoría.
 */
@Injectable()
export class ProfessionalService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Obtiene el perfil del profesional autenticado verificando autorización en el servidor (RF-PSY-01, RF-PSY-07 / S1).
   * Valida roles y estado en vivo desde la base de datos (rol quitado o cuenta suspendida corta la sesión).
   */
  async getProfile(user: AuthenticatedUser): Promise<ProfessionalProfileDto> {
    try {
      assertProfessionalAuthorized(user);
    } catch (error: any) {
      throw new ForbiddenException(
        error?.message ||
          "Acceso denegado: Se requiere rol de Psicólogo autorizado.",
      );
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!dbUser) {
      throw new NotFoundException("Usuario no encontrado.");
    }

    // Verificar estado y rol actualizados en vivo desde base de datos
    const liveRoles = Array.isArray(dbUser.userRoles)
      ? dbUser.userRoles.map((ur: any) => ur.role?.code as UserRole)
      : [];

    const liveUser: AuthenticatedUser = {
      id: dbUser.id,
      email: dbUser.email,
      role: liveRoles[0] ?? UserRole.STUDENT,
      roles: liveRoles,
      status: dbUser.status as AccountStatus,
      fullName: dbUser.fullName,
    };

    try {
      assertProfessionalAuthorized(liveUser);
    } catch (error: any) {
      throw new ForbiddenException(
        error?.message ||
          "Acceso denegado: Se requiere rol de Psicólogo autorizado.",
      );
    }

    // Registrar evento de auditoría de acceso profesional exitoso (RF-PSY-01/CA-03)
    await this.auditService.record({
      action: AuditAction.PROFESSIONAL_ACCESS_VERIFIED,
      entityType: "ProfessionalProfile",
      entityId: user.id,
      actorId: user.id,
      actorRole: UserRole.PSYCHOLOGIST,
      outcome: AuditOutcome.SUCCESS,
      metadata: {
        email: user.email,
      },
    });

    return {
      id: dbUser.id,
      email: dbUser.email,
      fullName: dbUser.fullName,
      roles: liveRoles,
      status: dbUser.status as AccountStatus,
      authorizedAt: new Date(),
    };
  }

  /**
   * Verifica si el usuario cuenta con acceso profesional habilitado.
   */
  async checkAccess(
    user: AuthenticatedUser,
  ): Promise<ProfessionalAccessCheckDto> {
    try {
      assertProfessionalAuthorized(user);
    } catch (error: any) {
      throw new ForbiddenException(
        error?.message ||
          "Acceso denegado: Se requiere rol de Psicólogo autorizado.",
      );
    }

    return {
      authorized: true,
      role: UserRole.PSYCHOLOGIST,
      status: user.status as AccountStatus,
    };
  }

  /**
   * Consulta y vincula atómicamente un pase QR al primer profesional de la salud que lo escanea (CM-PSY-003 / S2 / RNF-REL-07).
   * - Búsqueda por tokenHash timing-safe (SHA-256).
   * - Si ya está vinculado al mismo psicólogo: reapertura legítima e idempotente sin mutar DB.
   * - Si ya está vinculado a otro psicólogo: 403 Forbidden (RNF-REL-07).
   * - Si está expirado o revocado: 410 Gone.
   * - Primer acceso: transacción atómica Prisma updateMany con verificación de concurrencia.
   * - Proyección segura sin secretos ni datos clínicos crudos.
   * - Auditoría append-only QR_PASS_CONSULTED.
   */
  async consultPass(
    psychologistId: string,
    dto: ConsultQrPassDto,
    now: Date = new Date(),
  ): Promise<ProfessionalQrPassConsultResponseDto> {
    const tokenHash = hashQrToken(dto.token);

    const pass = await this.prisma.qrPass.findUnique({
      where: { tokenHash },
      include: { preview: true },
    });

    if (!pass) {
      // CM-PSY-004 / S3 / HU-PSY-03/CA-02: Intento con token desconocido registra auditoría técnica
      // sin FK inventada (entityId: undefined/null), sin guardar el token crudo ni revelar si existió.
      await this.auditService.record({
        action: AuditAction.QR_PASS_CONSULT_FAILED,
        entityType: "QrPass",
        actorId: psychologistId,
        actorRole: UserRole.PSYCHOLOGIST,
        outcome: AuditOutcome.FAILED,
        metadata: {
          category: "NOT_FOUND",
          reason: "INVALID_OR_NOT_FOUND",
        },
      });

      throw new NotFoundException("Pase QR no encontrado o inválido.");
    }

    try {
      assertCanConsultQrPass(pass, psychologistId, now);
    } catch (error: any) {
      const msg = error?.message || "";
      let category: QrPassConsultAuditCategory = "CONFLICT";
      let reason = msg;

      if (msg.includes("QR_PASS_REVOKED")) {
        category = "REVOKED";
        reason = "QR_PASS_REVOKED";
      } else if (msg.includes("QR_PASS_EXPIRED")) {
        category = "EXPIRED";
        reason = "QR_PASS_EXPIRED";
      } else if (msg.includes("BOUND_TO_ANOTHER_PROFESSIONAL")) {
        category = "ALREADY_BOUND";
        reason = "BOUND_TO_ANOTHER_PROFESSIONAL";
      }

      await this.auditService.record({
        action: AuditAction.QR_PASS_CONSULT_FAILED,
        entityType: "QrPass",
        entityId: pass.id,
        actorId: psychologistId,
        actorRole: UserRole.PSYCHOLOGIST,
        outcome: AuditOutcome.DENIED,
        metadata: {
          category,
          reason,
        },
      });

      if (msg.includes("QR_PASS_REVOKED") || msg.includes("QR_PASS_EXPIRED")) {
        throw new GoneException(msg);
      }
      if (msg.includes("BOUND_TO_ANOTHER_PROFESSIONAL")) {
        throw new ForbiddenException(msg);
      }
      throw new ForbiddenException(
        msg || "No está autorizado para consultar este pase QR.",
      );
    }

    let effectivePass = pass;

    // Si ya está vinculado a este mismo psicólogo, permitimos reapertura sin mutar DB
    if (pass.boundProfessionalId === psychologistId) {
      effectivePass = pass;
    } else {
      // Primer acceso: vincular atómicamente al psicólogo
      effectivePass = await this.prisma.$transaction(async (tx: any) => {
        const updateResult = await tx.qrPass.updateMany({
          where: {
            id: pass.id,
            boundProfessionalId: null,
            status: QrPassStatus.ACTIVE,
          },
          data: {
            boundProfessionalId: psychologistId,
            status: QrPassStatus.CONSULTED,
            consultedAt: now,
          },
        });

        if (updateResult.count === 0) {
          await this.auditService.record({
            action: AuditAction.QR_PASS_CONSULT_FAILED,
            entityType: "QrPass",
            entityId: pass.id,
            actorId: psychologistId,
            actorRole: UserRole.PSYCHOLOGIST,
            outcome: AuditOutcome.DENIED,
            metadata: {
              category: "CONFLICT",
              reason: "CONCURRENT_BINDING_CONFLICT",
            },
          });

          // Concurrencia: otro psicólogo ganó la carrera
          const reloaded = await tx.qrPass.findUnique({
            where: { id: pass.id },
          });

          if (
            reloaded?.boundProfessionalId &&
            reloaded.boundProfessionalId !== psychologistId
          ) {
            throw new ForbiddenException(
              "BOUND_TO_ANOTHER_PROFESSIONAL: Este pase ya ha sido vinculado a otro profesional de la salud (RNF-REL-07).",
            );
          }

          throw new ForbiddenException(
            "El pase QR ya no se encuentra disponible para vinculación.",
          );
        }

        const freshPass = await tx.qrPass.findUnique({
          where: { id: pass.id },
          include: { preview: true },
        });

        return freshPass ?? pass;
      });
    }

    // Registrar evento de auditoría exitoso (RF-PSY-05/CA-01, HU-PSY-03/CA-01)
    await this.auditService.record({
      action: AuditAction.QR_PASS_CONSULTED,
      entityType: "QrPass",
      entityId: pass.id,
      actorId: psychologistId,
      actorRole: UserRole.PSYCHOLOGIST,
      outcome: AuditOutcome.SUCCESS,
      metadata: {
        category: "SUCCESS",
        passId: pass.id,
        boundProfessionalId: psychologistId,
        reopened: pass.boundProfessionalId === psychologistId,
      },
    });

    const response: ProfessionalQrPassConsultResponseDto = {
      passId: effectivePass.id,
      status: effectivePass.status as QrPassStatus,
      consultedAt: effectivePass.consultedAt ?? now,
      attendedAt: effectivePass.attendedAt ?? null,
      projection: (effectivePass.preview?.projection as any) ?? {},
      sharedFields: (effectivePass.preview?.selectedFields as any) ?? [],
      warningNotice: PROFESSIONAL_QR_CONSULT_WARNING_NOTICE,
    };

    assertConsultResponseHasNoSecrets(
      response as unknown as Record<string, unknown>,
    );

    return response;
  }

  /**
   * Obtiene los registros de auditoría minimizados de consultas de pases QR para administración (CM-PSY-004 / S3 / RF-PSY-05/CA-02, RNF-AUD-03).
   * - Solo administradores autorizados activos pueden acceder.
   * - Registros minimizados (actor, outcome, category, timestamps, sin contenido personal).
   * - Validado con assertAuditLogHasNoSensitiveData.
   */
  async getQrPassAuditLogs(
    adminUser: AuthenticatedUser,
    options?: { limit?: number },
  ): Promise<MinimizedQrPassAuditDto[]> {
    try {
      assertAdminAuthorizedForAudit(adminUser);
    } catch (error: any) {
      throw new ForbiddenException(
        error?.message || "Acceso denegado: Se requiere rol de Administrador.",
      );
    }

    const rawEvents = await this.auditService.findRecentEvents({
      entityType: "QrPass",
      limit: options?.limit ?? 50,
    });

    const minimizedLogs: MinimizedQrPassAuditDto[] = rawEvents.map(
      (evt: any) => {
        const meta = (evt.metadata as Record<string, unknown>) ?? {};
        const category =
          (meta.category as string) ??
          (evt.outcome === "SUCCESS" ? "SUCCESS" : "FAILED");

        const record: MinimizedQrPassAuditDto = {
          id: evt.id,
          action: evt.action,
          entityType: evt.entityType,
          entityId: evt.entityId ?? null,
          actorId: evt.actorId ?? null,
          actorRole: evt.actorRole ?? null,
          outcome: evt.outcome,
          category,
          createdAt: evt.createdAt,
        };

        assertAuditLogHasNoSensitiveData(
          record as unknown as Record<string, unknown>,
        );

        return record;
      },
    );

    return minimizedLogs;
  }

  /**
   * Marca la atención operativa de un pase QR vinculado (CM-PSY-005 / S4 / RF-PSY-04, RF-PSY-06, HU-PSY-04 / DOC-22 §117).
   * - Solo el profesional vinculado puede marcar la atención (403).
   * - Precondición: El pase debe haber sido consultado previamente (status === CONSULTED) (400).
   * - Idempotencia / prevenir duplicado de marca: Si ya tiene attendedAt, devuelve la fecha existente sin sobreescribirla.
   * - Invariante S4: Conserva status CONSULTED y no lo invalida; permite reaperturas continuadas.
   * - Estricta prohibición: No solicita ni almacena notas clínicas ni diagnósticos (RF-PSY-06/CA-02).
   * - Auditoría append-only QR_PASS_ATTENDED.
   */
  async markAttended(
    psychologistId: string,
    passId: string,
    dto: MarkPassAttendedDto = {},
    now: Date = new Date(),
  ): Promise<MarkPassAttendedResponseDto> {
    // 1. Validar ausencia de notas clínicas o diagnósticos (RF-PSY-06/CA-02, S4)
    try {
      assertNoClinicalNotesOrDiagnosis(
        dto as unknown as Record<string, unknown>,
      );
    } catch (error: any) {
      throw new BadRequestException(
        error?.message ||
          "No se permite enviar notas clínicas ni diagnósticos.",
      );
    }

    // 2. Buscar pase QR en base de datos
    const pass = await this.prisma.qrPass.findUnique({
      where: { id: passId },
    });

    if (!pass) {
      throw new NotFoundException("Pase QR no encontrado.");
    }

    // 3. Validar con reglas puras de dominio
    try {
      assertCanMarkPassAttended(pass, psychologistId, now);
    } catch (error: any) {
      const msg = error?.message || "";
      if (msg.includes("QR_PASS_REVOKED") || msg.includes("QR_PASS_EXPIRED")) {
        throw new GoneException(msg);
      }
      if (msg.includes("NOT_BOUND_PROFESSIONAL")) {
        throw new ForbiddenException(msg);
      }
      if (msg.includes("PASS_NOT_CONSULTED")) {
        throw new BadRequestException(msg);
      }
      throw new BadRequestException(msg);
    }

    let effectiveAttendedAt = pass.attendedAt;

    // 4. Idempotencia y prevención de duplicado de marca (DOC-22 §41)
    if (!effectiveAttendedAt) {
      const updated = await this.prisma.qrPass.update({
        where: { id: passId },
        data: {
          attendedAt: now,
        },
      });
      effectiveAttendedAt = updated.attendedAt;

      // Registrar evento inmutable de auditoría (RF-PSY-06, S4)
      await this.auditService.record({
        action: AuditAction.QR_PASS_ATTENDED,
        entityType: "QrPass",
        entityId: passId,
        actorId: psychologistId,
        actorRole: UserRole.PSYCHOLOGIST,
        outcome: AuditOutcome.SUCCESS,
        metadata: {
          category: "ATTENDED",
          passId,
          attendedAt: effectiveAttendedAt,
        },
      });
    }

    return {
      passId: pass.id,
      status: pass.status as QrPassStatus, // S4: conserva CONSULTED
      consultedAt: pass.consultedAt ?? now,
      attendedAt: effectiveAttendedAt!,
      warningNotice: PROFESSIONAL_QR_CONSULT_WARNING_NOTICE,
    };
  }
}
