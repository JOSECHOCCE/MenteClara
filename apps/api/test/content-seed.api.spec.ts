import { describe, it, expect } from "vitest";
import {
  SeedModuleId,
  SYNTHETIC_SEED_TAG,
  ContentCategory,
  ContentResourceType,
  ContentVersionStatus,
} from "@campusmente/contracts";
import {
  contentSeeder,
  SYNTHETIC_CONTENT_CATALOG,
  F2_CONTENT_AUDIT_ID,
} from "../../../scripts/seeders/content.seeder.js";
import { defaultSeedRegistry } from "../../../scripts/seeders/seed-registry.js";

describe("Content Catalog Modular Seeder (CM-CNT-008 / RNF-PRI-08, DOC-09 §10)", () => {
  describe("Definición y Contratos del Catálogo Sintético", () => {
    it("debe estar registrado bajo SeedModuleId.F6_CONTENT en el registro central", () => {
      expect(contentSeeder.moduleId).toBe(SeedModuleId.F6_CONTENT);
      expect(contentSeeder.description).toContain(
        "Catálogo psicoeducativo demo",
      );
      expect(defaultSeedRegistry.getRegisteredModules()).toContain(
        SeedModuleId.F6_CONTENT,
      );
    });

    it("todos los elementos del catálogo sintético deben contener el marcador SYNTHETIC_SEED_TAG en su título", () => {
      expect(SYNTHETIC_CONTENT_CATALOG.length).toBeGreaterThanOrEqual(6);

      for (const item of SYNTHETIC_CONTENT_CATALOG) {
        expect(item.title).toContain(SYNTHETIC_SEED_TAG);
        expect(item.slug).toBeTruthy();
        expect(item.bodyMarkdown).toBeTruthy();
        expect(item.sourceReference).toBeTruthy();
      }
    });

    it("debe incluir cobertura temática integral con fuentes clínicas formales (MINSA, OMS, OPS)", () => {
      const categories = SYNTHETIC_CONTENT_CATALOG.map((c) => c.category);
      expect(categories).toContain(ContentCategory.ANXIETY);
      expect(categories).toContain(ContentCategory.STRESS);
      expect(categories).toContain(ContentCategory.SLEEP);
      expect(categories).toContain(ContentCategory.DEPRESSION_INFO);
      expect(categories).toContain(ContentCategory.FIRST_VISIT);
      expect(categories).toContain(ContentCategory.CRISIS);

      const types = SYNTHETIC_CONTENT_CATALOG.map((c) => c.resourceType);
      expect(types).toContain(ContentResourceType.ARTICLE);
      expect(types).toContain(ContentResourceType.EXERCISE);
      expect(types).toContain(ContentResourceType.FAQ);
      expect(types).toContain(ContentResourceType.CRISIS_GUIDANCE);

      // Toda fuente debe referenciar entidades clínicas u oficiales reconocidas
      const published = SYNTHETIC_CONTENT_CATALOG.filter(
        (c) => c.status === ContentVersionStatus.PUBLISHED,
      );
      for (const item of published) {
        const src = item.sourceReference.toUpperCase();
        const hasReputableSource =
          src.includes("MINSA") ||
          src.includes("OMS") ||
          src.includes("OPS") ||
          src.includes("UNSCH");
        expect(hasReputableSource).toBe(true);
      }
    });

    it("debe incluir al menos un borrador no publicado para demostrar aislamiento clínico", () => {
      const draft = SYNTHETIC_CONTENT_CATALOG.find(
        (c) => c.status === ContentVersionStatus.DRAFT,
      );
      expect(draft).toBeDefined();
      expect(draft?.slug).toBe("borrador-estrategias-procrastinacion-demo");
    });
  });

  describe("Comportamiento de Ejecución Idempotente y Reset Acotado", () => {
    it("debe sembrar recursos, versiones y auditoría en la primera ejecución", async () => {
      const inMemoryResources = new Map<string, any>();
      const inMemoryVersions = new Map<string, any>();
      const inMemoryAudits = new Map<string, any>();

      const mockPrisma: any = {
        user: {
          findFirst: async () => ({ id: "mock-author-uuid-123" }),
        },
        contentResource: {
          findUnique: async ({ where }: any) => {
            if (where.slug) return inMemoryResources.get(where.slug) || null;
            return null;
          },
          create: async ({ data }: any) => {
            const res = { id: `res-${inMemoryResources.size + 1}`, ...data };
            inMemoryResources.set(data.slug, res);
            return res;
          },
          update: async ({ where, data }: any) => {
            let res = null;
            if (where.id) {
              res = Array.from(inMemoryResources.values()).find(
                (r) => r.id === where.id,
              );
            }
            if (res) Object.assign(res, data);
            return res;
          },
        },
        contentVersion: {
          findUnique: async ({ where }: any) => {
            const composite = where.contentResourceId_versionNumber;
            const key = `${composite.contentResourceId}-${composite.versionNumber}`;
            return inMemoryVersions.get(key) || null;
          },
          create: async ({ data }: any) => {
            const key = `${data.contentResourceId}-${data.versionNumber}`;
            const ver = { id: `ver-${inMemoryVersions.size + 1}`, ...data };
            inMemoryVersions.set(key, ver);
            return ver;
          },
          update: async ({ where, data }: any) => {
            const ver = inMemoryVersions.get(where.id);
            if (ver) Object.assign(ver, data);
            return ver;
          },
        },
        auditEvent: {
          findUnique: async ({ where }: any) => {
            return inMemoryAudits.get(where.id) || null;
          },
          create: async ({ data }: any) => {
            inMemoryAudits.set(data.id, data);
            return data;
          },
        },
      };

      const result = await contentSeeder.seed(mockPrisma);
      expect(result.moduleId).toBe(SeedModuleId.F6_CONTENT);
      expect(result.created).toBeGreaterThanOrEqual(
        SYNTHETIC_CONTENT_CATALOG.length * 2 + 1,
      );
      expect(result.updated).toBe(0);

      // Verificar que el evento de auditoría tiene el ID determinístico F2_CONTENT_AUDIT_ID
      const audit = inMemoryAudits.get(F2_CONTENT_AUDIT_ID);
      expect(audit).toBeDefined();
      expect(audit.action).toBe("CONTENT_BOOTSTRAP_SEEDED");
      expect(audit.metadata.marker).toBe(SYNTHETIC_SEED_TAG);
    });

    it("debe ser estrictamente idempotente sin duplicar registros en re-ejecuciones", async () => {
      const inMemoryResources = new Map<string, any>();
      const inMemoryVersions = new Map<string, any>();
      const inMemoryAudits = new Map<string, any>();

      const mockPrisma: any = {
        user: {
          findFirst: async () => ({ id: "mock-author-uuid-123" }),
        },
        contentResource: {
          findUnique: async ({ where }: any) => {
            if (where.slug) return inMemoryResources.get(where.slug) || null;
            return null;
          },
          create: async ({ data }: any) => {
            const res = { id: `res-${inMemoryResources.size + 1}`, ...data };
            inMemoryResources.set(data.slug, res);
            return res;
          },
          update: async ({ where, data }: any) => {
            let res = null;
            if (where.id) {
              res = Array.from(inMemoryResources.values()).find(
                (r) => r.id === where.id,
              );
            }
            if (res) Object.assign(res, data);
            return res;
          },
        },
        contentVersion: {
          findUnique: async ({ where }: any) => {
            const composite = where.contentResourceId_versionNumber;
            const key = `${composite.contentResourceId}-${composite.versionNumber}`;
            return inMemoryVersions.get(key) || null;
          },
          create: async ({ data }: any) => {
            const key = `${data.contentResourceId}-${data.versionNumber}`;
            const ver = { id: `ver-${inMemoryVersions.size + 1}`, ...data };
            inMemoryVersions.set(key, ver);
            return ver;
          },
          update: async ({ where, data }: any) => {
            let ver = null;
            for (const v of inMemoryVersions.values()) {
              if (v.id === where.id) {
                ver = v;
                break;
              }
            }
            if (ver) Object.assign(ver, data);
            return ver;
          },
        },
        auditEvent: {
          findUnique: async ({ where }: any) => {
            return inMemoryAudits.get(where.id) || null;
          },
          create: async ({ data }: any) => {
            inMemoryAudits.set(data.id, data);
            return data;
          },
        },
      };

      // Primera ejecución
      await contentSeeder.seed(mockPrisma);

      // Segunda ejecución
      const secondResult = await contentSeeder.seed(mockPrisma);
      expect(secondResult.created).toBe(0);
      expect(secondResult.updated).toBe(SYNTHETIC_CONTENT_CATALOG.length * 2);
    });

    it("debe ejecutar el reset acotado limpiando únicamente los recursos y versiones sintéticos", async () => {
      let versionsDeleted = false;
      let resourcesDeleted = false;
      let auditDeleted = false;

      const mockPrisma: any = {
        contentResource: {
          findMany: async () => [{ id: "res-uuid-1" }, { id: "res-uuid-2" }],
          deleteMany: async () => {
            resourcesDeleted = true;
            return { count: 2 };
          },
        },
        contentVersion: {
          deleteMany: async () => {
            versionsDeleted = true;
            return { count: 2 };
          },
        },
        auditEvent: {
          delete: async () => {
            auditDeleted = true;
            return { id: F2_CONTENT_AUDIT_ID };
          },
        },
      };

      const resetResult = await contentSeeder.reset(mockPrisma);
      expect(versionsDeleted).toBe(true);
      expect(resourcesDeleted).toBe(true);
      expect(auditDeleted).toBe(true);
      expect(resetResult.cleared).toBe(5); // 2 vers + 2 res + 1 audit
    });
  });
});
