import { readdirSync, readFileSync, statSync, existsSync } from "fs";
import { join } from "path";
import { execSync } from "child_process";

console.log("[Secret Scanner] Iniciando escaneo de seguridad de secretos...");

// 1. Verificar archivos rastreados en Git (RNF-SEC-09/CA-01, CA-02)
const gitTrackedFiles = execSync("git ls-files", { encoding: "utf-8" })
  .split("\n")
  .map((f) => f.trim())
  .filter(Boolean);

const illegalEnvFiles = gitTrackedFiles.filter(
  (f) =>
    (f === ".env" || f.endsWith("/.env") || f.includes(".env.local")) &&
    !f.endsWith(".env.example"),
);

if (illegalEnvFiles.length > 0) {
  console.error(
    `[ERROR DE SEGURIDAD] Archivos .env reales rastreados en Git: ${illegalEnvFiles.join(", ")}`,
  );
  process.exit(1);
}
console.log(
  "  [OK] Ningún archivo .env real rastreado en Git (solo .env.example autorizados).",
);

// 2. Verificar que los bundles estáticos de Next.js no contengan secretos (RNF-MOD-08, RNF-COMP-05)
const webStaticDir = join(process.cwd(), "apps/web/.next/static");
const forbiddenTokens = [
  "campusmente_password",
  "demo-session-secret-key",
  "campusmente-demo-secret-key",
  "DATABASE_URL=",
  "DATABASE_TEST_URL=",
];

if (existsSync(webStaticDir)) {
  function scanDir(dir) {
    const entries = readdirSync(dir);
    for (const entry of entries) {
      const fullPath = join(dir, entry);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        scanDir(fullPath);
      } else if (fullPath.endsWith(".js")) {
        const content = readFileSync(fullPath, "utf-8");
        for (const token of forbiddenTokens) {
          if (content.includes(token)) {
            console.error(
              `[ERROR DE SEGURIDAD] Token prohibido '${token}' encontrado en bundle web: ${fullPath}`,
            );
            process.exit(1);
          }
        }
      }
    }
  }

  scanDir(webStaticDir);
  console.log(
    "  [OK] Los bundles estáticos del frontend (.next/static) no contienen secretos.",
  );
} else {
  console.log("  [INFO] .next/static no existe aún para escanear.");
}

console.log(
  "[Secret Scanner] Escaneo finalizado: Cero fugas de secretos detectadas.",
);
process.exit(0);
