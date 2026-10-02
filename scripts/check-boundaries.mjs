import fs from "node:fs";
import path from "node:path";

/**
 * Verificador de límites arquitectónicos hexagonales (ADR-001, CM-FND-003, RNF-MOD-02)
 * El dominio (packages/contracts) tiene prohibido importar dependencias de infraestructura:
 * - @prisma/client, prisma
 * - @nestjs/common, @nestjs/core, @nestjs/*
 */

const FORBIDDEN_DOMAINS = [
  {
    targetDir: "packages/contracts/src",
    forbiddenPatterns: [/@prisma\/client/, /\bprisma\b/, /@nestjs\//],
    reason:
      "El paquete de contratos de dominio puro (@campusmente/contracts) no puede depender de persistencia (Prisma) ni de frameworks (NestJS).",
  },
];

let hasErrors = false;

function scanDirectory(dir, rule) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDirectory(fullPath, rule);
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".ts") ||
        entry.name.endsWith(".tsx") ||
        entry.name.endsWith(".js"))
    ) {
      const content = fs.readFileSync(fullPath, "utf8");
      const lines = content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes("import ") || line.includes("require(")) {
          for (const pattern of rule.forbiddenPatterns) {
            if (pattern.test(line)) {
              console.error(
                `\x1b[31m[LÍMITES ARQUITECTÓNICOS VIOLADOS]\x1b[0m ${fullPath}:${i + 1}`,
              );
              console.error(`  Línea: "${line.trim()}"`);
              console.error(`  Regla: ${rule.reason}`);
              hasErrors = true;
            }
          }
        }
      }
    }
  }
}

console.log(
  "[Architecture Lint] Verificando límites arquitectónicos de capas...",
);
for (const rule of FORBIDDEN_DOMAINS) {
  scanDirectory(path.resolve(rule.targetDir), rule);
}

if (hasErrors) {
  console.error(
    "\x1b[31mFalló la verificación de límites arquitectónicos.\x1b[0m",
  );
  process.exit(1);
} else {
  console.log(
    "\x1b[32m[OK]\x1b[0m Límites arquitectónicos respetados: dominio aislado de infraestructura.",
  );
  process.exit(0);
}
