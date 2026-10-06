import { describe, it, expect, beforeEach, vi } from "vitest";
import { IdentityService } from "./identity.service.js";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  UserRole,
  AccountStatus,
  ApiErrorCode,
} from "@campusmente/contracts";
import { ConflictException, BadRequestException } from "@nestjs/common";

describe("IdentityService (CM-IDN-001 / RF-AUTH-01, RF-AUTH-02, HU-AUTH-01)", () => {
  let service: IdentityService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      user: {
        create: vi.fn(),
        findUnique: vi.fn(),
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
      },
      $transaction: vi.fn(async (cb: any) => cb(mockPrisma)),
    };

    service = new IdentityService(mockPrisma as PrismaService);
  });

  it("debe registrar un estudiante normalizando el correo y asignando rol STUDENT por defecto (RF-AUTH-01/CA-03, RF-AUTH-02)", async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: "role-student-uuid",
      code: UserRole.STUDENT,
    });

    mockPrisma.user.create.mockResolvedValue({
      id: "user-synth-123",
      email: "estudiante.unsch@unsch.edu.pe",
      fullName: "Carlos Huamán",
      passwordHash: "$argon2id$v=19$synthHash",
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      userRoles: [
        {
          role: { code: UserRole.STUDENT },
        },
      ],
    });

    const result = await service.registerStudent({
      email: "  Estudiante.UNSCH@unsch.edu.pe  ",
      passwordHash: "$argon2id$v=19$synthHash",
      fullName: "Carlos Huamán",
    });

    expect(result).toBeDefined();
    expect(result.id).toBe("user-synth-123");
    expect(result.email).toBe("estudiante.unsch@unsch.edu.pe");
    expect(result.roles).toContain(UserRole.STUDENT);

    // Cero hashes o contraseñas expuestas (RF-AUTH-01/CA-04)
    expect((result as any).passwordHash).toBeUndefined();
    expect((result as any).password).toBeUndefined();
  });

  it("debe forzar rol STUDENT e ignorar intentos de auto-asignarse rol ADMIN (RF-AUTH-01/CA-03)", async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: "role-student-uuid",
      code: UserRole.STUDENT,
    });

    mockPrisma.user.create.mockResolvedValue({
      id: "user-synth-456",
      email: "atacante@unsch.edu.pe",
      fullName: "Usuario Malicioso",
      passwordHash: "$argon2id$v=19$synthHash",
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      userRoles: [
        {
          role: { code: UserRole.STUDENT },
        },
      ],
    });

    const result = await service.registerStudent({
      email: "atacante@unsch.edu.pe",
      passwordHash: "$argon2id$v=19$synthHash",
      fullName: "Usuario Malicioso",
      attemptedRole: "ADMIN" as any,
    });

    // Debe asignar estrictamente rol STUDENT y nunca ADMIN
    expect(result.roles).toEqual([UserRole.STUDENT]);
    expect(result.roles).not.toContain(UserRole.ADMIN);
  });

  it("debe rechazar correos con formato inválido lanzando BadRequestException (RF-AUTH-01/CA-02, RF-AUTH-02/CA-02)", async () => {
    await expect(
      service.registerStudent({
        email: "correo-invalido-sin-arroba",
        passwordHash: "$argon2id$v=19$synthHash",
        fullName: "Prueba Fallida",
      }),
    ).rejects.toThrowError(BadRequestException);

    await expect(
      service.registerStudent({
        email: "",
        passwordHash: "$argon2id$v=19$synthHash",
        fullName: "Prueba Fallida",
      }),
    ).rejects.toThrowError(BadRequestException);
  });

  it("debe capturar colisión de unicidad de correo y lanzar ConflictException canónica (RF-AUTH-01/CA-01, HU-AUTH-01/CA-02)", async () => {
    mockPrisma.role.findUnique.mockResolvedValue({
      id: "role-student-uuid",
      code: UserRole.STUDENT,
    });

    const prismaUniqueError: any = new Error("Unique constraint failed on the fields: (`email`)");
    prismaUniqueError.code = "P2002";
    mockPrisma.user.create.mockRejectedValue(prismaUniqueError);

    try {
      await service.registerStudent({
        email: "duplicado@unsch.edu.pe",
        passwordHash: "$argon2id$v=19$synthHash",
        fullName: "Estudiante Repetido",
      });
      expect.fail("Debería haber lanzado ConflictException");
    } catch (err: any) {
      expect(err).toBeInstanceOf(ConflictException);
      const res = err.getResponse();
      expect(res.code).toBe(ApiErrorCode.USER_ALREADY_EXISTS);
      expect(res.message).toContain("iniciar sesión o solicitar la recuperación");
    }
  });
});
