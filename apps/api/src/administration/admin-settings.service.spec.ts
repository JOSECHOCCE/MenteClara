import { describe, expect, it, beforeEach, vi } from "vitest";
import { BadRequestException, ConflictException } from "@nestjs/common";
import { AdminSettingsService } from "./admin-settings.service.js";
import {
  UserRole,
  type AuthenticatedUser,
  DEFAULT_QR_TTL_MINUTES,
} from "@campusmente/contracts";

describe("AdminSettingsService — Gestión de configuración no clínica y TTL QR (CM-ADM-008 / S8 / RF-ADMIN-02, RF-ADMIN-06, DEC-P01)", () => {
  let service: AdminSettingsService;
  let inMemorySettings: Map<string, any>;
  let prismaMock: any;
  let auditServiceMock: any;

  const adminUser: AuthenticatedUser = {
    id: "admin-uuid-1",
    email: "admin@universidad.edu.pe",
    fullName: "Administrador Central",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
  };

  beforeEach(() => {
    inMemorySettings = new Map();

    prismaMock = {
      systemSetting: {
        findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
          return inMemorySettings.get(where.key) || null;
        }),
        upsert: vi.fn(
          async ({
            where,
            update,
            create,
          }: {
            where: { key: string };
            update: any;
            create: any;
          }) => {
            const existing = inMemorySettings.get(where.key);
            const now = new Date();
            if (existing) {
              const updated = {
                ...existing,
                valueJson: update.valueJson,
                updatedBy: update.updatedBy,
                updatedAt: now,
              };
              inMemorySettings.set(where.key, updated);
              return updated;
            } else {
              const created = {
                id: "setting-uuid-1",
                key: create.key,
                valueJson: create.valueJson,
                scope: create.scope || "SYSTEM",
                isSensitive: false,
                updatedBy: create.updatedBy,
                updatedAt: now,
              };
              inMemorySettings.set(where.key, created);
              return created;
            }
          },
        ),
      },
    };

    auditServiceMock = {
      record: vi.fn(async (payload: any) => ({ id: "audit-1", ...payload })),
    };

    service = new AdminSettingsService(prismaMock, auditServiceMock);
  });

  describe("1. Consulta de configuración operativa (GET /admin/settings/:key)", () => {
    it("debe retornar valor por defecto con revisión 1 si la clave no existe en base de datos", async () => {
      const setting = await service.getSetting("qr.ttl_minutes");

      expect(setting.key).toBe("qr.ttl_minutes");
      expect(setting.value).toEqual({ ttlMinutes: DEFAULT_QR_TTL_MINUTES });
      expect(setting.revision).toBe(1);
      expect(setting.scope).toBe("SYSTEM");
    });

    it("debe retornar configuración almacenada si existe en base de datos", async () => {
      inMemorySettings.set("qr.ttl_minutes", {
        id: "setting-1",
        key: "qr.ttl_minutes",
        valueJson: { value: { ttlMinutes: 10080 }, revision: 3 },
        scope: "SYSTEM",
        isSensitive: false,
        updatedAt: new Date("2026-11-04T10:00:00.000Z"),
        updatedBy: "admin-uuid-1",
      });

      const setting = await service.getSetting("qr.ttl_minutes");

      expect(setting.key).toBe("qr.ttl_minutes");
      expect(setting.value).toEqual({ ttlMinutes: 10080 });
      expect(setting.revision).toBe(3);
      expect(setting.updatedBy).toBe("admin-uuid-1");
    });

    it("debe rechazar claves de configuración prohibidas o clínicas con BadRequestException (RF-ADMIN-02/CA-01, HU-ADMIN-02/CA-02)", async () => {
      await expect(service.getSetting("phq9_threshold")).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getSetting("crisis_contacts")).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getSetting("clinical_rules")).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getSetting("jwt_secret")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("debe rechazar claves fuera de catálogo", async () => {
      await expect(
        service.getSetting("clave_inexistente_random"),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("2. Actualización de configuración con CAS y auditoría (PUT /admin/settings/:key)", () => {
    it("debe actualizar configuración con éxito cuando coincide expectedRevision e incrementar revisión", async () => {
      const result = await service.updateSetting(
        "qr.ttl_minutes",
        {
          expectedRevision: 1,
          value: { ttlMinutes: 10080 },
        },
        { user: adminUser },
      );

      expect(result.key).toBe("qr.ttl_minutes");
      expect(result.revision).toBe(2);
      expect(result.value).toEqual({ ttlMinutes: 10080 });

      // Verificación de registro de auditoría (RF-ADMIN-02/CA-02)
      expect(auditServiceMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CONFIG_UPDATED",
          entityType: "SYSTEM_SETTING",
          entityId: "qr.ttl_minutes",
          actorId: "admin-uuid-1",
          outcome: "SUCCESS",
          metadata: expect.objectContaining({
            previousRevision: 1,
            newRevision: 2,
          }),
        }),
      );
    });

    it("debe rechazar la actualización con ConflictException (409) si expectedRevision no coincide con la revisión actual (CAS)", async () => {
      inMemorySettings.set("qr.ttl_minutes", {
        id: "setting-1",
        key: "qr.ttl_minutes",
        valueJson: { value: { ttlMinutes: 10080 }, revision: 4 },
        scope: "SYSTEM",
        isSensitive: false,
        updatedAt: new Date(),
        updatedBy: "admin-uuid-1",
      });

      await expect(
        service.updateSetting(
          "qr.ttl_minutes",
          {
            expectedRevision: 2, // Desactualizado (actual es 4)
            value: { ttlMinutes: 10080 },
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe("3. Compuerta DEC-P01 y Regla S8 para TTL de Pases QR", () => {
    it("debe rechazar cambio de TTL a un valor distinto de 10080 sin explicitScopeDecision (Spec S8 / DEC-P01)", async () => {
      await expect(
        service.updateSetting(
          "qr.ttl_minutes",
          {
            expectedRevision: 1,
            value: { ttlMinutes: 1440 }, // 1 día en vez de 7
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.updateSetting(
          "qr.ttl_minutes",
          {
            expectedRevision: 1,
            value: { ttlMinutes: 1440 },
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(
        /TTL distinto de 10080 minutos \(7 días\) no aplica sin decisión de alcance explícita/i,
      );
    });

    it("debe permitir cambio de TTL a valor distinto de 10080 cuando se aporta explicitScopeDecision (DEC-P01)", async () => {
      const result = await service.updateSetting(
        "qr.ttl_minutes",
        {
          expectedRevision: 1,
          value: { ttlMinutes: 2880 }, // 2 días
          explicitScopeDecision:
            "DEC-P01: Aprobado por Comité Directivo para piloto piloto-fase-1",
        },
        { user: adminUser },
      );

      expect(result.key).toBe("qr.ttl_minutes");
      expect(result.revision).toBe(2);
      expect(result.value).toEqual({ ttlMinutes: 2880 });

      // Verificación de auditoría con la decisión
      expect(auditServiceMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({
            explicitScopeDecision:
              "DEC-P01: Aprobado por Comité Directivo para piloto piloto-fase-1",
          }),
        }),
      );
    });
  });

  describe("4. No reactivación de pases viejos y prohibición clínica (RF-ADMIN-06/CA-02, Spec S8)", () => {
    it("garantiza que la actualización de la configuración no muta ni reactiva pases viejos (RF-ADMIN-06/CA-02)", async () => {
      const result = await service.updateSetting(
        "qr.ttl_minutes",
        {
          expectedRevision: 1,
          value: { ttlMinutes: 10080 },
        },
        { user: adminUser },
      );

      expect(result.key).toBe("qr.ttl_minutes");
      // Se garantiza que no se realizaron llamadas de actualización a la tabla qr_passes
    });

    it("rechaza payloads con datos clínicos o secretos técnicos", async () => {
      await expect(
        service.updateSetting(
          "qr.ttl_minutes",
          {
            expectedRevision: 1,
            value: { ttlMinutes: 10080, clinical_notes: "dato privado" },
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.updateSetting(
          "qr.ttl_minutes",
          {
            expectedRevision: 1,
            value: { ttlMinutes: 10080, jwtToken: "secreto" },
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
