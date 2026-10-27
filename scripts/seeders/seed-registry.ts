import type { PrismaClient } from "@prisma/client";
import {
  type SeedExecutionReport,
  type SeedModuleResult,
} from "@campusmente/contracts";
import type { ModuleSeeder } from "./seed-types.js";
import { f0FoundationsSeeder } from "./f0-foundations.seeder.js";
import { identitySeeder } from "./identity.seeder.js";
import { contentSeeder } from "./content.seeder.js";

/**
 * Registro central de seeders por bloque arquitectónico (CM-FND-012).
 * Permite registrar nuevos seeders a medida que se migran nuevos módulos (F1, F2, etc.)
 * y ejecutar seeds y resets acotados de forma orquestada.
 */
export class SeedRegistry {
  private readonly seeders = new Map<string, ModuleSeeder>();

  constructor() {
    // Registrar módulos fundacional, identidad y contenidos (F2/F6)
    this.register(f0FoundationsSeeder);
    this.register(identitySeeder);
    this.register(contentSeeder);
  }

  register(seeder: ModuleSeeder): void {
    this.seeders.set(seeder.moduleId, seeder);
  }

  getRegisteredModules(): string[] {
    return Array.from(this.seeders.keys());
  }

  /**
   * Ejecuta el reset acotado para los módulos registrados (en orden inverso de dependencias)
   */
  async resetAll(
    prisma: PrismaClient,
    targetModule?: string,
  ): Promise<{ totalCleared: number; perModule: Record<string, number> }> {
    let totalCleared = 0;
    const perModule: Record<string, number> = {};

    const modulesToReset = targetModule
      ? [this.seeders.get(targetModule)].filter(Boolean)
      : Array.from(this.seeders.values()).reverse();

    for (const seeder of modulesToReset) {
      if (!seeder) continue;
      const result = await seeder.reset(prisma);
      totalCleared += result.cleared;
      perModule[seeder.moduleId] = result.cleared;
    }

    return { totalCleared, perModule };
  }

  /**
   * Ejecuta los seeds de los módulos registrados
   */
  async runAll(
    prisma: PrismaClient,
    options: {
      databaseName?: string;
      resetFirst?: boolean;
      targetModule?: string;
    } = {},
  ): Promise<SeedExecutionReport> {
    const startTime = Date.now();
    const isReset = options.resetFirst ?? false;

    // Reset acotado si fue solicitado
    if (isReset) {
      await this.resetAll(prisma, options.targetModule);
    }

    const moduleResults: SeedModuleResult[] = [];
    let totalCreated = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;

    const modulesToSeed = options.targetModule
      ? [this.seeders.get(options.targetModule)].filter(Boolean)
      : Array.from(this.seeders.values());

    for (const seeder of modulesToSeed) {
      if (!seeder) continue;
      const res = await seeder.seed(prisma);
      moduleResults.push(res);
      totalCreated += res.created;
      totalUpdated += res.updated;
      totalSkipped += res.skipped;
    }

    const durationMs = Date.now() - startTime;

    return {
      success: true,
      timestamp: new Date().toISOString(),
      databaseName: options.databaseName || "unknown",
      isReset,
      modules: moduleResults,
      totalCreated,
      totalUpdated,
      totalSkipped,
      durationMs,
    };
  }
}

export const defaultSeedRegistry = new SeedRegistry();
