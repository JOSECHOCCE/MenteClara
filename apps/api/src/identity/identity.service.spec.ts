import { describe, it, expect, beforeEach, vi } from "vitest";
import { IdentityService } from "./identity.service.js";
import { PasswordHasherService } from "./password-hasher.service.js";
import { SessionService } from "./session.service.js";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  UserRole,
  AccountStatus,
  ApiErrorCode,
  isHashedPassword,
  hashPasswordResetToken,
  PASSWORD_RESET_CONSTRAINTS,
} from "@campusmente/contracts";
import {
  ConflictException,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
} from "@nestjs/common";

describe("IdentityService (CM-IDN-001, CM-IDN-002, CM-IDN-003 / RF-AUTH-01, RF-AUTH-03, RNF-SEC-05)", () => {
  let service: IdentityService;
  let hasherService: PasswordHasherService;
  let mockSessionService: any;
  let mockPrisma: any;
  let mockAudit: any;
  let mockEmailPort: any;

  beforeEach(() => {
    hasherService = new PasswordHasherService();
    mockAudit = {
      record: vi.fn().mockResolvedValue({ id: "audit-123" }),
      logEvent: vi.fn().mockResolvedValue({ id: "audit-123" }),
    };

    mockSessionService = {
      createSession: vi.fn().mockResolvedValue({
        sessionToken: "synth-session-token-abc-123",
        sessionId: "session-uuid-1",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      }),
      invalidateSession: vi.fn().mockResolvedValue(true),
      invalidateAllUserSessions: vi.fn().mockResolvedValue(2),
    };

    mockPrisma = {
      user: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
      },
      role: {
        findUnique: vi.fn().mockResolvedValue({
          id: "role-student-uuid",
          code: UserRole.STUDENT,
        }),
        upsert: vi.fn().mockResolvedValue({
          id: "role-student-uuid",
          code: UserRole.STUDENT,
        }),
      },
      userRoleAssignment: {
        create: vi.fn(),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        count: vi.fn().mockResolvedValue(2),
      },
      passwordResetToken: {
        create: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(async (cb: any) => cb(mockPrisma)),
    };

    mockEmailPort = {
      sendPasswordReset: vi.fn().mockResolvedValue(undefined),
    };

    service = new IdentityService(
      mockPrisma as PrismaService,
      hasherService,
      mockSessionService as SessionService,
      mockAudit,
      mockEmailPort,
    );
  });

  it("debe registrar un estudiante hasheando la contraseña en texto plano con sal aleatoria (RF-AUTH-01/CA-04, RNF-SEC-02/CA-01)", async () => {
    let capturedCreateData: any;
    mockPrisma.user.create.mockImplementation(async (args: any) => {
      capturedCreateData = args.data;
      return {
        id: "user-synth-123",
        email: args.data.email,
        fullName: args.data.fullName,
        passwordHash: args.data.passwordHash,
        status: AccountStatus.ACTIVE,
        createdAt: new Date(),
        userRoles: [{ role: { code: UserRole.STUDENT } }],
      };
    });

    const plainPassword = "ContraseniaSegura2026!";
    const result = await service.registerStudent({
      email: "  Estudiante.UNSCH@unsch.edu.pe  ",
      password: plainPassword,
      fullName: "Carlos Huamán",
    });

    expect(result).toBeDefined();
    expect(result.id).toBe("user-synth-123");
    expect(result.email).toBe("estudiante.unsch@unsch.edu.pe");
    expect(result.roles).toContain(UserRole.STUDENT);

    // Verificación de almacenamiento seguro: NUNCA la contraseña en plano
    expect(capturedCreateData.passwordHash).toBeDefined();
    expect(capturedCreateData.passwordHash).not.toBe(plainPassword);
    expect(isHashedPassword(capturedCreateData.passwordHash)).toBe(true);

    // Cero hashes o contraseñas en el DTO devuelto
    expect((result as any).passwordHash).toBeUndefined();
    expect((result as any).password).toBeUndefined();

    // Verificación del evento de auditoría append-only
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "USER_REGISTERED",
        actorRole: UserRole.STUDENT,
      }),
    );
  });

  it("debe iniciar sesión exitosamente con credenciales válidas y emitir token (RF-AUTH-03/CA-01, HU-AUTH-02/CA-01)", async () => {
    const rawPassword = "PasswordValida2026!";
    const passwordHash = await hasherService.hash(rawPassword);

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "usr-active-1",
      email: "estudiante@unsch.edu.pe",
      fullName: "Ana Alarcón",
      passwordHash,
      status: AccountStatus.ACTIVE,
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    });

    const result = await service.login({
      email: "  ESTUDIANTE@unsch.edu.pe  ",
      password: rawPassword,
    });

    expect(result.sessionToken).toBe("synth-session-token-abc-123");
    expect(result.user.email).toBe("estudiante@unsch.edu.pe");
    expect(result.user.roles).toContain(UserRole.STUDENT);

    expect(mockSessionService.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "usr-active-1",
      }),
    );
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "AUTH_LOGIN",
      }),
    );
  });

  it("debe rechazar credenciales incorrectas con mensaje genérico sin enumeración de cuentas (RF-AUTH-03/CA-02, HU-AUTH-02/CA-02)", async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null); // Usuario no existe

    try {
      await service.login({
        email: "inexistente@unsch.edu.pe",
        password: "CualquierPassword123!",
      });
      expect.fail("Debería haber lanzado UnauthorizedException");
    } catch (err: any) {
      expect(err).toBeInstanceOf(UnauthorizedException);
      const res = err.getResponse();
      expect(res.code).toBe(ApiErrorCode.INVALID_CREDENTIALS);
      expect(res.message).toContain("Correo electrónico o contraseña incorrectos");
    }

    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "AUTH_LOGIN_FAILED",
      }),
    );
  });

  it("debe bloquear el acceso de usuarios con cuenta suspendida con HTTP 403 (RF-AUTH-03, RNF-SEC-03)", async () => {
    const rawPassword = "PasswordValida2026!";
    const passwordHash = await hasherService.hash(rawPassword);

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "usr-suspended-1",
      email: "suspendido@unsch.edu.pe",
      fullName: "Estudiante Suspendido",
      passwordHash,
      status: AccountStatus.SUSPENDED,
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    });

    try {
      await service.login({
        email: "suspendido@unsch.edu.pe",
        password: rawPassword,
      });
      expect.fail("Debería haber lanzado ForbiddenException");
    } catch (err: any) {
      expect(err).toBeInstanceOf(ForbiddenException);
      const res = err.getResponse();
      expect(res.code).toBe(ApiErrorCode.FORBIDDEN);
    }
  });

  it("debe invalidar sesión y auditar en logout (RF-AUTH-03/CA-03, RNF-SEC-05/CA-01)", async () => {
    await service.logout({
      sessionToken: "session-token-to-revoke",
      userId: "usr-active-1",
    });

    expect(mockSessionService.invalidateSession).toHaveBeenCalledWith(
      "session-token-to-revoke",
    );
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "AUTH_LOGOUT",
      }),
    );
  });

  it("debe forzar rol STUDENT e ignorar intentos de auto-asignarse rol ADMIN (RF-AUTH-01/CA-03)", async () => {
    mockPrisma.user.create.mockResolvedValue({
      id: "user-synth-456",
      email: "atacante@unsch.edu.pe",
      fullName: "Usuario Malicioso",
      passwordHash: "$argon2id$v=19$synthHash",
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    });

    const result = await service.registerStudent({
      email: "atacante@unsch.edu.pe",
      password: "PasswordSegura2026!",
      fullName: "Usuario Malicioso",
      attemptedRole: "ADMIN" as any,
    });

    expect(result.roles).toEqual([UserRole.STUDENT]);
    expect(result.roles).not.toContain(UserRole.ADMIN);
  });

  it("debe rechazar correos con formato inválido lanzando BadRequestException (RF-AUTH-01/CA-02, RF-AUTH-02/CA-02)", async () => {
    await expect(
      service.registerStudent({
        email: "correo-invalido-sin-arroba",
        password: "PasswordSegura2026!",
        fullName: "Prueba Fallida",
      }),
    ).rejects.toThrowError(BadRequestException);
  });

  it("debe capturar colisión de unicidad de correo y lanzar ConflictException canónica (RF-AUTH-01/CA-01, HU-AUTH-01/CA-02)", async () => {
    const prismaUniqueError: any = new Error(
      "Unique constraint failed on the fields: (`email`)",
    );
    prismaUniqueError.code = "P2002";
    mockPrisma.user.create.mockRejectedValue(prismaUniqueError);

    try {
      await service.registerStudent({
        email: "duplicado@unsch.edu.pe",
        password: "PasswordSegura2026!",
        fullName: "Estudiante Repetido",
      });
      expect.fail("Debería haber lanzado ConflictException");
    } catch (err: any) {
      expect(err).toBeInstanceOf(ConflictException);
      const res = err.getResponse();
      expect(res.code).toBe(ApiErrorCode.USER_ALREADY_EXISTS);
    }
  });

  describe("Gestión Administrativa de Roles y Estados (CM-IDN-005 / RF-AUTH-05, RF-ADMIN-01, RNF-SEC-01)", () => {
    const adminUser = {
      id: "admin-uuid-1",
      email: "admin@unsch.edu.pe",
      roles: [UserRole.ADMIN],
      status: AccountStatus.ACTIVE,
      fullName: "Admin Principal",
    };

    it("listUsersForAdmin retorna usuarios sin contraseñas ni datos clínicos (RF-ADMIN-01/CA-01, RNF-SEC-01)", async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        {
          id: "u-1",
          email: "student@unsch.edu.pe",
          fullName: "Estudiante Uno",
          status: AccountStatus.ACTIVE,
          createdAt: new Date(),
          updatedAt: new Date(),
          userRoles: [{ role: { code: UserRole.STUDENT } }],
        },
      ]);

      const result = await service.listUsersForAdmin();

      expect(result).toHaveLength(1);
      expect(result[0].email).toBe("student@unsch.edu.pe");
      expect(result[0].roles).toEqual([UserRole.STUDENT]);
      expect((result[0] as any).passwordHash).toBeUndefined();
    });

    it("updateUserRole actualiza rol y audita ROLE_ASSIGNED (RF-AUTH-05/CA-02, CA-03)", async () => {
      const targetUser = {
        id: "target-uuid-1",
        email: "profesional@unsch.edu.pe",
        fullName: "Licenciado Nuevo",
        status: AccountStatus.ACTIVE,
        userRoles: [{ role: { code: UserRole.STUDENT } }],
      };

      mockPrisma.user.findUnique
        .mockResolvedValueOnce(targetUser) // findById inicial
        .mockResolvedValueOnce({
          ...targetUser,
          userRoles: [{ role: { code: UserRole.PSYCHOLOGIST } }],
        }); // findById post update

      mockPrisma.role.findUnique.mockResolvedValue({
        id: "role-psico-uuid",
        code: UserRole.PSYCHOLOGIST,
      });

      const updated = await service.updateUserRole({
        adminUser,
        targetUserId: "target-uuid-1",
        newRole: UserRole.PSYCHOLOGIST,
      });

      expect(updated.roles).toContain(UserRole.PSYCHOLOGIST);
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "ROLE_ASSIGNED",
          entityType: "User",
          entityId: "target-uuid-1",
          actorId: adminUser.id,
        }),
      );
    });

    it("updateUserRole rechaza auto-degradación si es el único admin activo (RF-AUTH-05)", async () => {
      const adminDbUser = {
        id: adminUser.id,
        email: adminUser.email,
        fullName: adminUser.fullName,
        status: AccountStatus.ACTIVE,
        userRoles: [{ role: { code: UserRole.ADMIN } }],
      };

      mockPrisma.user.findUnique.mockResolvedValue(adminDbUser);
      // count de otros admins activos = 0
      mockPrisma.userRoleAssignment.count.mockResolvedValue(0);

      await expect(
        service.updateUserRole({
          adminUser,
          targetUserId: adminUser.id,
          newRole: UserRole.STUDENT,
        }),
      ).rejects.toThrowError(ForbiddenException);
    });

    it("updateUserStatus suspende cuenta, invalida todas las sesiones y audita ACCOUNT_SUSPENDED (RF-ADMIN-01/CA-02, RNF-SEC-03, RNF-SEC-05)", async () => {
      const targetUser = {
        id: "target-uuid-2",
        email: "infractor@unsch.edu.pe",
        fullName: "Usuario Infractor",
        status: AccountStatus.ACTIVE,
        userRoles: [{ role: { code: UserRole.STUDENT } }],
      };

      mockPrisma.user.findUnique
        .mockResolvedValueOnce(targetUser)
        .mockResolvedValueOnce({ ...targetUser, status: AccountStatus.SUSPENDED });

      const updated = await service.updateUserStatus({
        adminUser,
        targetUserId: "target-uuid-2",
        newStatus: AccountStatus.SUSPENDED,
        reason: "Violación de términos de servicio",
      });

      expect(updated.status).toBe(AccountStatus.SUSPENDED);
      expect(mockSessionService.invalidateAllUserSessions).toHaveBeenCalledWith("target-uuid-2");
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "ACCOUNT_SUSPENDED",
          entityType: "User",
          entityId: "target-uuid-2",
          actorId: adminUser.id,
        }),
      );
    });

    it("updateUserStatus rechaza auto-suspensión del propio admin (RF-ADMIN-01)", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: adminUser.id,
        email: adminUser.email,
        status: AccountStatus.ACTIVE,
        userRoles: [{ role: { code: UserRole.ADMIN } }],
      });

      await expect(
        service.updateUserStatus({
          adminUser,
          targetUserId: adminUser.id,
          newStatus: AccountStatus.SUSPENDED,
        }),
      ).rejects.toThrowError(ForbiddenException);
    });
  });

  describe("Recuperación y Restablecimiento de Contraseña (CM-IDN-007 / RF-AUTH-04, HU-AUTH-03, RNF-SEC-02, RNF-SEC-03)", () => {
    const validStudentUser = {
      id: "student-uuid-456",
      email: "estudiante.recupera@unsch.edu.pe",
      fullName: "Estudiante Recupera",
      status: AccountStatus.ACTIVE,
      passwordHash: "salt:hash",
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    };

    it("requestPasswordReset retorna mensaje genérico anti-enumeración si el correo no existe (RF-AUTH-04/CA-01, HU-AUTH-03/CA-01)", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      const res = await service.requestPasswordReset({
        email: "no-existe@unsch.edu.pe",
        clientIp: "192.168.1.10",
        requestId: "req-synth-1",
      });

      expect(res.message).toContain("Si la cuenta existe y está activa");
      expect(mockPrisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(mockEmailPort.sendPasswordReset).not.toHaveBeenCalled();
    });

    it("requestPasswordReset retorna mensaje genérico pero no emite correo si la cuenta está suspendida", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...validStudentUser,
        status: AccountStatus.SUSPENDED,
      });

      const res = await service.requestPasswordReset({
        email: validStudentUser.email,
      });

      expect(res.message).toContain("Si la cuenta existe y está activa");
      expect(mockPrisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(mockEmailPort.sendPasswordReset).not.toHaveBeenCalled();
    });

    it("requestPasswordReset genera token SHA-256 en BD y despacha correo cuando la cuenta es activa (RF-AUTH-04/CA-02, RNF-SEC-02/CA-02)", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(validStudentUser);
      let createdTokenRecord: any;
      mockPrisma.passwordResetToken.create.mockImplementation(async (args: any) => {
        createdTokenRecord = args.data;
        return { id: "token-uuid-1", ...args.data };
      });

      const res = await service.requestPasswordReset({
        email: validStudentUser.email,
        clientIp: "200.48.10.5",
        requestId: "req-forgot-1",
      });

      expect(res.message).toContain("Si la cuenta existe y está activa");
      expect(mockPrisma.passwordResetToken.create).toHaveBeenCalled();
      expect(createdTokenRecord.userId).toBe(validStudentUser.id);
      expect(typeof createdTokenRecord.tokenHash).toBe("string");
      expect(createdTokenRecord.tokenHash).toHaveLength(64); // SHA-256 en hex
      expect(createdTokenRecord.expiresAt.getTime()).toBeGreaterThan(Date.now());

      expect(mockEmailPort.sendPasswordReset).toHaveBeenCalledWith(
        expect.objectContaining({
          to: validStudentUser.email,
          recipientName: validStudentUser.fullName,
          resetToken: expect.any(String),
          resetUrl: expect.stringContaining("token="),
          expiresInMinutes: PASSWORD_RESET_CONSTRAINTS.EXPIRATION_MINUTES,
        }),
      );

      // El token enviado al adapter debe corresponder al hash persistido
      const rawSentToken = mockEmailPort.sendPasswordReset.mock.calls[0][0].resetToken;
      expect(hashPasswordResetToken(rawSentToken)).toBe(createdTokenRecord.tokenHash);

      // Verificación de auditoría
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "PASSWORD_RESET_REQUESTED",
          entityId: validStudentUser.id,
          outcome: "SUCCESS",
        }),
      );
    });

    it("resetPassword rechaza con BadRequestException si el token no existe en BD (HU-AUTH-03/CA-02)", async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue(null);

      await expect(
        service.resetPassword({
          token: "token-inexistente-1234567890abcdef",
          newPassword: "NuevaPassword2026!",
        }),
      ).rejects.toThrowError(BadRequestException);
    });

    it("resetPassword rechaza con BadRequestException si el token ya fue consumido (HU-AUTH-03/CA-02)", async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: "tok-1",
        userId: validStudentUser.id,
        consumedAt: new Date(Date.now() - 60000), // Ya consumido
        expiresAt: new Date(Date.now() + 600000),
        user: validStudentUser,
      });

      await expect(
        service.resetPassword({
          token: "token-ya-consumido-1234567890abcdef",
          newPassword: "NuevaPassword2026!",
        }),
      ).rejects.toThrowError(BadRequestException);
    });

    it("resetPassword rechaza con BadRequestException si el token ha expirado (RF-AUTH-04/CA-02, HU-AUTH-03/CA-02)", async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: "tok-2",
        userId: validStudentUser.id,
        consumedAt: null,
        expiresAt: new Date(Date.now() - 1000), // Expirado
        user: validStudentUser,
      });

      await expect(
        service.resetPassword({
          token: "token-expirado-1234567890abcdef",
          newPassword: "NuevaPassword2026!",
        }),
      ).rejects.toThrowError(BadRequestException);
    });

    it("resetPassword rechaza con BadRequestException si la nueva contraseña es débil (RF-AUTH-01/CA-03)", async () => {
      await expect(
        service.resetPassword({
          token: "token-valido-1234567890abcdef",
          newPassword: "corta",
        }),
      ).rejects.toThrowError(BadRequestException);
    });

    it("resetPassword rechaza con ForbiddenException si el usuario está suspendido", async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: "tok-3",
        userId: validStudentUser.id,
        consumedAt: null,
        expiresAt: new Date(Date.now() + 600000),
        user: { ...validStudentUser, status: AccountStatus.SUSPENDED },
      });

      await expect(
        service.resetPassword({
          token: "token-valido-1234567890abcdef",
          newPassword: "NuevaPassword2026!",
        }),
      ).rejects.toThrowError(ForbiddenException);
    });

    it("resetPassword actualiza contraseña atómicamente, marca consumedAt e invalida todas las sesiones previas (RF-AUTH-04/CA-03, RNF-SEC-03)", async () => {
      const tokenRecord = {
        id: "tok-valid-uuid",
        userId: validStudentUser.id,
        consumedAt: null,
        expiresAt: new Date(Date.now() + 600000),
        user: validStudentUser,
      };
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue(tokenRecord);

      let updatedTokenData: any;
      let updatedUserData: any;

      const mockTx = {
        passwordResetToken: {
          update: vi.fn().mockImplementation(async (args: any) => {
            updatedTokenData = args.data;
            return { ...tokenRecord, ...args.data };
          }),
        },
        user: {
          update: vi.fn().mockImplementation(async (args: any) => {
            updatedUserData = args.data;
            return { ...validStudentUser, ...args.data };
          }),
        },
      };
      mockPrisma.$transaction.mockImplementation(async (cb: any) => cb(mockTx));

      const res = await service.resetPassword({
        token: "token-valido-1234567890abcdef",
        newPassword: "NuevaContrasenia2026!",
        clientIp: "200.48.10.5",
        requestId: "req-reset-1",
      });

      expect(res.success).toBe(true);
      expect(res.message).toContain("restablecida exitosamente");

      // Verificación de transacción atómica
      expect(updatedTokenData.consumedAt).toBeInstanceOf(Date);
      expect(isHashedPassword(updatedUserData.passwordHash)).toBe(true);

      // Verificación de invalidación inmediata de sesiones
      expect(mockSessionService.invalidateAllUserSessions).toHaveBeenCalledWith(validStudentUser.id);

      // Verificación de auditoría
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "PASSWORD_RESET_COMPLETED",
          entityId: validStudentUser.id,
          outcome: "SUCCESS",
        }),
      );
    });
  });
});

