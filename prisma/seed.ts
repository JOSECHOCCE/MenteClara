import { runSeedCli } from "../scripts/seed.js";

/**
 * Punto de entrada para Prisma CLI (`prisma db seed`).
 * Delega en la infraestructura central de seeds sintéticos en scripts/seed.ts.
 */
async function main() {
  await runSeedCli();
}

main().catch((e) => {
  console.error("[Prisma Seed Error]", e);
  process.exit(1);
});
