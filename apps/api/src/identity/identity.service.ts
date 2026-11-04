import {
  Injectable,
  Logger,
  Inject,
  Optional,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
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
  AdminUserListItemDto,
  assertAdminUserExcludesSecretsAndClinicalData,
  AuthenticatedUser,
  ApiErrorCode,
  AuditAction,
  AuditOutcome,
  hashIpAddress,
  hashSessionToken,
  SESSION_CONSTRAINTS,
  type VerifiedGoogleIdentity,
  generatePasswordResetToken,
  hashPasswordResetToken,
  isPasswordResetTokenExpired,
  validatePasswordPolicy,
  PASSWORD_RESET_CONSTRAINTS,
  type EmailPort,
  type PasswordResetResponseDto,
  CANONICAL_DATA_TREATMENT_NOTICE,
  type DeactivateAccountRequestDto,
  type DeactivateAccountResponseDto,
  type DeletionRequestDto,
  type DeletionRequestResponseDto,
} from "@campusmente/contracts";
import { EMAIL_PORT } from "./email/email.tokens.js";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { GoogleOidcService } from "./google-oidc.service.js";

type GoogleDiagnostic =
  | "GOOGLE_IDENTITY_INPUT"
  | "GOOGLE_IDENTITY_TRANSACTION"
  | "GOOGLE_IDENTITY_LOOKUP"
  | "GOOGLE_IDENTITY_EMAIL_LOOKUP"
  | "GOOGLE_IDENTITY_LOCK"
  | "GOOGLE_IDENTITY_LINK_POLICY"
  | "GOOGLE_IDENTITY_PENDING_LINK"
  | "GOOGLE_IDENTITY_ROLE"
  | "GOOGLE_IDENTITY_CREATE"
  | "GOOGLE_IDENTITY_BIND"
  | "GOOGLE_IDENTITY_AUDIT"
  | "GOOGLE_IDENTITY_RACE_TRANSACTION"
  | "GOOGLE_IDENTITY_RACE_LOOKUP"
  | "GOOGLE_IDENTITY_RACE_MISSING"
  | "GOOGLE_IDENTITY_COMMIT"
  | "GOOGLE_SESSION_LOCK"
  | "GOOGLE_SESSION_CREATE"
  | "GOOGLE_SESSION_AUDIT"
  | "GOOGLE_SESSION_RESULT";
const GOOGLE_FAILURE = "No se pudo autenticar con Google.";
const googleUserInclude = { userRoles: { include: { role: true } } } as const;
type GoogleUser = Prisma.UserGetPayload<{ include: typeof googleUserInclude }>;
type GoogleLoginContext = { clientIp?: string; userAgent?: string };
export type GoogleLoginResult =
  | ({ kind: "session" } & LoginResult)
  | { kind: "link-required"; token: string; expiresAt: Date };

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

export interface UpdateUserRoleParams {
  adminUser: AuthenticatedUser;
  targetUserId: string;
  newRole: UserRole;
  clinicalAuthorizationEvidence?: string;
  licenseNumber?: string;
  clientIp?: string;
  requestId?: string;
}

export interface UpdateUserStatusParams {
  adminUser: AuthenticatedUser;
  targetUserId: string;
  newStatus: AccountStatus;
  reason?: string;
  clientIp?: string;
  requestId?: string;
}

export interface RequestPasswordResetParams {
  email: string;
  clientIp?: string;
  requestId?: string;
  frontendUrl?: string;
}

export interface ResetPasswordParams {
  token: string;
  newPassword: string;
  clientIp?: string;
  requestId?: string;
}

/**
 * Servicio de dominio de Identidad, Cuentas y Sesiones (CM-IDN-001, CM-IDN-002, CM-IDN-003)
 */
@Injectable()
export class IdentityService {
  private readonly logger = new Logger(IdentityService.name);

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
    @Optional()
    @Inject(EMAIL_PORT)
    private readonly emailPort?: EmailPort,
    @Optional()
    @Inject(GoogleOidcService)
    private readonly googleOidc?: GoogleOidcService,
  ) {}

  /** Only verified OIDC claims enter here; email is never an authentication key. */
  async resolveGoogleIdentity(
    identity: VerifiedGoogleIdentity,
    context: GoogleLoginContext = {},
  ): Promise<GoogleLoginResult> {
    let stage: GoogleDiagnostic = "GOOGLE_IDENTITY_INPUT";
    const setStage = (value: GoogleDiagnostic) => {
      stage = value;
    };
    let where: {
      provider_issuer_subject: Pick<
        VerifiedGoogleIdentity,
        "provider" | "issuer" | "subject"
      >;
    };
    try {
      this.assertGoogleIdentity(identity);
      const { provider, issuer, subject } = identity;
      where = { provider_issuer_subject: { provider, issuer, subject } };
      setStage("GOOGLE_IDENTITY_TRANSACTION");
      const result = await this.prisma.$transaction(async (tx) => {
        setStage("GOOGLE_IDENTITY_LOOKUP");
        const linked = await tx.externalIdentity.findUnique({
          where,
          include: { user: { include: googleUserInclude } },
        });
        if (linked)
          return this.createGoogleSession(tx, linked.user, context, setStage);
        setStage("GOOGLE_IDENTITY_EMAIL_LOOKUP");
        const collision = await tx.user.findUnique({
          where: { email: normalizeEmail(identity.email) },
          include: googleUserInclude,
        });
        if (collision) {
          setStage("GOOGLE_IDENTITY_LOCK");
          await this.lockActiveGoogleUser(tx, collision);
          setStage("GOOGLE_IDENTITY_LINK_POLICY");
          if (!this.googleOidc || collision.passwordAuthEnabled === false) {
            throw new UnauthorizedException(GOOGLE_FAILURE);
          }
          setStage("GOOGLE_IDENTITY_PENDING_LINK");
          const pending = await this.googleOidc.createPendingLink(
            collision.id,
            identity,
            tx,
          );
          setStage("GOOGLE_IDENTITY_COMMIT");
          return { kind: "link-required" as const, ...pending };
        }
        setStage("GOOGLE_IDENTITY_ROLE");
        const role = await tx.role.upsert({
          where: { code: UserRole.STUDENT },
          update: {},
          create: { code: UserRole.STUDENT, name: "Estudiante" },
        });
        setStage("GOOGLE_IDENTITY_CREATE");
        const user = await tx.user.create({
          data: {
            email: normalizeEmail(identity.email),
            fullName: "Estudiante UNSCH",
            status: AccountStatus.ACTIVE,
            passwordAuthEnabled: false,
            passwordHash: await this.passwordHasher.hash(
              randomBytes(48).toString("base64url"),
            ),
            userRoles: { create: { roleId: role.id } },
          },
          include: googleUserInclude,
        });
        setStage("GOOGLE_IDENTITY_BIND");
        await tx.externalIdentity.create({
          data: { provider, issuer, subject, userId: user.id },
        });
        setStage("GOOGLE_IDENTITY_AUDIT");
        await this.recordGoogleAudit(
          tx,
          user,
          AuditAction.USER_REGISTERED,
          context.clientIp,
        );
        return this.createGoogleSession(tx, user, context, setStage);
      });
      return result;
    } catch (error: unknown) {
      // A failed signup transaction rolls back the user. Only provider identity can resolve a race.
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2002"
      ) {
        try {
          setStage("GOOGLE_IDENTITY_RACE_TRANSACTION");
          return await this.prisma.$transaction(async (tx) => {
            setStage("GOOGLE_IDENTITY_RACE_LOOKUP");
            const linked = await tx.externalIdentity.findUnique({
              where,
              include: { user: { include: googleUserInclude } },
            });
            setStage("GOOGLE_IDENTITY_RACE_MISSING");
            if (!linked) throw new UnauthorizedException(GOOGLE_FAILURE);
            return this.createGoogleSession(tx, linked.user, context, setStage);
          });
        } catch (raceError) {
          this.logger.warn(stage);
          throw raceError;
        }
      }
      this.logger.warn(stage);
      throw new UnauthorizedException(GOOGLE_FAILURE);
    }
  }

  async confirmGoogleLink(
    ownerUserId: string,
    token: string,
    password: string,
  ): Promise<{ success: true }> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: ownerUserId },
          include: googleUserInclude,
        });
        if (
          !user ||
          user.status !== AccountStatus.ACTIVE ||
          user.passwordAuthEnabled === false ||
          !password ||
          !this.googleOidc
        ) {
          throw new Error();
        }
        if (!(await this.passwordHasher.verify(password, user.passwordHash)))
          throw new Error();
        // Lock the exact account snapshot; email changes must fail before pending consumption.
        const locked = await tx.user.updateMany({
          where: {
            id: user.id,
            status: AccountStatus.ACTIVE,
            passwordAuthEnabled: true,
            passwordHash: user.passwordHash,
            email: user.email,
          },
          data: { updatedAt: new Date() },
        });
        if (locked.count !== 1) throw new Error();
        const identity = await this.googleOidc.consumePendingLink(
          token,
          user.id,
          tx,
        );
        this.assertGoogleIdentity(identity);
        if (normalizeEmail(user.email) !== normalizeEmail(identity.email))
          throw new Error();
        const { provider, issuer, subject } = identity;
        // Unique provider-subject and user-provider constraints prevent reassignment, even concurrently.
        await tx.externalIdentity.create({
          data: { provider, issuer, subject, userId: user.id },
        });
        await this.recordGoogleAudit(tx, user, "GOOGLE_IDENTITY_LINKED");
        return { success: true as const };
      });
    } catch {
      // Consumption and identity creation roll back together; password failure never consumes.
      throw new UnauthorizedException(
        "No se pudo vincular la cuenta de Google.",
      );
    }
  }

  private assertGoogleIdentity(identity: VerifiedGoogleIdentity): void {
    if (
      identity.provider !== "GOOGLE" ||
      identity.issuer !== "https://accounts.google.com" ||
      !/^[\x21-\x7E]{1,255}$/.test(identity.subject) ||
      !isValidEmail(identity.email, { allowedDomains: ["unsch.edu.pe"] })
    ) {
      throw new UnauthorizedException(GOOGLE_FAILURE);
    }
  }

  private async lockActiveGoogleUser(
    tx: Prisma.TransactionClient,
    user: GoogleUser,
  ): Promise<void> {
    if (user.status !== AccountStatus.ACTIVE)
      throw new UnauthorizedException(GOOGLE_FAILURE);
    // Serialize with suspension/deactivation updates before issuing a session or pending link.
    const locked = await tx.user.updateMany({
      where: { id: user.id, status: AccountStatus.ACTIVE },
      data: { updatedAt: new Date() },
    });
    if (locked.count !== 1) throw new UnauthorizedException(GOOGLE_FAILURE);
  }

  private async createGoogleSession(
    tx: Prisma.TransactionClient,
    user: GoogleUser,
    context: GoogleLoginContext,
    setStage: (value: GoogleDiagnostic) => void,
  ): Promise<GoogleLoginResult> {
    setStage("GOOGLE_SESSION_LOCK");
    await this.lockActiveGoogleUser(tx, user);
    // Same opaque token/hash/lifetime as SessionService, persisted in the identity transaction.
    setStage("GOOGLE_SESSION_CREATE");
    const sessionToken = randomBytes(SESSION_CONSTRAINTS.TOKEN_BYTES).toString(
      "hex",
    );
    await tx.session.create({
      data: {
        userId: user.id,
        tokenHash: hashSessionToken(sessionToken),
        isValid: true,
        expiresAt: new Date(
          Date.now() + SESSION_CONSTRAINTS.DEFAULT_DURATION_MS,
        ),
        userAgent: context.userAgent?.slice(0, 255),
        ipHash: context.clientIp ? hashIpAddress(context.clientIp) : undefined,
      },
    });
    setStage("GOOGLE_SESSION_AUDIT");
    await this.recordGoogleAudit(
      tx,
      user,
      AuditAction.AUTH_LOGIN,
      context.clientIp,
    );
    setStage("GOOGLE_SESSION_RESULT");
    const result = {
      kind: "session" as const,
      sessionToken,
      user: sanitizeUserDto(user),
    };
    setStage("GOOGLE_IDENTITY_COMMIT");
    return result;
  }

  private async recordGoogleAudit(
    tx: Prisma.TransactionClient,
    user: GoogleUser,
    action: string,
    clientIp?: string,
  ): Promise<void> {
    await tx.auditEvent.create({
      data: {
        action,
        entityType: "USER",
        entityId: user.id,
        actorId: user.id,
        actorRole: user.userRoles[0]?.role.code || UserRole.STUDENT,
        outcome: AuditOutcome.SUCCESS,
        ipHash: clientIp ? hashIpAddress(clientIp) : undefined,
        metadata: { provider: "GOOGLE" },
      },
    });
  }

  /**
   * Registra una cuenta de estudiante garantizando normalización de correo,
   * derivación criptográfica de contraseña (scrypt/salt), asignación forzada de rol STUDENT,
   * auditoría append-only y retorno seguro sin secretos (RF-AUTH-01, RF-AUTH-02, RNF-SEC-02)
   */
  async registerStudent(
    params: RegisterStudentParams,
  ): Promise<UserProfileDto> {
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
            ipHash: params.clientIp
              ? hashIpAddress(params.clientIp)
              : undefined,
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

    if (!user || user.passwordAuthEnabled === false) {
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

    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException({
        code: ApiErrorCode.FORBIDDEN,
        message: "Cuenta no disponible: Acceso restringido.",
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
        const primaryRole = user.userRoles?.[0]?.role?.code || UserRole.STUDENT;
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

  /**
   * Lista usuarios para administración institucional garantizando aislamiento de datos clínicos (RF-ADMIN-01/CA-01, RNF-SEC-01)
   */
  async listUsersForAdmin(): Promise<AdminUserListItemDto[]> {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    return users.map((user) => {
      const roles = Array.isArray(user.userRoles)
        ? user.userRoles.map((ur) => ur.role.code as UserRole)
        : [UserRole.STUDENT];

      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roles,
        status: user.status as AccountStatus,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      };
    });
  }

  /**
   * Consulta detalle de usuario para administración garantizando exclusión de secretos y datos clínicos (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02, S9)
   */
  async getUserForAdmin(targetUserId: string): Promise<AdminUserListItemDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException("Usuario no encontrado.");
    }

    const roles = Array.isArray(user.userRoles)
      ? user.userRoles.map((ur) => ur.role.code as UserRole)
      : [UserRole.STUDENT];

    const dto: AdminUserListItemDto = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roles,
      status: user.status as AccountStatus,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    assertAdminUserExcludesSecretsAndClinicalData(dto);
    return dto;
  }

  /**
   * Actualiza el rol institucional de un usuario con auditoría inmutable (RF-AUTH-05, RF-ADMIN-01)
   * Previene la auto-degradación del último administrador activo.
   */
  async updateUserRole(params: UpdateUserRoleParams): Promise<UserProfileDto> {
    const { adminUser, targetUserId, newRole, clientIp, requestId } = params;

    const targetUser = await this.findById(targetUserId);
    if (!targetUser) {
      throw new NotFoundException("Usuario no encontrado.");
    }

    // Salvaguarda: si el admin intenta degradar su propia cuenta, verificar que no sea el único admin activo
    if (adminUser.id === targetUserId && newRole !== UserRole.ADMIN) {
      const activeAdminCount = await this.prisma.userRoleAssignment.count({
        where: {
          role: { code: UserRole.ADMIN },
          user: {
            status: AccountStatus.ACTIVE,
            id: { not: adminUser.id },
          },
        },
      });

      if (activeAdminCount === 0) {
        throw new ForbiddenException(
          "No puedes degradar tu propia cuenta ya que eres el único administrador activo del sistema.",
        );
      }
    }

    // Regla S9 / HU-ADMIN-01/CA-01: Evidencia de colegiatura o credencial clínica al asignar roles clínicos
    const clinicalEvidence =
      params.clinicalAuthorizationEvidence || params.licenseNumber;
    if (
      (newRole === UserRole.PSYCHOLOGIST ||
        newRole === UserRole.CLINICAL_REVIEWER) &&
      (!clinicalEvidence || clinicalEvidence.trim().length < 5)
    ) {
      throw new BadRequestException(
        `La asignación del rol ${newRole} requiere evidencia de colegiatura o autorización clínica formal (mínimo 5 caracteres) (HU-ADMIN-01/CA-01, S9).`,
      );
    }

    const role = await this.prisma.role.findUnique({
      where: { code: newRole },
    });

    if (!role) {
      throw new NotFoundException(
        `El rol ${newRole} no se encuentra registrado en el sistema.`,
      );
    }

    const previousRoles = Array.isArray(targetUser.userRoles)
      ? targetUser.userRoles.map((ur) => ur.role.code as UserRole)
      : [UserRole.STUDENT];

    await this.prisma.$transaction(async (tx) => {
      // Eliminar roles previos
      await tx.userRoleAssignment.deleteMany({
        where: { userId: targetUserId },
      });

      // Asignar nuevo rol
      await tx.userRoleAssignment.create({
        data: {
          userId: targetUserId,
          roleId: role.id,
          assignedBy: adminUser.id,
        },
      });

      await tx.user.update({
        where: { id: targetUserId },
        data: { updatedAt: new Date() },
      });
    });

    // Invalida inmediatamente todas las sesiones activas del usuario (Spec S9: "corta acceso actual")
    await this.sessionService.invalidateAllUserSessions(targetUserId);

    // Auditoría inmutable de cambio de rol (RF-AUTH-05/CA-03, RF-ADMIN-01/CA-02)
    if (this.auditService) {
      try {
        await this.auditService.record({
          action: AuditAction.ROLE_ASSIGNED,
          entityType: "User",
          entityId: targetUserId,
          actorId: adminUser.id,
          actorRole: UserRole.ADMIN,
          outcome: AuditOutcome.SUCCESS,
          requestId,
          ipHash: clientIp ? hashIpAddress(clientIp) : undefined,
          metadata: {
            previousRoles,
            newRole,
            clinicalAuthorizationEvidence: clinicalEvidence || undefined,
          },
        });
      } catch {
        // No bloqueante
      }
    }

    const updated = await this.findById(targetUserId);
    if (!updated) {
      throw new NotFoundException("Error al recargar el usuario modificado.");
    }

    return sanitizeUserDto(updated);
  }

  /**
   * Modifica el estado de cuenta de un usuario (ACTIVE, SUSPENDED, DEACTIVATED).
   * Al suspender o desactivar, invalida de inmediato todas sus sesiones activas (RNF-SEC-03, RF-ADMIN-01/CA-02).
   */
  async updateUserStatus(
    params: UpdateUserStatusParams,
  ): Promise<UserProfileDto> {
    const { adminUser, targetUserId, newStatus, reason, clientIp, requestId } =
      params;

    const targetUser = await this.findById(targetUserId);
    if (!targetUser) {
      throw new NotFoundException("Usuario no encontrado.");
    }

    // Salvaguarda: el administrador no puede auto-suspenderse ni auto-desactivarse
    if (adminUser.id === targetUserId && newStatus !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(
        "No puedes suspender o desactivar tu propia cuenta de administrador.",
      );
    }

    // Salvaguarda: no suspender al único admin activo si el target es admin
    const targetIsAdmin =
      Array.isArray(targetUser.userRoles) &&
      targetUser.userRoles.some((ur) => ur.role.code === UserRole.ADMIN);

    if (targetIsAdmin && newStatus !== AccountStatus.ACTIVE) {
      const otherActiveAdminCount = await this.prisma.userRoleAssignment.count({
        where: {
          role: { code: UserRole.ADMIN },
          user: {
            status: AccountStatus.ACTIVE,
            id: { not: targetUserId },
          },
        },
      });

      if (otherActiveAdminCount === 0) {
        throw new ForbiddenException(
          "No se puede suspender al único administrador activo del sistema.",
        );
      }
    }

    const previousStatus = targetUser.status as AccountStatus;

    await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        status: newStatus,
        updatedAt: new Date(),
      },
    });

    // Invalida inmediatamente todas las sesiones activas ante cambio de estado (RNF-SEC-05, Spec S9: "corta acceso actual")
    await this.sessionService.invalidateAllUserSessions(targetUserId);

    // Auditoría inmutable de cambio de estado (RF-ADMIN-01/CA-02)
    if (this.auditService) {
      try {
        const action =
          newStatus === AccountStatus.SUSPENDED
            ? AuditAction.ACCOUNT_SUSPENDED
            : newStatus === AccountStatus.DEACTIVATED
              ? AuditAction.ACCOUNT_DEACTIVATED
              : AuditAction.ACCOUNT_ACTIVATED;

        await this.auditService.record({
          action,
          entityType: "User",
          entityId: targetUserId,
          actorId: adminUser.id,
          actorRole: UserRole.ADMIN,
          outcome: AuditOutcome.SUCCESS,
          requestId,
          ipHash: clientIp ? hashIpAddress(clientIp) : undefined,
          metadata: {
            previousStatus,
            newStatus,
            reason: reason || "Modificación administrativa de estado",
          },
        });
      } catch {
        // No bloqueante
      }
    }

    const updated = await this.findById(targetUserId);
    if (!updated) {
      throw new NotFoundException("Error al recargar el usuario modificado.");
    }

    return sanitizeUserDto(updated);
  }

  /**
   * Solicita el restablecimiento de contraseña para un correo electrónico (RF-AUTH-04, HU-AUTH-03)
   * Devuelve siempre una respuesta genérica uniforme para prevenir ataques de enumeración (RF-AUTH-04/CA-01).
   */
  async requestPasswordReset(
    params: RequestPasswordResetParams,
  ): Promise<PasswordResetResponseDto> {
    const genericResponse: PasswordResetResponseDto = {
      success: true,
      message:
        "Si la cuenta existe y está activa, recibirás un correo electrónico con instrucciones para restablecer tu contraseña en los próximos minutos.",
    };

    const normalized = normalizeEmail(params.email);
    if (!normalized || !isValidEmail(normalized)) {
      return genericResponse;
    }

    const user = await this.findByEmail(normalized);
    if (
      !user ||
      user.status !== AccountStatus.ACTIVE ||
      user.passwordAuthEnabled === false
    ) {
      return genericResponse;
    }

    const rawToken = generatePasswordResetToken();
    const tokenHash = hashPasswordResetToken(rawToken);
    const expiresAt = new Date(
      Date.now() + PASSWORD_RESET_CONSTRAINTS.EXPIRATION_MS,
    );

    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const baseUrl =
      params.frontendUrl || process.env.FRONTEND_URL || "http://localhost:3000";
    const resetUrl = `${baseUrl}/auth/reset-password?token=${rawToken}`;

    if (this.emailPort) {
      try {
        await this.emailPort.sendPasswordReset({
          to: normalized,
          recipientName: user.fullName,
          resetToken: rawToken,
          resetUrl,
          expiresInMinutes: PASSWORD_RESET_CONSTRAINTS.EXPIRATION_MINUTES,
        });
      } catch {
        // El fallo en el envío de correo no revela la existencia ni bloquea la respuesta genérica
      }
    }

    if (this.auditService) {
      try {
        const firstUserRole = user.userRoles?.[0];
        const primaryRole =
          (firstUserRole?.role?.code as UserRole) || UserRole.STUDENT;

        await this.auditService.record({
          action: AuditAction.PASSWORD_RESET_REQUESTED,
          entityType: "User",
          entityId: user.id,
          actorId: user.id,
          actorRole: primaryRole,
          outcome: AuditOutcome.SUCCESS,
          requestId: params.requestId,
          ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
          metadata: {
            email: normalized,
            expiresInMinutes: PASSWORD_RESET_CONSTRAINTS.EXPIRATION_MINUTES,
          },
        });
      } catch {
        // No bloqueante
      }
    }

    return genericResponse;
  }

  /**
   * Confirma y aplica el restablecimiento de contraseña utilizando un token válido (RF-AUTH-04, HU-AUTH-03)
   * Consume el token de forma atómica e invalida de inmediato todas las sesiones activas previas (RNF-SEC-03).
   */
  async resetPassword(
    params: ResetPasswordParams,
  ): Promise<PasswordResetResponseDto> {
    if (
      !params.token ||
      typeof params.token !== "string" ||
      params.token.trim().length < 16
    ) {
      throw new BadRequestException({
        code: ApiErrorCode.INVALID_RESET_TOKEN,
        message: "El enlace de restablecimiento es inválido o no existe.",
      });
    }

    const passwordValidation = validatePasswordPolicy(params.newPassword);
    if (!passwordValidation.valid) {
      throw new BadRequestException({
        code: ApiErrorCode.VALIDATION_ERROR,
        message:
          passwordValidation.error ||
          "La nueva contraseña no cumple con la política de seguridad requerida.",
      });
    }

    const tokenHash = hashPasswordResetToken(params.token);

    const tokenRecord = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            userRoles: { include: { role: true } },
          },
        },
      },
    });

    if (!tokenRecord) {
      throw new BadRequestException({
        code: ApiErrorCode.INVALID_RESET_TOKEN,
        message: "El enlace de restablecimiento es inválido o no existe.",
      });
    }

    if (tokenRecord.consumedAt) {
      throw new BadRequestException({
        code: ApiErrorCode.INVALID_RESET_TOKEN,
        message:
          "Este enlace de restablecimiento ya ha sido utilizado. Solicita uno nuevo (HU-AUTH-03/CA-02).",
      });
    }

    if (isPasswordResetTokenExpired(tokenRecord.expiresAt)) {
      throw new BadRequestException({
        code: ApiErrorCode.EXPIRED_RESET_TOKEN,
        message:
          "El enlace de restablecimiento ha expirado. Solicita un nuevo enlace (RF-AUTH-04/CA-02, HU-AUTH-03/CA-02).",
      });
    }

    if (tokenRecord.user.passwordAuthEnabled === false) {
      throw new BadRequestException({
        code: ApiErrorCode.INVALID_RESET_TOKEN,
        message: "El enlace de restablecimiento es inválido o no existe.",
      });
    }

    if (tokenRecord.user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException({
        code: ApiErrorCode.FORBIDDEN,
        message: "Cuenta suspendida: No puedes restablecer la contraseña.",
      });
    }

    const newPasswordHash = await this.passwordHasher.hash(params.newPassword);

    try {
      await this.prisma.$transaction(async (tx) => {
        // Extended unique filters lock and recheck eligibility after the asynchronous hash.
        await tx.user.update({
          where: {
            id: tokenRecord.userId,
            status: AccountStatus.ACTIVE,
            passwordAuthEnabled: true,
          },
          data: { passwordHash: newPasswordHash, updatedAt: new Date() },
        });
        await tx.passwordResetToken.update({
          where: {
            id: tokenRecord.id,
            consumedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { consumedAt: new Date() },
        });
        await this.sessionService.invalidateAllUserSessions(
          tokenRecord.userId,
          tx,
        );
      });
    } catch {
      // Replay, eligibility changes or revocation failure roll back password, token and sessions.
      throw new BadRequestException({
        code: ApiErrorCode.INVALID_RESET_TOKEN,
        message: "El enlace de restablecimiento es inválido o no existe.",
      });
    }

    if (this.auditService) {
      try {
        const firstUserRole = tokenRecord.user.userRoles?.[0];
        const primaryRole =
          (firstUserRole?.role?.code as UserRole) || UserRole.STUDENT;

        await this.auditService.record({
          action: AuditAction.PASSWORD_RESET_COMPLETED,
          entityType: "User",
          entityId: tokenRecord.userId,
          actorId: tokenRecord.userId,
          actorRole: primaryRole,
          outcome: AuditOutcome.SUCCESS,
          requestId: params.requestId,
          ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
        });
      } catch {
        // No bloqueante
      }
    }

    return {
      success: true,
      message:
        "Tu contraseña ha sido restablecida exitosamente. Ya puedes iniciar sesión.",
    };
  }

  /**
   * Desactivación autónoma de cuenta por parte del estudiante (CM-IDN-012 / RF-AUTH-08, HU-AUTH-05)
   */
  async deactivateOwnAccount(
    userId: string,
    input: DeactivateAccountRequestDto,
    params: {
      clientIp?: string;
      userAgent?: string;
      requestId?: string;
    } = {},
  ): Promise<DeactivateAccountResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true } },
      },
    });

    if (!user) {
      throw new NotFoundException("Usuario no encontrado");
    }

    const now = new Date();

    // 1. Si no estaba desactivada, cambiar estado a DEACTIVATED
    if (user.status !== AccountStatus.DEACTIVATED) {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          status: AccountStatus.DEACTIVATED,
          updatedAt: now,
        },
      });
    }

    // 2. Invalida inmediatamente todas las sesiones activas (RF-AUTH-08/CA-02, RNF-SEC-03)
    await this.sessionService.invalidateAllUserSessions(userId);

    // 3. Auditoría append-only inmutable (RF-AUTH-08, RNF-PRI-05/CA-02, RNF-AUD-01)
    if (this.auditService) {
      try {
        const firstUserRole = user.userRoles?.[0];
        const primaryRole =
          (firstUserRole?.role?.code as UserRole) || UserRole.STUDENT;

        await this.auditService.record({
          action: AuditAction.ACCOUNT_DEACTIVATED,
          entityType: "User",
          entityId: userId,
          actorId: userId,
          actorRole: primaryRole,
          outcome: AuditOutcome.SUCCESS,
          requestId: params.requestId,
          ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
          metadata: {
            reason:
              input.reason ||
              "Desactivación voluntaria solicitada por el usuario",
            selfDeactivation: true,
            confirmation: input.confirmation,
            dataTreatmentNotice: CANONICAL_DATA_TREATMENT_NOTICE,
          },
        });
      } catch {
        // No bloqueante
      }
    }

    return {
      userId,
      status: AccountStatus.DEACTIVATED,
      deactivatedAt: now,
      message:
        "Tu cuenta ha sido desactivada correctamente. Se han cerrado todas tus sesiones activas y se restringió el acceso a la plataforma.",
      dataTreatmentNotice: CANONICAL_DATA_TREATMENT_NOTICE,
    };
  }

  /**
   * Registro rastreable de solicitud de eliminación/purga demo (CM-IDN-012 / RF-AUTH-08, RNF-PRI-05)
   */
  async createDeletionRequest(
    userId: string,
    input: DeletionRequestDto,
    params: {
      clientIp?: string;
      userAgent?: string;
      requestId?: string;
    } = {},
  ): Promise<DeletionRequestResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true } },
      },
    });

    if (!user) {
      throw new NotFoundException("Usuario no encontrado");
    }

    const now = new Date();
    const scheduledPurgeAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 días ciclo demo

    // 1. Registrar solicitud rastreable en base de datos (RNF-PRI-05/CA-02)
    const deletionRecord = await this.prisma.deletionRequest.create({
      data: {
        userId,
        reason: input.reason || "Solicitud voluntaria de eliminación",
        status: "PENDING",
        requestedAt: now,
        scheduledFor: scheduledPurgeAt,
      },
    });

    // 2. Desactivar el acceso inmediato e invalidar sesiones mientras se procesa la purga
    if (user.status !== AccountStatus.DEACTIVATED) {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          status: AccountStatus.DEACTIVATED,
          updatedAt: now,
        },
      });
    }
    await this.sessionService.invalidateAllUserSessions(userId);

    // 3. Auditoría append-only inmutable
    if (this.auditService) {
      try {
        const firstUserRole = user.userRoles?.[0];
        const primaryRole =
          (firstUserRole?.role?.code as UserRole) || UserRole.STUDENT;

        await this.auditService.record({
          action: AuditAction.ACCOUNT_DELETION_REQUESTED,
          entityType: "deletion_requests",
          entityId: deletionRecord.id,
          actorId: userId,
          actorRole: primaryRole,
          outcome: AuditOutcome.SUCCESS,
          requestId: params.requestId,
          ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
          metadata: {
            reason: input.reason || "Solicitud de eliminación registrada",
            status: "PENDING",
            scheduledPurgeAt: scheduledPurgeAt.toISOString(),
            dataTreatmentNotice: CANONICAL_DATA_TREATMENT_NOTICE,
          },
        });
      } catch {
        // No bloqueante
      }
    }

    return {
      requestId: deletionRecord.id,
      userId,
      status: "PENDING",
      requestedAt: now,
      scheduledPurgeAt,
      message:
        "Tu solicitud de eliminación ha sido registrada con éxito y programada para el ciclo de purga. Tus credenciales han sido revocadas.",
      dataTreatmentNotice: CANONICAL_DATA_TREATMENT_NOTICE,
    };
  }
}
