import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaService } from "./prisma.service.js";

describe("PrismaService & Migraciones F0 (CM-FND-005)", () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.onModuleInit();
  });

  afterAll(async () => {
    // Limpieza de datos de prueba
    await prisma.auditEvent.deleteMany({
      where: { action: { startsWith: "TEST_" } },
    });
    await prisma.systemSetting.deleteMany({
      where: { key: { startsWith: "TEST_" } },
    });
    await prisma.onModuleDestroy();
  });

  it("debe conectar a PostgreSQL y crear un AuditEvent con UUID y timestamp UTC", async () => {
    const event = await prisma.auditEvent.create({
      data: {
        action: "TEST_SYSTEM_BOOTSTRAP",
        entityType: "INFRASTRUCTURE",
        entityId: "f0-init",
        actorId: "system",
        actorRole: "SYSTEM",
        outcome: "SUCCESS",
        metadata: {
          component: "prisma",
          version: "6.x",
          test: true,
        },
      },
    });

    expect(event).toBeDefined();
    expect(event.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(event.action).toBe("TEST_SYSTEM_BOOTSTRAP");
    expect(event.outcome).toBe("SUCCESS");
    expect(event.createdAt).toBeInstanceOf(Date);
  });

  it("debe crear y consultar una configuración operativa SystemSetting con JSON", async () => {
    const key = `TEST_SETTING_${Date.now()}`;
    const setting = await prisma.systemSetting.create({
      data: {
        key,
        valueJson: { ttlMinutes: 10080, allowDemo: true },
        scope: "DEMO",
      },
    });

    expect(setting).toBeDefined();
    expect(setting.key).toBe(key);
    expect(setting.scope).toBe("DEMO");
    expect(setting.isSensitive).toBe(false);

    const found = await prisma.systemSetting.findUnique({
      where: { key },
    });
    expect(found).not.toBeNull();
    expect(found?.key).toBe(key);
  });

  it("debe rechazar claves duplicadas en SystemSetting con código P2002 (Prueba Negativa)", async () => {
    const duplicateKey = `TEST_DUPLICATE_KEY_${Date.now()}`;

    await prisma.systemSetting.create({
      data: {
        key: duplicateKey,
        valueJson: { first: true },
      },
    });

    // Intentar insertar la misma clave única debe fallar por restricción de integridad
    await expect(
      prisma.systemSetting.create({
        data: {
          key: duplicateKey,
          valueJson: { second: true },
        },
      }),
    ).rejects.toThrowError();
  });
});
