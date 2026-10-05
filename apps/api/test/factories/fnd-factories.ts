import { PrismaService } from "../../src/infrastructure/prisma/prisma.service.js";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";

/**
 * Factory sintética para crear registros de AuditEvent en entorno de pruebas.
 * Todos los registros utilizan prefijo TEST_ para trazabilidad y aislamiento.
 */
export async function createSyntheticAuditEvent(
  prisma: PrismaService,
  overrides?: Partial<Prisma.AuditEventCreateInput>,
) {
  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;

  return prisma.auditEvent.create({
    data: {
      action: overrides?.action || `TEST_ACTION_${uniqueSuffix}`,
      entityType: overrides?.entityType || "TEST_ENTITY",
      entityId: overrides?.entityId || randomUUID(),
      actorId: overrides?.actorId || randomUUID(),
      actorRole: overrides?.actorRole || "STUDENT",
      outcome: overrides?.outcome || "SUCCESS",
      ipHash: overrides?.ipHash || "test-ip-hash-sha256",
      metadata: overrides?.metadata ?? {
        testId: uniqueSuffix,
        isSynthetic: true,
        environment: "test",
      },
    },
  });
}

/**
 * Factory sintética para crear registros de SystemSetting en entorno de pruebas.
 */
export async function createSyntheticSystemSetting(
  prisma: PrismaService,
  overrides?: Partial<Prisma.SystemSettingCreateInput>,
) {
  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;

  return prisma.systemSetting.create({
    data: {
      key: overrides?.key || `TEST_SETTING_${uniqueSuffix}`,
      valueJson: overrides?.valueJson ?? {
        featureFlagEnabled: true,
        maxAttempts: 3,
        synthetic: true,
      },
      scope: overrides?.scope || "SYSTEM",
      isSensitive: overrides?.isSensitive ?? false,
    },
  });
}
