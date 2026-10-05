import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";
import { PrismaClient } from "@prisma/client";
import {
  assertSeedableDatabase,
  assertResettableDatabase,
} from "@campusmente/config";
import { defaultSeedRegistry } from "./seeders/seed-registry.js";

// Cargar variables de entorno desde .env local o raíz si existe
loadDotenv({ path: path.resolve(process.cwd(), ".env") });
loadDotenv({ path: path.resolve(process.cwd(), "apps/api/.env") });

export interface SeedCliOptions {
  reset?: boolean;
  resetOnly?: boolean;
  module?: string;
  databaseUrl?: string;
  quiet?: boolean;
}

export function parseCliArgs(argv: string[]): SeedCliOptions {
  const options: SeedCliOptions = {};

  for (const arg of argv) {
    if (arg === "--reset") {
      options.reset = true;
    } else if (arg === "--reset-only") {
      options.resetOnly = true;
    } else if (arg.startsWith("--module=")) {
      options.module = arg.replace("--module=", "").trim();
    } else if (arg.startsWith("--url=")) {
      options.databaseUrl = arg.replace("--url=", "").trim();
    } else if (arg === "--quiet") {
      options.quiet = true;
    }
  }

  return options;
}

/**
 * Extrae el nombre de la base de datos de una URL de conexión PostgreSQL
 */
function extractDbName(url?: string): string {
  if (!url) return "unknown";
  try {
    const parsed = new URL(url);
    return parsed.pathname.replace(/^\//, "");
  } catch {
    return "unknown";
  }
}

/**
 * Ejecutor principal del proceso de seeds sintéticos y reset acotado
 */
export async function runSeedCli(
  customOptions?: SeedCliOptions,
): Promise<void> {
  const options = customOptions ?? parseCliArgs(process.argv.slice(2));
  const databaseUrl =
    options.databaseUrl ||
    process.env.DATABASE_URL ||
    process.env.DATABASE_DEMO_URL ||
    process.env.DATABASE_TEST_URL;

  const dbName = extractDbName(databaseUrl);
  const nodeEnv = process.env.NODE_ENV || "development";

  if (!options.quiet) {
    console.log(
      "===============================================================",
    );
    console.log(
      "  CampusMente — Infraestructura de Seeds Sintéticos (CM-FND-012)",
    );
    console.log(
      "===============================================================",
    );
    console.log(`  Entorno (NODE_ENV) : ${nodeEnv}`);
    console.log(`  Base de datos      : ${dbName}`);
    console.log(
      `  Operación          : ${options.resetOnly ? "RESET_ONLY" : options.reset ? "RESET + SEED" : "SEED (Idempotente)"}`,
    );
    if (options.module) {
      console.log(`  Módulo objetivo    : ${options.module}`);
    }
    console.log(
      "---------------------------------------------------------------",
    );
  }

  // 1. Guardias de seguridad estrictas (RNF-PRI-08 / CM-FND-012)
  if (options.reset || options.resetOnly) {
    if (!options.quiet) {
      console.log(
        "  [Seguridad] Validando que la base sea demo/test para reset acotado...",
      );
    }
    assertResettableDatabase(databaseUrl, { nodeEnv });
  }

  if (!options.resetOnly) {
    if (!options.quiet) {
      console.log(
        "  [Seguridad] Validando que la base permita ejecución de seeds...",
      );
    }
    assertSeedableDatabase(databaseUrl, { nodeEnv });
  }

  if (!options.quiet) {
    console.log("  [OK] Guardias de seguridad aprobadas. Procediendo...");
    console.log(
      "---------------------------------------------------------------",
    );
  }

  const prisma = new PrismaClient({
    datasources: {
      db: { url: databaseUrl },
    },
  });

  try {
    // 2. Ejecutar Reset Acotado si fue solicitado
    if (options.resetOnly) {
      const resetResult = await defaultSeedRegistry.resetAll(
        prisma,
        options.module,
      );
      if (!options.quiet) {
        console.log(
          `  [Reset Acotado Completado] Registros eliminados: ${resetResult.totalCleared}`,
        );
        for (const [mod, count] of Object.entries(resetResult.perModule)) {
          console.log(`    - Módulo ${mod}: ${count} registros eliminados`);
        }
        console.log(
          "===============================================================",
        );
      }
      return;
    }

    // 3. Ejecutar Seeds
    const report = await defaultSeedRegistry.runAll(prisma, {
      databaseName: dbName,
      resetFirst: options.reset,
      targetModule: options.module,
    });

    if (!options.quiet) {
      console.log("  [Resultado de Seeds por Módulo]");
      for (const mod of report.modules) {
        console.log(
          `  ✓ [${mod.moduleId}] Creados: ${mod.created} | Actualizados: ${mod.updated} | Omitidos: ${mod.skipped} (${mod.durationMs}ms)`,
        );
      }
      console.log(
        "---------------------------------------------------------------",
      );
      console.log(
        `  Total Registros : Creados: ${report.totalCreated} | Actualizados: ${report.totalUpdated} | Duración: ${report.durationMs}ms`,
      );
      console.log(
        `  Idempotencia    : Garantizada (upsert sobre claves únicas)`,
      );
      console.log(
        "===============================================================",
      );
    }
  } catch (error) {
    console.error("  [ERROR] Falló la ejecución de seeds:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Ejecución directa si se invoca desde la línea de comandos
const isDirectCliRun =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]).toLowerCase() ===
    fileURLToPath(import.meta.url).toLowerCase();

if (isDirectCliRun) {
  runSeedCli().catch((err) => {
    console.error(
      "\x1b[31m[FATAL] Error en CLI de seeds:\x1b[0m",
      err?.message || err,
    );
    process.exit(1);
  });
}
