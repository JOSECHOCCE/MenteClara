import { describe, expect, it, vi, beforeEach } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { AdminUsersController } from "../identity/admin-users.controller.js";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
  assertAdminUserExcludesSecretsAndClinicalData,
} from "@campusmente/contracts";

describe("AdminUsersController & CM-ADM-009 — Gestión de roles, revocación de sesiones y exclusión clínica (S9 / RF-ADMIN-01, RF-ADMIN-02, RF-ADMIN-06)", () => {
  let controller: AdminUsersController;
  let identityServiceMock: any;

  const adminUser: AuthenticatedUser = {
    id: "admin-uuid-1",
    email: "admin@universidad.edu.pe",
    fullName: "Administrador Central",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
  };

  beforeEach(() => {
    identityServiceMock = {
      listUsersForAdmin: vi.fn(async () => [
        {
          id: "user-1",
          email: "estudiante@unsch.edu.pe",
          fullName: "Estudiante Ejemplo",
          roles: [UserRole.STUDENT],
          status: AccountStatus.ACTIVE,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]),
      getUserForAdmin: vi.fn(async (id: string) => ({
        id,
        email: "usuario@unsch.edu.pe",
        fullName: "Usuario Detalle",
        roles: [UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })),
      updateUserRole: vi.fn(async (params: any) => {
        if (
          params.newRole === UserRole.PSYCHOLOGIST &&
          (!params.clinicalAuthorizationEvidence ||
            params.clinicalAuthorizationEvidence.trim().length < 5)
        ) {
          throw new BadRequestException(
            "La asignación del rol PSYCHOLOGIST requiere evidencia de colegiatura o autorización clínica formal (HU-ADMIN-01/CA-01, S9).",
          );
        }

        return {
          id: params.targetUserId,
          email: "psicologo@unsch.edu.pe",
          fullName: "Lic. Psicólogo",
          roles: [params.newRole],
          status: AccountStatus.ACTIVE,
        };
      }),
      updateUserStatus: vi.fn(async (params: any) => ({
        id: params.targetUserId,
        email: "estudiante@unsch.edu.pe",
        fullName: "Estudiante",
        roles: [UserRole.STUDENT],
        status: params.newStatus,
      })),
    };

    controller = new AdminUsersController(identityServiceMock);
  });

  describe("1. Consulta administrativa y aislamiento de datos clínicos (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02, S9)", () => {
    it("debe listar usuarios con datos administrativos mínimos sin datos clínicos ni secretos", async () => {
      const result = await controller.listUsers();

      expect(result.success).toBe(true);
      expect(result.users).toHaveLength(1);
      const user = result.users[0];
      expect(user.email).toBe("estudiante@unsch.edu.pe");
      expect(user.roles).toContain(UserRole.STUDENT);

      // Verificación estricta de exclusión de secretos y datos clínicos
      expect(() =>
        assertAdminUserExcludesSecretsAndClinicalData(user),
      ).not.toThrow();
    });

    it("debe consultar detalle de usuario por ID asegurando exclusión de secretos y datos clínicos", async () => {
      const result = await controller.getUserById(
        "11111111-2222-3333-4444-555555555555",
      );

      expect(result.success).toBe(true);
      expect(result.user.id).toBe("11111111-2222-3333-4444-555555555555");
      expect(identityServiceMock.getUserForAdmin).toHaveBeenCalledWith(
        "11111111-2222-3333-4444-555555555555",
      );

      expect(() =>
        assertAdminUserExcludesSecretsAndClinicalData(result.user),
      ).not.toThrow();
    });
  });

  describe("2. Asignación de roles con evidencia clínica y trazabilidad (HU-ADMIN-01/CA-01, S9)", () => {
    it("debe actualizar rol profesional cuando se provee evidencia clínica válida", async () => {
      const mockReq = { ip: "192.168.1.1", headers: {} } as any;
      const result = await controller.updateUserRole(
        "22222222-3333-4444-5555-666666666666",
        {
          role: UserRole.PSYCHOLOGIST,
          clinicalAuthorizationEvidence: "Colegiatura C.Ps.P. N° 45821",
        },
        adminUser,
        mockReq,
      );

      expect(result.success).toBe(true);
      expect(result.user.roles).toContain(UserRole.PSYCHOLOGIST);
      expect(identityServiceMock.updateUserRole).toHaveBeenCalledWith(
        expect.objectContaining({
          targetUserId: "22222222-3333-4444-5555-666666666666",
          newRole: UserRole.PSYCHOLOGIST,
          clinicalAuthorizationEvidence: "Colegiatura C.Ps.P. N° 45821",
        }),
      );
    });

    it("debe rechazar la asignación de rol profesional si falta la evidencia clínica (HU-ADMIN-01/CA-01)", async () => {
      const mockReq = { ip: "192.168.1.1", headers: {} } as any;

      await expect(
        controller.updateUserRole(
          "22222222-3333-4444-5555-666666666666",
          { role: UserRole.PSYCHOLOGIST },
          adminUser,
          mockReq,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("3. Modificación de estado de cuenta (RF-ADMIN-01/CA-02, S9)", () => {
    it("debe actualizar estado a SUSPENDED", async () => {
      const mockReq = { ip: "192.168.1.1", headers: {} } as any;
      const result = await controller.updateUserStatus(
        "33333333-4444-5555-6666-777777777777",
        { status: AccountStatus.SUSPENDED, reason: "Infracción normativa" },
        adminUser,
        mockReq,
      );

      expect(result.success).toBe(true);
      expect(result.user.status).toBe(AccountStatus.SUSPENDED);
      expect(identityServiceMock.updateUserStatus).toHaveBeenCalledWith(
        expect.objectContaining({
          targetUserId: "33333333-4444-5555-6666-777777777777",
          newStatus: AccountStatus.SUSPENDED,
          reason: "Infracción normativa",
        }),
      );
    });
  });

  describe("4. TTL vigente claramente siete días (Spec S9 / DEC-P01)", () => {
    it("GET /admin/users/qr-policy/summary expone claramente la vigencia de 7 días (10080 minutos)", () => {
      const result = controller.getQrPolicySummary();

      expect(result.success).toBe(true);
      expect(result.policy.ttlMinutes).toBe(10080);
      expect(result.policy.validityDays).toBe(7);
      expect(result.policy.formattedTtl).toBe("7 días (10080 minutos)");
      expect(result.policy.decP01Active).toBe(true);
    });
  });
});
