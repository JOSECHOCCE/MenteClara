import type { PrismaClient } from "@prisma/client";
import type { SeedModuleId, SeedModuleResult } from "@campusmente/contracts";

/**
 * Contrato para seeders modulares por bloque arquitectónico (CM-FND-012).
 * Cada seeder debe ser idempotente y ofrecer un método acotado de reset.
 */
export interface ModuleSeeder {
  readonly moduleId: SeedModuleId;
  readonly description: string;
  seed(prisma: PrismaClient): Promise<SeedModuleResult>;
  reset(prisma: PrismaClient): Promise<{ cleared: number }>;
}
