import {
  Injectable,
  Inject,
  ForbiddenException,
  NotFoundException,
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
} from "@campusmente/contracts";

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
        error?.message || "Acceso denegado: Se requiere rol de Psicólogo autorizado.",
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
        error?.message || "Acceso denegado: Se requiere rol de Psicólogo autorizado.",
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
  async checkAccess(user: AuthenticatedUser): Promise<ProfessionalAccessCheckDto> {
    try {
      assertProfessionalAuthorized(user);
    } catch (error: any) {
      throw new ForbiddenException(
        error?.message || "Acceso denegado: Se requiere rol de Psicólogo autorizado.",
      );
    }

    return {
      authorized: true,
      role: UserRole.PSYCHOLOGIST,
      status: user.status as AccountStatus,
    };
  }
}
