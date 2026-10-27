import { describe, it, expect, beforeEach, vi } from "vitest";
import { SessionService } from "./session.service.js";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import type { Prisma } from "@prisma/client";
import {
  UserRole,
  AccountStatus,
  hashSessionToken,
} from "@campusmente/contracts";

describe("SessionService (CM-IDN-003 / RNF-SEC-05)", () => {
  let service: SessionService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      session: {
        create: vi.fn(),
        findUnique: vi.fn(),
        updateMany: vi.fn(),
      },
    };

    service = new SessionService(mockPrisma as PrismaService);
  });

  it("debe crear una sesión persistente almacenando únicamente el tokenHash SHA-256 (RNF-SEC-02, RNF-SEC-05)", async () => {
    mockPrisma.session.create.mockImplementation(async (args: any) => {
      return {
        id: "session-uuid-1",
        userId: args.data.userId,
        tokenHash: args.data.tokenHash,
        isValid: true,
        expiresAt: args.data.expiresAt,
        createdAt: new Date(),
      };
    });

    const result = await service.createSession({
      userId: "user-123",
      userAgent: "Mozilla/5.0",
      ipHash: "hash-ip-123",
    });

    expect(result.sessionToken).toBeDefined();
    expect(result.sessionToken).toHaveLength(64); // 32 bytes hex
    expect(result.sessionId).toBe("session-uuid-1");
    expect(result.expiresAt).toBeInstanceOf(Date);

    // Verificación de almacenamiento: en base de datos solo se persiste el hash SHA-256
    const expectedHash = hashSessionToken(result.sessionToken);
    expect(mockPrisma.session.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user-123",
          tokenHash: expectedHash,
          isValid: true,
        }),
      }),
    );
  });

  it("debe validar una sesión activa y retornar AuthenticatedUser con sus roles (RF-AUTH-03/CA-01)", async () => {
    const rawToken = "my-valid-secret-session-token-32bytes";
    const tokenHash = hashSessionToken(rawToken);

    mockPrisma.session.findUnique.mockResolvedValue({
      id: "session-uuid-2",
      tokenHash,
      isValid: true,
      expiresAt: new Date(Date.now() + 100000), // En el futuro
      user: {
        id: "user-456",
        email: "estudiante@unsch.edu.pe",
        fullName: "Carlos Quispe",
        status: AccountStatus.ACTIVE,
        userRoles: [
          {
            role: { code: UserRole.STUDENT },
          },
        ],
      },
    });

    const authenticatedUser = await service.validateSession(rawToken);

    expect(authenticatedUser).toBeDefined();
    expect(authenticatedUser?.id).toBe("user-456");
    expect(authenticatedUser?.email).toBe("estudiante@unsch.edu.pe");
    expect(authenticatedUser?.roles).toContain(UserRole.STUDENT);
    expect(authenticatedUser?.status).toBe(AccountStatus.ACTIVE);
  });

  it("debe rechazar sesiones expiradas devolviendo null (RNF-SEC-05/CA-02)", async () => {
    const rawToken = "expired-token-session";
    const tokenHash = hashSessionToken(rawToken);

    mockPrisma.session.findUnique.mockResolvedValue({
      id: "session-uuid-3",
      tokenHash,
      isValid: true,
      expiresAt: new Date(Date.now() - 100000), // En el pasado
      user: {
        id: "user-789",
        email: "expirado@unsch.edu.pe",
        userRoles: [{ role: { code: UserRole.STUDENT } }],
      },
    });

    const result = await service.validateSession(rawToken);
    expect(result).toBeNull();
  });

  it("debe rechazar sesiones revocadas (isValid = false) devolviendo null (RNF-SEC-05/CA-01)", async () => {
    const rawToken = "revoked-token-session";
    const tokenHash = hashSessionToken(rawToken);

    mockPrisma.session.findUnique.mockResolvedValue({
      id: "session-uuid-4",
      tokenHash,
      isValid: false, // Revocada
      expiresAt: new Date(Date.now() + 100000),
      user: {
        id: "user-789",
        email: "revocado@unsch.edu.pe",
        userRoles: [{ role: { code: UserRole.STUDENT } }],
      },
    });

    const result = await service.validateSession(rawToken);
    expect(result).toBeNull();
  });

  it("invalidateAllUserSessions defaults to the root client for existing callers", async () => {
    mockPrisma.session.updateMany.mockResolvedValue({ count: 2 });
    expect(await service.invalidateAllUserSessions("user-123")).toBe(2);
    expect(mockPrisma.session.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-123", isValid: true },
      data: { isValid: false },
    });
  });

  it("invalidateAllUserSessions uses only the supplied transaction client", async () => {
    mockPrisma.session.updateMany.mockResolvedValue({ count: 99 });
    const tx = {
      session: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };
    expect(
      await service.invalidateAllUserSessions(
        "user-123",
        tx as unknown as Prisma.TransactionClient,
      ),
    ).toBe(2);
    expect(tx.session.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-123", isValid: true },
      data: { isValid: false },
    });
    expect(mockPrisma.session.updateMany).not.toHaveBeenCalled();
  });

  it("transaction revocation errors propagate without fallback to root client", async () => {
    mockPrisma.session.updateMany.mockResolvedValue({ count: 99 });
    const failure = new Error("Synthetic transaction failure");
    const tx = { session: { updateMany: vi.fn().mockRejectedValue(failure) } };
    await expect(
      service.invalidateAllUserSessions(
        "user-123",
        tx as unknown as Prisma.TransactionClient,
      ),
    ).rejects.toBe(failure);
    expect(mockPrisma.session.updateMany).not.toHaveBeenCalled();
  });

  it("debe invalidar una sesión activa marcando isValid = false (RNF-SEC-05/CA-01)", async () => {
    const rawToken = "token-to-logout";
    const tokenHash = hashSessionToken(rawToken);

    mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });

    const success = await service.invalidateSession(rawToken);

    expect(success).toBe(true);
    expect(mockPrisma.session.updateMany).toHaveBeenCalledWith({
      where: {
        tokenHash,
        isValid: true,
      },
      data: {
        isValid: false,
      },
    });
  });
});
