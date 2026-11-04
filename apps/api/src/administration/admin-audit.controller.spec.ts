import { describe, expect, it, vi, beforeEach } from "vitest";
import { MethodNotAllowedException } from "@nestjs/common";
import { AdminAuditController } from "./admin-audit.controller.js";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";

describe("AdminAuditController — Controlador de auditoría administrativa (CM-ADM-007 / S7 / RF-ADMIN-04, HU-ADMIN-04)", () => {
  let adminAuditServiceMock: any;
  let controller: AdminAuditController;

  const adminUser: AuthenticatedUser = {
    id: "admin-1",
    email: "admin@universidad.edu.pe",
    fullName: "Administrador General",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
  };

  const psychologistUser: AuthenticatedUser = {
    id: "psy-1",
    email: "psicologo1@universidad.edu.pe",
    fullName: "Lic. Psicólogo",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
  };

  beforeEach(() => {
    adminAuditServiceMock = {
      getAuditEvents: vi.fn(async (query: any, context: any) => ({
        items: [
          {
            id: "audit-1",
            action: "RESOURCE_ACCESSED",
            entityType: "RESOURCE",
            entityId: "res-1",
            actorId: context.user.id,
            actorRole: context.user.role,
            outcome: "SUCCESS",
            metadata: { resourceSlug: "guia-estres" },
            createdAt: "2026-11-04T10:00:00.000Z",
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      })),
    };

    controller = new AdminAuditController(adminAuditServiceMock);
  });

  describe("GET /administration/audit-events", () => {
    it("debe delegar la consulta al servicio pasando la query y el usuario admin autenticado", async () => {
      const query = { page: 1, limit: 10, action: "RESOURCE_ACCESSED" };

      const result = await controller.getAuditEvents(query, adminUser);

      expect(adminAuditServiceMock.getAuditEvents).toHaveBeenCalledWith(query, {
        user: adminUser,
      });
      expect(result.total).toBe(1);
      expect(result.items[0].id).toBe("audit-1");
    });

    it("debe delegar la consulta para usuario psicólogo autenticado", async () => {
      const query = { page: 1, limit: 20 };

      const result = await controller.getAuditEvents(query, psychologistUser);

      expect(adminAuditServiceMock.getAuditEvents).toHaveBeenCalledWith(query, {
        user: psychologistUser,
      });
      expect(result.items[0].actorId).toBe("psy-1");
    });
  });

  describe("Inmutabilidad estricta de auditoría (HU-ADMIN-04/CA-02, RNF-AUD-02)", () => {
    it("debe rechazar PUT con MethodNotAllowedException (405)", () => {
      expect(() => controller.updateAudit()).toThrow(MethodNotAllowedException);
      expect(() => controller.updateAudit()).toThrow(
        /Los registros de auditoría son inmutables/i,
      );
    });

    it("debe rechazar PATCH con MethodNotAllowedException (405)", () => {
      expect(() => controller.patchAudit()).toThrow(MethodNotAllowedException);
      expect(() => controller.patchAudit()).toThrow(
        /Los registros de auditoría son inmutables/i,
      );
    });

    it("debe rechazar DELETE con MethodNotAllowedException (405)", () => {
      expect(() => controller.deleteAudit()).toThrow(MethodNotAllowedException);
      expect(() => controller.deleteAudit()).toThrow(
        /Los registros de auditoría son inmutables/i,
      );
    });
  });
});
