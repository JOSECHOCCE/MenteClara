import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  validateApiEnv,
  isPlaceholderKey,
  KNOWN_SECRET_PLACEHOLDERS,
} from "@campusmente/config";
import {
  checkEnvTemplates,
  checkDockerfiles,
  checkDockerCompose,
  checkMinimumUserRolesSeed,
  runDeploymentSmokeTest,
  MINIMUM_USER_ROLES,
} from "../../../scripts/smoke-test.mjs";

const MONOREPO_ROOT = path.resolve(__dirname, "../../..");

describe("Despliegue Reproducible, Contenedorización y Smoke Test (CM-OPS-005 / Spec S5)", () => {
  describe("1. Detección y Rechazo de Placeholders en Secretos (Spec S5)", () => {
    it("S5/CA-01: isPlaceholderKey identifica correctamente variaciones de placeholders comunes", () => {
      expect(isPlaceholderKey("YOUR_API_KEY")).toBe(true);
      expect(isPlaceholderKey("your_gemini_api_key")).toBe(true);
      expect(isPlaceholderKey("change_me")).toBe(true);
      expect(isPlaceholderKey("CHANGE-ME-NOW")).toBe(true);
      expect(isPlaceholderKey("placeholder_key")).toBe(true);
      expect(isPlaceholderKey("TODO_insert_key")).toBe(true);
      expect(isPlaceholderKey("tu_clave_aqui")).toBe(true);

      // Claves reales o sintéticas válidas no deben ser consideradas placeholders
      expect(isPlaceholderKey("AIzaSyD-valid-synthetic-39characters-key")).toBe(
        false,
      );
      expect(
        isPlaceholderKey("campusmente-demo-secret-key-32chars-min!!"),
      ).toBe(false);
      expect(isPlaceholderKey("")).toBe(false);
    });

    it("S5/CA-02: validateApiEnv rechaza placeholders y falla inmediatamente en arranque", () => {
      const baseEnv = {
        DATABASE_URL: "postgresql://localhost:5433/db",
        SESSION_SECRET: "valid-session-secret-at-least-32-chars",
      };

      for (const ph of ["YOUR_API_KEY", "CHANGE_ME", "TODO", "tu_clave_aqui"]) {
        expect(() =>
          validateApiEnv({
            ...baseEnv,
            GEMINI_API_KEY: ph,
          }),
        ).toThrowError(/GEMINI_API_KEY contiene un placeholder no válido/);
      }
    });

    it("S5/CA-03: Permite claves opcionales ausentes o vacías para operar en modo local/sintético", () => {
      const validLocalEnv = {
        DATABASE_URL: "postgresql://localhost:5433/db",
        SESSION_SECRET: "valid-session-secret-at-least-32-chars",
        GEMINI_API_KEY: "", // Vacío permitido para modo mock
      };

      const parsed = validateApiEnv(validLocalEnv);
      expect(parsed.DATABASE_URL).toBe(validLocalEnv.DATABASE_URL);
      expect(parsed.GEMINI_API_KEY).toBe("");
    });
  });

  describe("2. Dockerfiles Multi-Stage y Seguridad de Contenedores (RNF-COMP-04)", () => {
    it("S5/CA-04: apps/api/Dockerfile y apps/web/Dockerfile implementan multi-stage y corren como usuario no-root", () => {
      const result = checkDockerfiles();
      expect(result.pass).toBe(true);
      expect(result.apiMultiStage).toBe(true);
      expect(result.webMultiStage).toBe(true);
      expect(result.nonRootExecution).toBe(true);
      expect(result.migrationsBeforeServing).toBe(true);
    });

    it("S5/CA-05: apps/api/docker-entrypoint.sh garantiza 'migrations-before-serving' antes de levantar el servidor", () => {
      const entrypointPath = path.resolve(
        MONOREPO_ROOT,
        "apps/api/docker-entrypoint.sh",
      );
      expect(fs.existsSync(entrypointPath)).toBe(true);
      const content = fs.readFileSync(entrypointPath, "utf-8");

      expect(content).toContain("set -e");
      expect(content).toContain("prisma migrate deploy");
      expect(content).toContain('exec "$@"');

      // Comprobar que prisma migrate ocurre antes de exec
      const migrateIndex = content.indexOf("prisma migrate deploy");
      const execIndex = content.indexOf('exec "$@"');
      expect(migrateIndex).toBeGreaterThan(0);
      expect(execIndex).toBeGreaterThan(migrateIndex);
    });
  });

  describe("3. Orquestación Docker Compose y Topología Reproducible (ADR-019)", () => {
    it("S5/CA-06: docker-compose.yml incluye postgres con pgvector, maildev, api con healthcheck y web", () => {
      const result = checkDockerCompose();
      expect(result.pass).toBe(true);
      expect(result.services).toEqual(
        expect.arrayContaining(["postgres", "maildev", "api", "web"]),
      );

      const composePath = path.resolve(MONOREPO_ROOT, "docker-compose.yml");
      const content = fs.readFileSync(composePath, "utf-8");
      expect(content).toContain("pgvector/pgvector:pg16");
      expect(content).toContain("service_healthy");
      expect(content).toContain("TZ: ${TZ:-America/Lima}");
    });
  });

  describe("4. Configuración de Zona Horaria Estandarizada (RNF-COMP-06)", () => {
    it("S5/CA-07: Configura la zona horaria en America/Lima para sincronización con la UNSCH", () => {
      const parsed = validateApiEnv({
        DATABASE_URL: "postgresql://localhost:5433/db",
        SESSION_SECRET: "valid-session-secret-at-least-32-chars",
      });
      expect(parsed.TZ).toBe("America/Lima");

      // Comprobar presencia en Dockerfiles
      const apiDocker = fs.readFileSync(
        path.resolve(MONOREPO_ROOT, "apps/api/Dockerfile"),
        "utf-8",
      );
      const webDocker = fs.readFileSync(
        path.resolve(MONOREPO_ROOT, "apps/web/Dockerfile"),
        "utf-8",
      );
      expect(apiDocker).toContain("ENV TZ=America/Lima");
      expect(webDocker).toContain("ENV TZ=America/Lima");
    });
  });

  describe("5. UserDB Mínimo y Ejecución Exitosa del Smoke Test", () => {
    it("S5/CA-08: checkMinimumUserRolesSeed valida presencia de roles STUDENT, PSYCHOLOGIST, ADMIN", () => {
      const completeSample = [
        { email: "student@unsch.edu.pe", role: "STUDENT" },
        { email: "psych@unsch.edu.pe", role: "PSYCHOLOGIST" },
        { email: "admin@unsch.edu.pe", role: "ADMIN" },
      ];
      const validResult = checkMinimumUserRolesSeed(completeSample);
      expect(validResult.pass).toBe(true);
      expect(validResult.missingRoles).toEqual([]);

      const incompleteSample = [
        { email: "student@unsch.edu.pe", role: "STUDENT" },
      ];
      const invalidResult = checkMinimumUserRolesSeed(incompleteSample);
      expect(invalidResult.pass).toBe(false);
      expect(invalidResult.missingRoles).toContain("PSYCHOLOGIST");
      expect(invalidResult.missingRoles).toContain("ADMIN");
    });

    it("S5/CA-09: runDeploymentSmokeTest aprueba el 100% de verificaciones de despliegue reproducible", async () => {
      const smokeResult = await runDeploymentSmokeTest();
      expect(smokeResult.allPassed).toBe(true);
      expect(smokeResult.checks.envTemplates.pass).toBe(true);
      expect(smokeResult.checks.dockerfiles.pass).toBe(true);
      expect(smokeResult.checks.dockerCompose.pass).toBe(true);
      expect(smokeResult.checks.minimumUserDB.pass).toBe(true);
    });

    it("S5/CA-10: Guía operacional documentada existe en docs/operacion/guia-despliegue-reproducible.md", () => {
      const docPath = path.resolve(
        MONOREPO_ROOT,
        "docs/operacion/guia-despliegue-reproducible.md",
      );
      expect(fs.existsSync(docPath)).toBe(true);
      const content = fs.readFileSync(docPath, "utf-8");
      expect(content).toContain("GUIA-OPS-005-DEP");
      expect(content).toContain("Multi-Stage");
      expect(content).toMatch(/migrations-before-serving/i);
      expect(content).toContain("America/Lima");
      expect(content).toContain("Smoke Test");
    });
  });
});
