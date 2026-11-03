import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
} from "@nestjs/common";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
  AuditAction,
  AuditOutcome,
} from "@campusmente/contracts";
import { ProfessionalService } from "./professional.service";

describe("ProfessionalService (CM-PSY-001 / S1)", () => {
  let service: ProfessionalService;
  let mockPrisma: any;
  let mockAudit: any;

  const activePsychologist: AuthenticatedUser = {
    id: "prof-1111-1111-1111-111111111111",
    email: "psicologo@unsch.edu.pe",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
    status: AccountStatus.ACTIVE,
  };

  const studentUser: AuthenticatedUser = {
    id: "stud-2222-2222-2222-222222222222",
    email: "estudiante@unsch.edu.pe",
    role: UserRole.STUDENT,
    roles: [UserRole.STUDENT],
    status: AccountStatus.ACTIVE,
  };

  const adminUser: AuthenticatedUser = {
    id: "admin-3333-3333-3333-333333333333",
    email: "admin@unsch.edu.pe",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
    status: AccountStatus.ACTIVE,
  };

  const suspendedPsychologist: AuthenticatedUser = {
    id: "prof-4444-4444-4444-444444444444",
    email: "suspendido@unsch.edu.pe",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
    status: AccountStatus.SUSPENDED,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockPrisma = {
      user: {
        findUnique: vi.fn(),
      },
    };

    mockAudit = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    service = new ProfessionalService(mockPrisma, mockAudit);
  });

  describe("getProfile (RF-PSY-01 / HU-PSY-01)", () => {
    it("permite a un psicólogo activo consultar su perfil profesional y registra evento de auditoría (HU-PSY-01/CA-01, RF-PSY-01/CA-03)", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: activePsychologist.id,
        email: activePsychologist.email,
        fullName: "Lic. Psicólogo UNSCH",
        status: AccountStatus.ACTIVE,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        userRoles: [
          { role: { code: UserRole.PSYCHOLOGIST } },
        ],
      });

      const profile = await service.getProfile(activePsychologist);

      expect(profile).toBeDefined();
      expect(profile.id).toBe(activePsychologist.id);
      expect(profile.email).toBe(activePsychologist.email);
      expect(profile.roles).toContain(UserRole.PSYCHOLOGIST);
      expect(profile.status).toBe(AccountStatus.ACTIVE);

      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.PROFESSIONAL_ACCESS_VERIFIED,
          actorId: activePsychologist.id,
          actorRole: UserRole.PSYCHOLOGIST,
          outcome: AuditOutcome.SUCCESS,
        }),
      );
    });

    it("deniega acceso con 403 Forbidden a un estudiante que intenta acceder al servicio profesional (RF-PSY-01/CA-01, HU-PSY-01/CA-02)", async () => {
      await expect(service.getProfile(studentUser)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("deniega acceso con 403 Forbidden a un administrador sin rol de psicólogo (S1)", async () => {
      await expect(service.getProfile(adminUser)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("deniega acceso con 403 Forbidden a un psicólogo con cuenta suspendida (RF-PSY-01/CA-02)", async () => {
      await expect(service.getProfile(suspendedPsychologist)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("rol quitado corta sesión ya existente: si el rol fue revocado en BD, deniega con 403 Forbidden aun si la sesión previa lo tenía (S1)", async () => {
      // La base de datos ya no contiene el rol PSYCHOLOGIST para este usuario
      mockPrisma.user.findUnique.mockResolvedValue({
        id: activePsychologist.id,
        email: activePsychologist.email,
        fullName: "Ex-Psicólogo",
        status: AccountStatus.ACTIVE,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        userRoles: [
          { role: { code: UserRole.STUDENT } }, // Rol cambiado a estudiante
        ],
      });

      await expect(service.getProfile(activePsychologist)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("suspensión en BD corta sesión ya existente: si el usuario fue suspendido en BD, deniega con 403 Forbidden (S1)", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: activePsychologist.id,
        email: activePsychologist.email,
        fullName: "Psicólogo Suspendido Recientemente",
        status: AccountStatus.SUSPENDED,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        userRoles: [
          { role: { code: UserRole.PSYCHOLOGIST } },
        ],
      });

      await expect(service.getProfile(activePsychologist)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("deniega con 404 NotFound si el usuario no existe en la base de datos", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getProfile(activePsychologist)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("los mensajes de error no revelan información sensible (RF-PSY-07/CA-02)", async () => {
      try {
        await service.getProfile(studentUser);
      } catch (err: any) {
        expect(err.message).not.toContain("password");
        expect(err.message).not.toContain("hash");
        expect(err.message).not.toContain("token");
      }
    });
  });
});
