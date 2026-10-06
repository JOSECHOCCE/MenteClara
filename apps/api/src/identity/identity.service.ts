import {
  Injectable,
  Inject,
  Optional,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import { PasswordHasherService } from "./password-hasher.service.js";
import { SessionService } from "./session.service.js";
import {
  normalizeEmail,
  isValidEmail,
  AccountStatus,
  UserRole,
  DEFAULT_REGISTRATION_ROLE,
  sanitizeUserDto,
  UserProfileDto,
  ApiErrorCode,
  AuditAction,
  AuditOutcome,
  hashIpAddress,
} from "@campusmente/contracts";

export interface RegisterStudentParams {
  email: string;
  password?: string;
  passwordHash?: string;
  fullName: string;
  attemptedRole?: string;
  clientIp?: string;
  requestId?: string;
}

export interface LoginParams {
  email: string;
  password: string;
  clientIp?: string;
  userAgent?: string;
  requestId?: string;
}

export interface LoginResult {
  sessionToken: string;
  user: UserProfileDto;
}

export interface LogoutParams {
  sessionToken?: string;
  userId?: string;
  clientIp?: string;
  requestId?: string;
}

/**
 * Servicio de dominio de Identidad, Cuentas y Sesiones (CM-IDN-001, CM-IDN-002, CM-IDN-003)
 */
@Injectable()
export class IdentityService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(PasswordHasherService)
    private readonly passwordHasher: PasswordHasherService,
    @Inject(SessionService)
    private readonly sessionService: SessionService,
    @Optional()
    @Inject(AuditService)
    private readonly auditService?: AuditService,
  ) {}

  /**
   * Registra una cuenta de estudiante garantizando normalización de correo,
   * derivación criptográfica de contraseña (scrypt/salt), asignación forzada de rol STUDENT,
   * auditoría append-only y retorno seguro sin secretos (RF-AUTH-01, RF-AUTH-02, RNF-SEC-02)
   */
  async registerStudent(params: RegisterStudentParams): Promise<UserProfileDto> {
    const normalized = normalizeEmail(params.email);

    if (!isValidEmail(normalized)) {
      throw new BadRequestException({
        code: ApiErrorCode.VALIDATION_ERROR,
        message:
          "Formato de correo electrónico inválido (RF-AUTH-01/CA-02, RF-AUTH-02/CA-02)",
      });
    }

    if (!params.fullName || params.fullName.trim().length < 2) {
      throw new BadRequestException({
        code: ApiErrorCode.VALIDATION_ERROR,
        message: "El nombre completo debe tener al menos 2 caracteres",
      });
    }

    // Determinación y derivación segura del hash de contraseña
    let finalPasswordHash: string;

    if (params.password) {
      finalPasswordHash = await this.passwordHasher.hash(params.password);
    } else if (params.passwordHash) {
      finalPasswordHash = params.passwordHash;
    } else {
      throw new BadRequestException({
        code: ApiErrorCode.VALIDATION_ERROR,
        message: "La contraseña es obligatoria (RF-AUTH-01/CA-02)",
      });
    }

    // El rol inicial es estrictamente STUDENT independientemente de attemptedRole (RF-AUTH-01/CA-03)
    const assignedRole = DEFAULT_REGISTRATION_ROLE;

    try {
      // Garantizar que el rol STUDENT exista en la tabla roles
      const role = await this.prisma.role.upsert({
        where: { code: assignedRole },
        update: {},
        create: {
          code: assignedRole,
          name: "Estudiante",
          description:
            "Estudiante universitario con acceso a evaluaciones, biblioteca y orientación",
        },
      });

      // Crear usuario y asociar el rol en la persistencia con hash seguro
      const user = await this.prisma.user.create({
        data: {
          email: normalized,
          passwordHash: finalPasswordHash,
          fullName: params.fullName.trim(),
          status: AccountStatus.ACTIVE,
          userRoles: {
            create: {
              roleId: role.id,
            },
          },
        },
        include: {
          userRoles: {
            include: {
              role: true,
            },
          },
        },
      });

      // Registro de evento de auditoría append-only inmutable
      if (this.auditService) {
        try {
          await this.auditService.record({
            action: AuditAction.USER_REGISTERED,
            entityType: "USER",
            entityId: user.id,
            actorId: user.id,
            actorRole: UserRole.STUDENT,
            outcome: AuditOutcome.SUCCESS,
            requestId: params.requestId,
            ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
            metadata: {
              email: normalized,
              assignedRole: assignedRole,
            },
          });
        } catch {
          // El fallo de auditoría secundaria no anula la creación de identidad
        }
      }

      return sanitizeUserDto(user);
    } catch (err: any) {
      // Código P2002 de Prisma: violación de restricción de clave única (unique constraint)
      if (
        err.code === "P2002" ||
        String(err.message).includes("Unique constraint failed")
      ) {
        throw new ConflictException({
          code: ApiErrorCode.USER_ALREADY_EXISTS,
          message:
            "Ya existe una cuenta registrada con este correo electrónico. Puedes iniciar sesión o solicitar la recuperación de tu contraseña (RF-AUTH-01/CA-01, HU-AUTH-01/CA-02).",
        });
      }
      throw err;
    }
  }

  /**
   * Autentica a un usuario verificando contraseña contra hash y emite una sesión persistente (RF-AUTH-03, RNF-SEC-05)
   * Devuelve mensaje genérico ante credenciales inválidas para evitar enumeración de cuentas (RF-AUTH-03/CA-02, HU-AUTH-02/CA-02).
   */
  async login(params: LoginParams): Promise<LoginResult> {
    const normalized = normalizeEmail(params.email);

    const genericInvalidError = new UnauthorizedException({
      code: ApiErrorCode.INVALID_CREDENTIALS,
      message:
        "Correo electrónico o contraseña incorrectos (RF-AUTH-03/CA-02, HU-AUTH-02/CA-02).",
    });

    if (!normalized || !params.password) {
      throw genericInvalidError;
    }

    const user = await this.findByEmail(normalized);

    if (!user) {
      await this.recordLoginFailure(params, genericInvalidError);
      throw genericInvalidError;
    }

    const isMatch = await this.passwordHasher.verify(
      params.password,
      user.passwordHash,
    );

    if (!isMatch) {
      await this.recordLoginFailure(params, genericInvalidError, user.id);
      throw genericInvalidError;
    }

    // Control de estados de cuenta bloqueados
    if (user.status === AccountStatus.SUSPENDED) {
      await this.recordLoginFailure(params, genericInvalidError, user.id);
      throw new ForbiddenException({
        code: ApiErrorCode.FORBIDDEN,
        message:
          "Cuenta suspendida: No tiene autorización para ingresar al sistema.",
      });
    }

    if (user.status === AccountStatus.DEACTIVATED) {
      throw new ForbiddenException({
        code: ApiErrorCode.FORBIDDEN,
        message: "Cuenta desactivada: Acceso restringido.",
      });
    }

    // Creación de sesión persistente con hash SHA-256
    const { sessionToken } = await this.sessionService.createSession({
      userId: user.id,
      userAgent: params.userAgent,
      ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
    });

    // Actualización de actividad en user
    try {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { updatedAt: new Date() },
      });
    } catch {
      // No bloqueante
    }

    // Auditoría de login exitoso
    if (this.auditService) {
      try {
        const primaryRole =
          user.userRoles?.[0]?.role?.code || UserRole.STUDENT;
        await this.auditService.record({
          action: AuditAction.AUTH_LOGIN,
          entityType: "USER",
          entityId: user.id,
          actorId: user.id,
          actorRole: primaryRole as UserRole,
          outcome: AuditOutcome.SUCCESS,
          requestId: params.requestId,
          ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
        });
      } catch {
        // Fallo de auditoría no bloquea login
      }
    }

    return {
      sessionToken,
      user: sanitizeUserDto(user),
    };
  }

  /**
   * Cierra la sesión activa invalidando el registro en base de datos (RNF-SEC-05/CA-01)
   */
  async logout(params: LogoutParams): Promise<void> {
    if (params.sessionToken) {
      await this.sessionService.invalidateSession(params.sessionToken);
    }

    if (this.auditService && params.userId) {
      try {
        await this.auditService.record({
          action: AuditAction.AUTH_LOGOUT,
          entityType: "USER",
          entityId: params.userId,
          actorId: params.userId,
          actorRole: UserRole.STUDENT,
          outcome: AuditOutcome.SUCCESS,
          requestId: params.requestId,
          ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
        });
      } catch {
        // No bloqueante
      }
    }
  }

  private async recordLoginFailure(
    params: LoginParams,
    _error: Error,
    userId?: string,
  ): Promise<void> {
    if (this.auditService) {
      try {
        await this.auditService.record({
          action: AuditAction.AUTH_LOGIN_FAILED,
          entityType: "USER",
          entityId: userId || "unauthenticated-attempt",
          actorId: userId || "anonymous",
          actorRole: UserRole.STUDENT,
          outcome: AuditOutcome.FAILED,
          requestId: params.requestId,
          ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
          metadata: {
            attemptedEmail: normalizeEmail(params.email),
          },
        });
      } catch {
        // No bloqueante
      }
    }
  }

  /**
   * Busca un usuario por correo electrónico normalizado
   */
  async findByEmail(email: string) {
    const normalized = normalizeEmail(email);
    if (!normalized) return null;

    return this.prisma.user.findUnique({
      where: { email: normalized },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });
  }

  /**
   * Busca un usuario por su UUID
   */
  async findById(id: string) {
    if (!id) return null;
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });
  }
}
