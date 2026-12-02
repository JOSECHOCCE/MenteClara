import { describe, it, expect, beforeEach, vi } from "vitest";
import { IdentityService } from "./identity.service.js";
import { PasswordHasherService } from "./password-hasher.service.js";
import { SessionService } from "./session.service.js";
import { GoogleOidcService } from "./google-oidc.service.js";
import { Logger } from "@nestjs/common";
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
      expect(res.message).toContain(
        "Correo electrónico o contraseña incorrectos",
      );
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

  describe("Google identity integration (transactional mocks, not DB coverage)", () => {
    const claims = {
      provider: "GOOGLE" as const,
      issuer: "https://accounts.google.com",
      subject: "subject-1",
      email: "google@unsch.edu.pe",
    };
    const user = {
      id: "google-user",
      email: claims.email,
      fullName: "Estudiante",
      passwordHash: "unchanged-hash",
      passwordAuthEnabled: true,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      userRoles: [{ role: { code: UserRole.ADMIN } }],
    };
    let google: GoogleOidcService;
    beforeEach(() => {
      mockPrisma.externalIdentity = {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({}),
      };
      mockPrisma.googlePendingLink = {
        create: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn().mockResolvedValue(null),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      };
      mockPrisma.auditEvent = { create: vi.fn().mockResolvedValue({}) };
      mockPrisma.session = {
        create: vi.fn().mockResolvedValue({ id: "google-session" }),
      };
      mockPrisma.user.updateMany = vi.fn().mockResolvedValue({ count: 1 });
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.user.create.mockImplementation(async ({ data }: any) => ({
        ...user,
        ...data,
        userRoles: [{ role: { code: UserRole.STUDENT } }],
      }));
      vi.spyOn(Logger.prototype, "warn").mockImplementation(() => {});
      google = new GoogleOidcService(mockPrisma, { config: null });
      service = new IdentityService(
        mockPrisma,
        hasherService,
        mockSessionService,
        mockAudit,
        mockEmailPort,
        google,
      );
    });
    it.each([
      ["input", "GOOGLE_IDENTITY_INPUT"],
      ["transaction", "GOOGLE_IDENTITY_TRANSACTION"],
      ["lookup", "GOOGLE_IDENTITY_LOOKUP"],
      ["create", "GOOGLE_IDENTITY_CREATE"],
      ["session", "GOOGLE_SESSION_CREATE"],
      ["audit", "GOOGLE_SESSION_AUDIT"],
      ["race", "GOOGLE_IDENTITY_RACE_LOOKUP"],
      ["race-session", "GOOGLE_SESSION_CREATE"],
    ])("redacts synthetic failures at %s", async (kind, diagnostic) => {
      const secret = "synthetic-secret-db-error";
      const failure = new Error(secret, { cause: { token: secret } });
      if (kind === "transaction")
        mockPrisma.$transaction.mockRejectedValueOnce(failure);
      if (kind === "lookup")
        mockPrisma.externalIdentity.findUnique.mockRejectedValueOnce(failure);
      if (kind === "create")
        mockPrisma.user.create.mockRejectedValueOnce(failure);
      if (["session", "audit", "race-session"].includes(kind)) {
        mockPrisma.externalIdentity.findUnique.mockResolvedValue({ user });
        if (kind === "audit")
          mockPrisma.auditEvent.create.mockRejectedValueOnce(failure);
        else mockPrisma.session.create.mockRejectedValueOnce(failure);
      }
      if (kind.startsWith("race")) {
        mockPrisma.$transaction.mockRejectedValueOnce({
          code: "P2002",
          message: secret,
        });
        if (kind === "race")
          mockPrisma.externalIdentity.findUnique.mockRejectedValueOnce(failure);
      }
      const result = service.resolveGoogleIdentity(
        kind === "input" ? { ...claims, email: "private@example.com" } : claims,
      );
      if (kind.startsWith("race")) await expect(result).rejects.toBe(failure);
      else
        await expect(result).rejects.toThrow(
          "No se pudo autenticar con Google.",
        );
      expect(Logger.prototype.warn).toHaveBeenCalledExactlyOnceWith(diagnostic);
      expect(
        JSON.stringify(vi.mocked(Logger.prototype.warn).mock.calls),
      ).not.toContain(secret);
    });
    it("keeps concurrent identity diagnostics independent", async () => {
      mockPrisma.externalIdentity.findUnique.mockResolvedValue({ user });
      let rejectSession!: (error: Error) => void;
      mockPrisma.session.create.mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectSession = reject;
          }),
      );
      const first = service.resolveGoogleIdentity(claims);
      // Wait only for the mocked session boundary, without timers/provider/database access.
      while (!rejectSession) await Promise.resolve();
      await expect(
        service.resolveGoogleIdentity({
          ...claims,
          email: "private@example.com",
        }),
      ).rejects.toThrow();
      rejectSession(new Error("synthetic-secret"));
      await expect(first).rejects.toThrow("No se pudo autenticar con Google.");
      expect(vi.mocked(Logger.prototype.warn).mock.calls).toEqual([
        ["GOOGLE_IDENTITY_INPUT"],
        ["GOOGLE_SESSION_CREATE"],
      ]);
    });
    it("creates only STUDENT plus provider identity and redacted audit in one transaction, without consent", async () => {
      const result = await service.resolveGoogleIdentity(claims);
      expect(result.kind).toBe("session");
      expect(Logger.prototype.warn).not.toHaveBeenCalled();
      if (result.kind === "session")
        expect(result.user.roles).toEqual([UserRole.STUDENT]);
      const data = mockPrisma.user.create.mock.calls[0][0].data;
      expect(data.passwordAuthEnabled).toBe(false);
      expect(isHashedPassword(data.passwordHash)).toBe(true);
      expect(data).not.toHaveProperty("userConsents");
      expect(mockPrisma.externalIdentity.create).toHaveBeenCalledWith({
        data: {
          provider: claims.provider,
          issuer: claims.issuer,
          subject: claims.subject,
          userId: user.id,
        },
      });
      expect(mockPrisma.session.create).toHaveBeenCalledTimes(1);
      expect(mockSessionService.createSession).not.toHaveBeenCalled();
      expect(
        JSON.stringify(mockPrisma.auditEvent.create.mock.calls),
      ).not.toContain(claims.email);
      expect(
        JSON.stringify(mockPrisma.auditEvent.create.mock.calls),
      ).not.toContain(claims.subject);
    });
    it.each([UserRole.ADMIN, UserRole.PSYCHOLOGIST, UserRole.STUDENT])(
      "preserves linked role %s without matching by email",
      async (role) => {
        mockPrisma.externalIdentity.findUnique.mockResolvedValue({
          user: { ...user, userRoles: [{ role: { code: role } }] },
        });
        const result = await service.resolveGoogleIdentity(claims);
        expect(result.kind).toBe("session");
        if (result.kind === "session")
          expect(result.user.roles).toEqual([role]);
        expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
        expect(mockPrisma.user.create).not.toHaveBeenCalled();
      },
    );
    it("email collision produces owner-bound pending link, never a session or automatic identity", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(user);
      const result = await service.resolveGoogleIdentity(claims);
      expect(result.kind).toBe("link-required");
      expect(mockPrisma.googlePendingLink.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ ownerUserId: user.id }),
        }),
      );
      expect(mockPrisma.session.create).not.toHaveBeenCalled();
      expect(mockPrisma.externalIdentity.create).not.toHaveBeenCalled();
    });
    it.each([
      AccountStatus.SUSPENDED,
      AccountStatus.DEACTIVATED,
      AccountStatus.PENDING_VERIFICATION,
    ])("rejects inactive provider and email collision: %s", async (status) => {
      mockPrisma.externalIdentity.findUnique.mockResolvedValue({
        user: { ...user, status },
      });
      await expect(service.resolveGoogleIdentity(claims)).rejects.toThrow();
      mockPrisma.externalIdentity.findUnique.mockResolvedValue(null);
      mockPrisma.user.findUnique.mockResolvedValue({ ...user, status });
      await expect(service.resolveGoogleIdentity(claims)).rejects.toThrow();
      expect(mockPrisma.session.create).not.toHaveBeenCalled();
      expect(mockPrisma.googlePendingLink.create).not.toHaveBeenCalled();
    });
    it.each(["google@gmail.com", "google@sub.unsch.edu.pe"])(
      "rejects non-exact domain %s before writes",
      async (email) => {
        await expect(
          service.resolveGoogleIdentity({ ...claims, email }),
        ).rejects.toThrow();
        expect(mockPrisma.user.create).not.toHaveBeenCalled();
      },
    );
    it("failed provider insertion rolls back provisional signup in transaction journal (not DB evidence)", async () => {
      const users: string[] = [];
      mockPrisma.user.create.mockImplementation(async ({ data }: any) => {
        users.push(user.id);
        return {
          ...user,
          ...data,
          userRoles: [{ role: { code: UserRole.STUDENT } }],
        };
      });
      mockPrisma.externalIdentity.create.mockRejectedValue({ code: "P2002" });
      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const before = [...users];
        try {
          return await callback(mockPrisma);
        } catch (error) {
          users.splice(0, users.length, ...before);
          throw error;
        }
      });
      await expect(service.resolveGoogleIdentity(claims)).rejects.toThrow();
      expect(users).toEqual([]);
      expect(mockPrisma.session.create).not.toHaveBeenCalled();
      expect(mockPrisma.auditEvent.create).not.toHaveBeenCalled();
    });
    it("concurrent confirmations cannot assign one subject to two users (serialized transaction mock)", async () => {
      const owners = [
        user,
        { ...user, id: "second-owner", email: "second@unsch.edu.pe" },
      ];
      const tokens = ["a".repeat(43), "b".repeat(43)];
      const pending = tokens.map((token, index) => ({
        tokenHash: hashPasswordResetToken(token),
        ownerUserId: owners[index]!.id,
        ...claims,
        email: owners[index]!.email,
        consumedAt: null as Date | null,
        expiresAt: new Date(Date.now() + 60000),
      }));
      let linkedOwner: string | undefined;
      let queue: Promise<unknown> = Promise.resolve();
      mockPrisma.$transaction.mockImplementation((callback: any) => {
        const operation = queue.then(async () => {
          const before = pending.map((row) => row.consumedAt);
          const ownerBefore = linkedOwner;
          try {
            return await callback(mockPrisma);
          } catch (error) {
            pending.forEach((row, index) => {
              row.consumedAt = before[index]!;
            });
            linkedOwner = ownerBefore;
            throw error;
          }
        });
        queue = operation.catch(() => undefined);
        return operation;
      });
      mockPrisma.user.findUnique.mockImplementation(async ({ where }: any) =>
        owners.find((owner) => owner.id === where.id),
      );
      mockPrisma.googlePendingLink.findUnique.mockImplementation(
        async ({ where }: any) =>
          pending.find((row) => row.tokenHash === where.tokenHash),
      );
      mockPrisma.googlePendingLink.updateMany.mockImplementation(
        async ({ where, data }: any) => {
          const row = pending.find(
            (candidate) =>
              candidate.tokenHash === where.tokenHash &&
              candidate.ownerUserId === where.ownerUserId &&
              !candidate.consumedAt &&
              candidate.expiresAt > where.expiresAt.gt,
          );
          if (!row) return { count: 0 };
          row.consumedAt = data.consumedAt;
          return { count: 1 };
        },
      );
      mockPrisma.externalIdentity.create.mockImplementation(
        async ({ data }: any) => {
          if (linkedOwner) throw { code: "P2002" };
          linkedOwner = data.userId;
          return data;
        },
      );
      vi.spyOn(hasherService, "verify").mockResolvedValue(true);
      const results = await Promise.allSettled(
        owners.map((owner, index) =>
          service.confirmGoogleLink(owner.id, tokens[index]!, "fresh-password"),
        ),
      );
      expect(results.map((result) => result.status)).toEqual([
        "fulfilled",
        "rejected",
      ]);
      expect(linkedOwner).toBe(user.id);
      expect(pending[0]!.consumedAt).toBeInstanceOf(Date);
      expect(pending[1]!.consumedAt).toBeNull();
      expect(mockPrisma.externalIdentity.findUnique).not.toHaveBeenCalled();
    });
    it("P2002 rereads only actual provider identity, not email", async () => {
      mockPrisma.user.create.mockRejectedValue({ code: "P2002" });
      mockPrisma.externalIdentity.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ user });
      const result = await service.resolveGoogleIdentity(claims);
      expect(result.kind).toBe("session");
      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
      expect(Logger.prototype.warn).not.toHaveBeenCalled();
    });
    it("P2002 email-only race denies login; no email fallback", async () => {
      mockPrisma.user.create.mockRejectedValue({ code: "P2002" });
      await expect(service.resolveGoogleIdentity(claims)).rejects.toThrow();
      expect(mockPrisma.session.create).not.toHaveBeenCalled();
      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
    });
    it("wrong password never consumes pending link", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(user);
      const consume = vi.spyOn(google, "consumePendingLink");
      vi.spyOn(hasherService, "verify").mockResolvedValue(false);
      await expect(
        service.confirmGoogleLink(user.id, "pending", "wrong-password"),
      ).rejects.toThrow();
      expect(consume).not.toHaveBeenCalled();
    });
    it("pending owner mismatch and replay deny identity creation even with valid password", async () => {
      const token = "a".repeat(43);
      mockPrisma.user.findUnique.mockResolvedValue({
        ...user,
        id: "other-owner",
      });
      mockPrisma.googlePendingLink.findUnique.mockResolvedValue({
        ownerUserId: user.id,
        ...claims,
        consumedAt: null,
        expiresAt: new Date(Date.now() + 60000),
      });
      vi.spyOn(hasherService, "verify").mockResolvedValue(true);
      await expect(
        service.confirmGoogleLink("other-owner", token, "fresh-password"),
      ).rejects.toThrow();
      expect(mockPrisma.googlePendingLink.updateMany).not.toHaveBeenCalled();
      mockPrisma.user.findUnique.mockResolvedValue(user);
      await expect(
        service.confirmGoogleLink(user.id, token, "fresh-password"),
      ).rejects.toThrow();
      expect(mockPrisma.externalIdentity.create).not.toHaveBeenCalled();
    });
    it("provider identity cannot be reassigned on unique conflict", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(user);
      vi.spyOn(hasherService, "verify").mockResolvedValue(true);
      vi.spyOn(google, "consumePendingLink").mockResolvedValue(claims);
      mockPrisma.externalIdentity.create.mockRejectedValue({ code: "P2002" });
      await expect(
        service.confirmGoogleLink(user.id, "pending", "fresh-password"),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.externalIdentity.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.auditEvent.create).not.toHaveBeenCalled();
    });
    it("concurrent email change fails the authoritative link lock without consuming pending (transaction mock)", async () => {
      let currentEmail = user.email;
      let consumed = false;
      let linked = false;
      mockPrisma.user.findUnique.mockResolvedValue({ ...user });
      vi.spyOn(hasherService, "verify").mockImplementation(async () => {
        // Adversarial committed email mutation after the initial account snapshot.
        currentEmail = "changed@unsch.edu.pe";
        return true;
      });
      mockPrisma.user.updateMany.mockImplementation(async ({ where }: any) => ({
        count:
          where.email === undefined || where.email === currentEmail ? 1 : 0,
      }));
      const consume = vi
        .spyOn(google, "consumePendingLink")
        .mockImplementation(async () => {
          consumed = true;
          return claims;
        });
      mockPrisma.externalIdentity.create.mockImplementation(async () => {
        linked = true;
        return {};
      });
      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const before = { consumed, linked };
        try {
          return await callback(mockPrisma);
        } catch (error) {
          consumed = before.consumed;
          linked = before.linked;
          throw error;
        }
      });

      await expect(
        service.confirmGoogleLink(user.id, "pending", "fresh-password"),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            email: user.email,
            passwordHash: user.passwordHash,
            passwordAuthEnabled: true,
            status: AccountStatus.ACTIVE,
          }),
        }),
      );
      expect(currentEmail).toBe("changed@unsch.edu.pe");
      expect(consumed).toBe(false);
      expect(linked).toBe(false);
      expect(consume).not.toHaveBeenCalled();
      expect(mockPrisma.externalIdentity.create).not.toHaveBeenCalled();
    });
    it("link lock uses stored email exactly while verified-email comparison remains normalized", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...user,
        email: "Google@UNSCH.EDU.PE",
      });
      vi.spyOn(hasherService, "verify").mockResolvedValue(true);
      vi.spyOn(google, "consumePendingLink").mockResolvedValue(claims);
      await expect(
        service.confirmGoogleLink(user.id, "pending", "fresh-password"),
      ).resolves.toEqual({ success: true });
      expect(mockPrisma.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ email: "Google@UNSCH.EDU.PE" }),
        }),
      );
    });
    it("confirmation consumes with authenticated owner and transaction after password; preserves hash/flag", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(user);
      vi.spyOn(hasherService, "verify").mockResolvedValue(true);
      const consume = vi
        .spyOn(google, "consumePendingLink")
        .mockResolvedValue(claims);
      await service.confirmGoogleLink(user.id, "pending", "fresh-password");
      expect(consume).toHaveBeenCalledWith("pending", user.id, mockPrisma);
      expect(mockPrisma.externalIdentity.create).toHaveBeenCalledWith({
        data: {
          provider: claims.provider,
          issuer: claims.issuer,
          subject: claims.subject,
          userId: user.id,
        },
      });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
      expect(
        mockPrisma.user.updateMany.mock.calls[0][0].data,
      ).not.toHaveProperty("passwordHash");
      expect(mockPrisma.session.create).not.toHaveBeenCalled();
    });
    it.each([
      AccountStatus.SUSPENDED,
      AccountStatus.DEACTIVATED,
      AccountStatus.PENDING_VERIFICATION,
    ])("confirmation denies status %s before consume", async (status) => {
      mockPrisma.user.findUnique.mockResolvedValue({ ...user, status });
      const consume = vi.spyOn(google, "consumePendingLink");
      await expect(
        service.confirmGoogleLink(user.id, "pending", "fresh-password"),
      ).rejects.toThrow();
      expect(consume).not.toHaveBeenCalled();
    });
    it("OAuth-only login and reset request cannot use password authentication", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...user,
        passwordAuthEnabled: false,
      });
      vi.spyOn(hasherService, "verify").mockResolvedValue(true);
      await expect(
        service.login({ email: user.email, password: "Password2026!" }),
      ).rejects.toThrow(UnauthorizedException);
      expect(hasherService.verify).not.toHaveBeenCalled();
      expect(
        (await service.requestPasswordReset({ email: user.email })).success,
      ).toBe(true);
      expect(mockPrisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(mockEmailPort.sendPasswordReset).not.toHaveBeenCalled();
    });
    it("reset rechecks password flag/status atomically after hashing; denial cannot consume token", async () => {
      mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
        id: "old-reset",
        userId: user.id,
        consumedAt: null,
        expiresAt: new Date(Date.now() + 60000),
        user,
      });
      mockPrisma.user.update.mockRejectedValue({ code: "P2025" });
      await expect(
        service.resetPassword({
          token: "old-token-long-enough",
          newPassword: "Password2026!",
        }),
      ).rejects.toThrow();
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            passwordAuthEnabled: true,
            status: AccountStatus.ACTIVE,
          }),
        }),
      );
      expect(mockPrisma.passwordResetToken.update).not.toHaveBeenCalled();
    });
    it.each([false, true])(
      "issued reset token cannot change OAuth-only or inactive user (password enabled=%s)",
      async (passwordAuthEnabled) => {
        mockPrisma.passwordResetToken.findUnique.mockResolvedValue({
          id: "old-reset",
          userId: user.id,
          consumedAt: null,
          expiresAt: new Date(Date.now() + 60000),
          user: {
            ...user,
            passwordAuthEnabled,
            status: passwordAuthEnabled
              ? AccountStatus.DEACTIVATED
              : AccountStatus.ACTIVE,
          },
        });
        await expect(
          service.resetPassword({
            token: "old-token-long-enough",
            newPassword: "Password2026!",
          }),
        ).rejects.toThrow();
        expect(mockPrisma.user.update).not.toHaveBeenCalled();
        expect(mockPrisma.passwordResetToken.update).not.toHaveBeenCalled();
      },
    );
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
        clinicalAuthorizationEvidence: "Colegiatura C.Ps.P. N° 12345",
      });

      expect(updated.roles).toContain(UserRole.PSYCHOLOGIST);
      expect(mockSessionService.invalidateAllUserSessions).toHaveBeenCalledWith(
        "target-uuid-1",
      );
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "ROLE_ASSIGNED",
          entityType: "User",
          entityId: "target-uuid-1",
          actorId: adminUser.id,
        }),
      );
    });

    it("updateUserRole rechaza asignar rol PSYCHOLOGIST sin evidencia clínica (HU-ADMIN-01/CA-01, S9)", async () => {
      const targetUser = {
        id: "target-uuid-no-ev",
        email: "est@unsch.edu.pe",
        fullName: "Estudiante",
        passwordHash: "hash",
        status: AccountStatus.ACTIVE,
        userRoles: [{ role: { code: UserRole.STUDENT } }],
      };

      mockPrisma.user.findUnique.mockResolvedValueOnce(targetUser);

      await expect(
        service.updateUserRole({
          adminUser,
          targetUserId: "target-uuid-no-ev",
          newRole: UserRole.PSYCHOLOGIST,
        }),
      ).rejects.toThrow(
        /requiere evidencia de colegiatura o autorización clínica formal/i,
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
        .mockResolvedValueOnce({
          ...targetUser,
          status: AccountStatus.SUSPENDED,
        });

      const updated = await service.updateUserStatus({
        adminUser,
        targetUserId: "target-uuid-2",
        newStatus: AccountStatus.SUSPENDED,
        reason: "Violación de términos de servicio",
      });

      expect(updated.status).toBe(AccountStatus.SUSPENDED);
      expect(mockSessionService.invalidateAllUserSessions).toHaveBeenCalledWith(
        "target-uuid-2",
      );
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
      mockPrisma.passwordResetToken.create.mockImplementation(
        async (args: any) => {
          createdTokenRecord = args.data;
          return { id: "token-uuid-1", ...args.data };
        },
      );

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
      expect(createdTokenRecord.expiresAt.getTime()).toBeGreaterThan(
        Date.now(),
      );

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
      const rawSentToken =
        mockEmailPort.sendPasswordReset.mock.calls[0][0].resetToken;
      expect(hashPasswordResetToken(rawSentToken)).toBe(
        createdTokenRecord.tokenHash,
      );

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

    it.each([false, true])(
      "reset password/token/session writes commit or roll back together (revocation failure=%s; transaction journal, not DB)",
      async (failRevocation) => {
        const tokenRecord = {
          id: "atomic-reset",
          userId: validStudentUser.id,
          consumedAt: null,
          expiresAt: new Date(Date.now() + 600000),
          user: { ...validStudentUser, passwordAuthEnabled: true },
        };
        const state = {
          passwordHash: validStudentUser.passwordHash,
          consumedAt: null as Date | null,
          sessionValid: true,
        };
        mockPrisma.passwordResetToken.findUnique.mockResolvedValue(tokenRecord);
        // Any write through the root client proves revocation escaped the transaction.
        mockPrisma.session = {
          updateMany: vi
            .fn()
            .mockRejectedValue(new Error("Root revocation forbidden")),
        };
        const realSessions = new SessionService(mockPrisma);
        const revoke = vi.spyOn(realSessions, "invalidateAllUserSessions");
        service = new IdentityService(
          mockPrisma,
          hasherService,
          realSessions,
          mockAudit,
          mockEmailPort,
        );
        const tx = {
          user: {
            update: vi.fn(async ({ data }: any) => {
              state.passwordHash = data.passwordHash;
              return tokenRecord.user;
            }),
          },
          passwordResetToken: {
            update: vi.fn(async ({ data }: any) => {
              state.consumedAt = data.consumedAt;
              return tokenRecord;
            }),
          },
          session: {
            updateMany: vi.fn(async () => {
              // Simulate failure after a provisional session write; rollback must restore all effects.
              state.sessionValid = false;
              if (failRevocation)
                throw new Error("Synthetic revocation failure");
              return { count: 1 };
            }),
          },
        };
        mockPrisma.$transaction.mockImplementation(async (callback: any) => {
          const before = { ...state };
          try {
            return await callback(tx);
          } catch (error) {
            Object.assign(state, before);
            throw error;
          }
        });
        const result = service.resetPassword({
          token: "atomic-reset-token-long-enough",
          newPassword: "NuevaPassword2026!",
        });
        if (failRevocation) {
          await expect(result).rejects.toThrow(BadRequestException);
          expect(state).toEqual({
            passwordHash: validStudentUser.passwordHash,
            consumedAt: null,
            sessionValid: true,
          });
          expect(mockAudit.record).not.toHaveBeenCalled();
        } else {
          await expect(result).resolves.toMatchObject({ success: true });
          expect(isHashedPassword(state.passwordHash)).toBe(true);
          expect(state.consumedAt).toBeInstanceOf(Date);
          expect(state.sessionValid).toBe(false);
          expect(mockAudit.record).toHaveBeenCalledWith(
            expect.objectContaining({ action: "PASSWORD_RESET_COMPLETED" }),
          );
        }
        expect(revoke).toHaveBeenCalledWith(validStudentUser.id, tx);
        expect(tx.session.updateMany).toHaveBeenCalledWith({
          where: { userId: validStudentUser.id, isValid: true },
          data: { isValid: false },
        });
        expect(mockPrisma.session.updateMany).not.toHaveBeenCalled();
      },
    );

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
      expect(mockSessionService.invalidateAllUserSessions).toHaveBeenCalledWith(
        validStudentUser.id,
        mockTx,
      );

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
