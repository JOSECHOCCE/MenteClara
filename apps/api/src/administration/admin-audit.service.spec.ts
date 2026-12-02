import { describe, expect, it, beforeEach, vi } from "vitest";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { AdminAuditService } from "./admin-audit.service.js";
import { AuditImmutabilityError } from "../common/audit/audit.service.js";
import {
  UserRole,
  type AuthenticatedUser,
  assertAdminAuditEventExcludesSecretsAndClinicalBody,
} from "@campusmente/contracts";

describe("AdminAuditService — Auditoría con minimización y salida sin secretos (CM-ADM-007 / S7 / RF-ADMIN-04, HU-ADMIN-04)", () => {
  let service: AdminAuditService;
  let inMemoryEvents: any[];
  let prismaMock: any;

  const adminUser: AuthenticatedUser = {
    id: "admin-1",
    email: "admin@universidad.edu.pe",
    fullName: "Administrador Central",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
  };

  const psychologistUser: AuthenticatedUser = {
    id: "psy-1",
    email: "psicologo1@universidad.edu.pe",
    fullName: "Lic. Psicólogo Uno",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
  };

  beforeEach(() => {
    inMemoryEvents = [];

    prismaMock = {
      auditEvent: {
        findMany: vi.fn(async ({ where, skip = 0, take = 20 }: any = {}) => {
          let filtered = [...inMemoryEvents];
          if (where?.action) {
            filtered = filtered.filter((e) => e.action === where.action);
          }
          if (where?.entityType) {
            filtered = filtered.filter(
              (e) => e.entityType === where.entityType,
            );
          }
          if (where?.actorId) {
            filtered = filtered.filter((e) => e.actorId === where.actorId);
          }
          if (where?.createdAt?.gte) {
            filtered = filtered.filter(
              (e) => e.createdAt >= where.createdAt.gte,
            );
          }
          if (where?.createdAt?.lte) {
            filtered = filtered.filter(
              (e) => e.createdAt <= where.createdAt.lte,
            );
          }
          return filtered.slice(skip, skip + take);
        }),
        count: vi.fn(async ({ where }: any = {}) => {
          let filtered = [...inMemoryEvents];
          if (where?.action) {
            filtered = filtered.filter((e) => e.action === where.action);
          }
          if (where?.entityType) {
            filtered = filtered.filter(
              (e) => e.entityType === where.entityType,
            );
          }
          if (where?.actorId) {
            filtered = filtered.filter((e) => e.actorId === where.actorId);
          }
          if (where?.createdAt?.gte) {
            filtered = filtered.filter(
              (e) => e.createdAt >= where.createdAt.gte,
            );
          }
          if (where?.createdAt?.lte) {
            filtered = filtered.filter(
              (e) => e.createdAt <= where.createdAt.lte,
            );
          }
          return filtered.length;
        }),
      },
    };

    service = new AdminAuditService(prismaMock);
  });

  describe("1. Consulta paginada y filtrado autorizado (RF-ADMIN-04, HU-ADMIN-04)", () => {
    it("debe retornar eventos de auditoría paginados con total y páginas", async () => {
      for (let i = 1; i <= 25; i++) {
        inMemoryEvents.push({
          id: `audit-${i}`,
          action: "RESOURCE_ACCESSED",
          entityType: "RESOURCE",
          entityId: `res-${i}`,
          actorId: `user-${i}`,
          actorRole: "STUDENT",
          outcome: "SUCCESS",
          metadata: { resourceSlug: `recurso-${i}` },
          createdAt: new Date(
            `2026-11-02T10:${String(i).padStart(2, "0")}:00.000Z`,
          ),
        });
      }

      const result = await service.getAuditEvents(
        { page: 2, limit: 10 },
        { user: adminUser },
      );

      expect(result.total).toBe(25);
      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(result.totalPages).toBe(3);
      expect(result.items).toHaveLength(10);
      expect(result.items[0].id).toBe("audit-11");
    });

    it("debe rechazar consultas con filtros no autorizados o fuera de catálogo (S7)", async () => {
      await expect(
        service.getAuditEvents({ forbiddenParam: "hack" }, { user: adminUser }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("2. Admin no ve cuerpo de ficha ni datos clínicos (S7 / RF-ADMIN-04/CA-02, HU-ADMIN-04/CA-01)", () => {
    it("debe sanitizar los eventos de fichas eliminando temas, preocupaciones, notas y respuestas clínicas", async () => {
      inMemoryEvents.push({
        id: "audit-sheet-1",
        action: "PREPARATION_SHEET_CREATED",
        entityType: "PREPARATION_SHEET",
        entityId: "sheet-999",
        actorId: "student-1",
        actorRole: "STUDENT",
        outcome: "SUCCESS",
        metadata: {
          sheetId: "sheet-999",
          status: "DRAFT_SAVED",
          topics: ["ansiedad ante exámenes", "fobia social"],
          concerns: "Siento mucha angustia al entrar al aula",
          clinicalNotes: "Estudiante refiere sintomatología ansiosa",
          answers: [3, 2, 3],
          phq9: { score: 18 },
        },
        createdAt: new Date("2026-11-03T10:00:00.000Z"),
      });

      const result = await service.getAuditEvents({}, { user: adminUser });

      expect(result.items).toHaveLength(1);
      const item = result.items[0];

      // Verificación de datos operativos
      expect(item.id).toBe("audit-sheet-1");
      expect(item.action).toBe("PREPARATION_SHEET_CREATED");
      expect(item.metadata?.sheetId).toBe("sheet-999");
      expect(item.metadata?.status).toBe("DRAFT_SAVED");

      // Regla S7: Admin NO ve cuerpo de ficha ni respuestas clínicas
      expect(item.metadata?.topics).toBeUndefined();
      expect(item.metadata?.concerns).toBeUndefined();
      expect(item.metadata?.clinicalNotes).toBeUndefined();
      expect(item.metadata?.answers).toBeUndefined();
      expect(item.metadata?.phq9).toBeUndefined();

      expect(() =>
        assertAdminAuditEventExcludesSecretsAndClinicalBody(item),
      ).not.toThrow();
    });
  });

  describe("3. Salida sin secretos (S7 / RNF-SEC-01)", () => {
    it("debe eliminar tokens, hashes de contraseña, secrets, jwt y credenciales de la respuesta", async () => {
      inMemoryEvents.push({
        id: "audit-auth-1",
        action: "AUTH_LOGIN_SUCCESS",
        entityType: "SESSION",
        entityId: "sess-123",
        actorId: "admin-1",
        actorRole: "ADMIN",
        outcome: "SUCCESS",
        metadata: {
          requestId: "req-123",
          ipHash: "hash-ip-456",
          token: "jwt_token_secret_value",
          passwordHash: "$2b$10$hashedPasswordHere",
          apiKey: "secret_api_key",
          jwt: "bearer_xyz",
          salt: "salt_value",
        },
        createdAt: new Date("2026-11-03T11:00:00.000Z"),
      });

      const result = await service.getAuditEvents({}, { user: adminUser });

      const item = result.items[0];
      expect(item.metadata?.requestId).toBe("req-123");
      expect(item.metadata?.ipHash).toBe("hash-ip-456");

      // Regla S7: Salida SIN secretos
      expect(item.metadata?.token).toBeUndefined();
      expect(item.metadata?.passwordHash).toBeUndefined();
      expect(item.metadata?.apiKey).toBeUndefined();
      expect(item.metadata?.jwt).toBeUndefined();
      expect(item.metadata?.salt).toBeUndefined();

      expect(() =>
        assertAdminAuditEventExcludesSecretsAndClinicalBody(item),
      ).not.toThrow();
    });
  });

  describe("4. Query ajena no filtra identidad excesiva (S7 / RF-ADMIN-04)", () => {
    it("debe impedir que un psicólogo filtre por el actorId de otro profesional", async () => {
      await expect(
        service.getAuditEvents(
          { actorId: "other-psychologist-uuid" },
          { user: psychologistUser },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it("debe forzar el actorId del psicólogo autenticado cuando no especifica actorId", async () => {
      inMemoryEvents.push(
        {
          id: "audit-psy-1",
          action: "QR_PASS_ATTENDED",
          entityType: "QR_PASS",
          actorId: "psy-1",
          actorRole: "PSYCHOLOGIST",
          outcome: "SUCCESS",
          metadata: { passId: "pass-1" },
          createdAt: new Date(),
        },
        {
          id: "audit-psy-2",
          action: "QR_PASS_ATTENDED",
          entityType: "QR_PASS",
          actorId: "psy-2",
          actorRole: "PSYCHOLOGIST",
          outcome: "SUCCESS",
          metadata: { passId: "pass-2" },
          createdAt: new Date(),
        },
      );

      const result = await service.getAuditEvents(
        {},
        { user: psychologistUser },
      );

      // Solo recibe sus propios registros ("psy-1")
      expect(result.items).toHaveLength(1);
      expect(result.items[0].actorId).toBe("psy-1");
    });
  });

  describe("5. Inmutabilidad de registros (HU-ADMIN-04/CA-02, RNF-AUD-02)", () => {
    it("debe lanzar AuditImmutabilityError ante intento de update", () => {
      expect(() => service.update("audit-1", { action: "MODIFIED" })).toThrow(
        AuditImmutabilityError,
      );
    });

    it("debe lanzar AuditImmutabilityError ante intento de delete", () => {
      expect(() => service.delete("audit-1")).toThrow(AuditImmutabilityError);
    });
  });
});
