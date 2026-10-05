import { assertTestDatabase } from "@campusmente/config";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";

// Garantizar que DATABASE_URL por defecto apunte a la base de pruebas campusmente_test
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL =
    "postgresql://campusmente_dev:campusmente_password@localhost:5433/campusmente_test?schema=public";
}

// Validar que la base de datos sea estrictamente de pruebas antes de cualquier ejecución
assertTestDatabase(process.env.DATABASE_URL);

/**
 * Limpieza segura de datos sintéticos en la base de datos de pruebas.
 * Valida obligatoriamente el guardia de base de datos antes de borrar registros.
 */
export async function cleanTestDatabase(prisma: PrismaService) {
  assertTestDatabase(process.env.DATABASE_URL);

  const deletedAudit = await prisma.auditEvent.deleteMany({
    where: { action: { startsWith: "TEST_" } },
  });

  const deletedSettings = await prisma.systemSetting.deleteMany({
    where: { key: { startsWith: "TEST_" } },
  });

  return {
    deletedAuditEvents: deletedAudit.count,
    deletedSystemSettings: deletedSettings.count,
  };
}
