import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  assertSeedableDatabase,
  assertResettableDatabase,
  DatabaseSafetyError,
} from "@campusmente/config";
import { SeedModuleId, SYNTHETIC_SEED_TAG } from "@campusmente/contracts";
import {
  f0FoundationsSeeder,
  F0_BOOTSTRAP_AUDIT_ID,
  F0_SYNTHETIC_SETTINGS,
} from "../../../scripts/seeders/f0-foundations.seeder.js";
import { defaultSeedRegistry } from "../../../scripts/seeders/seed-registry.js";

describe("Infraestructura de Seeds Sintéticos y Reset Acotado (CM-FND-012)", () => {
  let prisma: PrismaClient;
  let isDbAvailable = false;
  const testDbUrl =
    process.env.DATABASE_URL ||
    "postgresql://campusmente_dev:campusmente_password@localhost:5433/campusmente_test?schema=public";

  beforeAll(async () => {
    try {
      // Validar guardias de seguridad sobre la base de pruebas
      assertSeedableDatabase(testDbUrl);
      assertResettableDatabase(testDbUrl);
      prisma = new PrismaClient({
        datasources: { db: { url: testDbUrl } },
      });
      await prisma.$connect();
      isDbAvailable = true;
    } catch {
      console.warn(
        "[seed.api.spec] PostgreSQL 5433 no disponible; omitiendo suite de seed real.",
      );
      isDbAvailable = false;
    }
  });

  afterAll(async () => {
    if (isDbAvailable && prisma) {
      await prisma.$disconnect();
    }
  });

  it("debe ejecutar el seed de F0 exitosamente e insertar los registros sintéticos esperados", async (ctx) => {
    if (!isDbAvailable) return ctx.skip();
    // Limpiar previo mediante reset acotado
    await f0FoundationsSeeder.reset(prisma);

    const result = await f0FoundationsSeeder.seed(prisma);
    expect(result.moduleId).toBe(SeedModuleId.F0_FOUNDATIONS);
    expect(result.created).toBe(F0_SYNTHETIC_SETTINGS.length + 1); // 5 settings + 1 audit
    expect(result.updated).toBe(0);

    // Verificar en la base de datos real
    const settings = await prisma.systemSetting.findMany({
      where: {
        key: { in: F0_SYNTHETIC_SETTINGS.map((s) => s.key) },
      },
    });
    expect(settings).toHaveLength(F0_SYNTHETIC_SETTINGS.length);

    // Verificar que cada setting contiene el marcador sintético obligatorio
    for (const setting of settings) {
      const val = setting.valueJson as Record<string, unknown>;
      expect(val.marker).toBe(SYNTHETIC_SEED_TAG);
    }

    // Verificar el evento de auditoría de bootstrap determinístico
    const audit = await prisma.auditEvent.findUnique({
      where: { id: F0_BOOTSTRAP_AUDIT_ID },
    });
    expect(audit).not.toBeNull();
    expect(audit?.action).toBe("SYSTEM_BOOTSTRAP_SEEDED");
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("debe ser estrictamente idempotente al ejecutarse una segunda vez sin duplicar registros", async (ctx) => {
    if (!isDbAvailable) return ctx.skip();
    // Ejecutar inmediatamente por segunda vez
    const secondResult = await f0FoundationsSeeder.seed(prisma);
    expect(secondResult.created).toBe(0);
    expect(secondResult.updated).toBe(F0_SYNTHETIC_SETTINGS.length + 1);

    // Conteo total en BD no debe incrementarse
    const count = await prisma.systemSetting.count({
      where: {
        key: { in: F0_SYNTHETIC_SETTINGS.map((s) => s.key) },
      },
    });
    expect(count).toBe(F0_SYNTHETIC_SETTINGS.length);
  });

  it("debe ejecutar reset acotado eliminando exclusivamente los registros sintéticos de F0", async (ctx) => {
    if (!isDbAvailable) return ctx.skip();
    // Insertar un setting adicional no perteneciente al seed para probar aislamiento
    const foreignKey = "custom.operational_setting_test";
    await prisma.systemSetting.upsert({
      where: { key: foreignKey },
      update: { valueJson: { keep: true } },
      create: { key: foreignKey, valueJson: { keep: true }, scope: "SYSTEM" },
    });

    const resetResult = await f0FoundationsSeeder.reset(prisma);
    expect(resetResult.cleared).toBeGreaterThanOrEqual(
      F0_SYNTHETIC_SETTINGS.length + 1,
    );

    // Los settings del seed deben haber sido eliminados
    const seededRemaining = await prisma.systemSetting.findMany({
      where: { key: { in: F0_SYNTHETIC_SETTINGS.map((s) => s.key) } },
    });
    expect(seededRemaining).toHaveLength(0);

    // El setting ajeno debe permanecer intacto (aislamiento acotado)
    const foreignSetting = await prisma.systemSetting.findUnique({
      where: { key: foreignKey },
    });
    expect(foreignSetting).not.toBeNull();

    // Limpiar el setting ajeno de prueba
    await prisma.systemSetting.delete({ where: { key: foreignKey } });
  });

  it("debe ejecutar el orquestador defaultSeedRegistry con reporte consolidado", async (ctx) => {
    if (!isDbAvailable) return ctx.skip();
    const report = await defaultSeedRegistry.runAll(prisma, {
      databaseName: "campusmente_test",
      resetFirst: true,
    });

    expect(report.success).toBe(true);
    expect(report.isReset).toBe(true);
    expect(report.databaseName).toBe("campusmente_test");
    expect(report.totalCreated).toBe(F0_SYNTHETIC_SETTINGS.length + 1);
    expect(report.modules).toHaveLength(1);
    expect(report.modules[0].moduleId).toBe(SeedModuleId.F0_FOUNDATIONS);
  });

  it("debe rechazar la operación de reset si la base de datos no es demo ni test (RNF-PRI-08)", () => {
    const devDbUrl =
      "postgresql://campusmente_dev:password@localhost:5433/campusmente_db?schema=public";

    expect(() => {
      assertResettableDatabase(devDbUrl);
    }).toThrowError(DatabaseSafetyError);
  });

  it("debe rechazar terminantemente seed o reset si NODE_ENV es production", () => {
    expect(() => {
      assertSeedableDatabase(testDbUrl, { nodeEnv: "production" });
    }).toThrowError(DatabaseSafetyError);

    expect(() => {
      assertResettableDatabase(testDbUrl, { nodeEnv: "production" });
    }).toThrowError(DatabaseSafetyError);
  });

  it("debe rechazar terminantemente seed o reset ante URLs de producción", () => {
    const prodDbUrl =
      "postgresql://prod_admin:secret@db.prod.campusmente.pe/production_db";

    expect(() => {
      assertSeedableDatabase(prodDbUrl, { nodeEnv: "development" });
    }).toThrowError(DatabaseSafetyError);

    expect(() => {
      assertResettableDatabase(prodDbUrl, { nodeEnv: "development" });
    }).toThrowError(DatabaseSafetyError);
  });
});
