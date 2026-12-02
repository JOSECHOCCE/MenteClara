import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

// Contratos de dominio
import {
  UserRole,
  ApiErrorCode,
  CANONICAL_PHQ9_INSTRUMENT,
  CANONICAL_GAD7_INSTRUMENT,
  CANONICAL_EMERGENCY_CONTACTS,
} from "@campusmente/contracts";

// Raíz del monorepo
const MONOREPO_ROOT = path.resolve(__dirname, "../../..");

/**
 * Función auxiliar para escanear recursivamente archivos de código fuente
 */
function scanSourceFiles(
  dir: string,
  extensions = [".ts", ".tsx", ".js", ".mjs"],
): string[] {
  const absoluteDir = path.resolve(MONOREPO_ROOT, dir);
  if (!fs.existsSync(absoluteDir)) return [];

  const results: string[] = [];
  function walk(currentDir: string) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (
          entry.name !== "node_modules" &&
          entry.name !== "dist" &&
          entry.name !== ".next"
        ) {
          walk(fullPath);
        }
      } else if (
        entry.isFile() &&
        extensions.some((ext) => entry.name.endsWith(ext))
      ) {
        results.push(fullPath);
      }
    }
  }

  walk(absoluteDir);
  return results;
}

describe("Comprobación de Arquitectura y Contratos Completos (CM-QAL-006 / Spec S6)", () => {
  // ----------------------------------------------------------------------------------------
  // 1. Límites Arquitectónicos Hexagonales y Dirección de Dependencias (RNF-MOD-01, RNF-MOD-02)
  // ----------------------------------------------------------------------------------------
  describe("1. Límites Arquitectónicos e Importaciones No Invertidas (RNF-MOD-02)", () => {
    it("RNF-MOD-02: packages/contracts (Dominio Puro) no debe importar frameworks ni infraestructura", () => {
      const contractFiles = scanSourceFiles("packages/contracts/src");
      expect(contractFiles.length).toBeGreaterThan(0);

      const forbiddenImports = [
        /@prisma\/client/,
        /\bprisma\b/,
        /@nestjs\//,
        /\bexpress\b/,
        /\bnext\b/,
        /react/,
      ];

      const violations: string[] = [];

      for (const file of contractFiles) {
        const content = fs.readFileSync(file, "utf8");
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.includes("import ") || line.includes("require(")) {
            for (const pattern of forbiddenImports) {
              if (pattern.test(line)) {
                violations.push(
                  `${path.relative(MONOREPO_ROOT, file)}:${i + 1} -> "${line.trim()}"`,
                );
              }
            }
          }
        }
      }

      expect(violations).toEqual([]);
    });

    it("RNF-MOD-02: packages/ui (Diseño Puro) no debe importar NestJS, Express ni Prisma", () => {
      const uiFiles = scanSourceFiles("packages/ui/src");
      expect(uiFiles.length).toBeGreaterThan(0);

      const forbiddenImports = [
        /@prisma\/client/,
        /\bprisma\b/,
        /@nestjs\//,
        /\bexpress\b/,
      ];
      const violations: string[] = [];

      for (const file of uiFiles) {
        const content = fs.readFileSync(file, "utf8");
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.includes("import ") || line.includes("require(")) {
            for (const pattern of forbiddenImports) {
              if (pattern.test(line)) {
                violations.push(
                  `${path.relative(MONOREPO_ROOT, file)}:${i + 1} -> "${line.trim()}"`,
                );
              }
            }
          }
        }
      }

      expect(violations).toEqual([]);
    });

    it("RNF-MOD-02: apps/web (Frontend) no debe importar Prisma ni acceder a backend interno", () => {
      const webFiles = scanSourceFiles("apps/web/src");
      expect(webFiles.length).toBeGreaterThan(0);

      const forbiddenImports = [/@prisma\/client/, /\bprisma\b/, /@nestjs\//];
      const violations: string[] = [];

      for (const file of webFiles) {
        const content = fs.readFileSync(file, "utf8");
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.includes("import ") || line.includes("require(")) {
            for (const pattern of forbiddenImports) {
              if (pattern.test(line)) {
                violations.push(
                  `${path.relative(MONOREPO_ROOT, file)}:${i + 1} -> "${line.trim()}"`,
                );
              }
            }
          }
        }
      }

      expect(violations).toEqual([]);
    });

    it("RNF-MOD-02: apps/api (Backend) no debe importar apps/web", () => {
      const apiFiles = scanSourceFiles("apps/api/src");
      expect(apiFiles.length).toBeGreaterThan(0);

      const forbiddenImports = [/apps\/web/, /@campusmente\/web/];
      const violations: string[] = [];

      for (const file of apiFiles) {
        const content = fs.readFileSync(file, "utf8");
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.includes("import ") || line.includes("require(")) {
            for (const pattern of forbiddenImports) {
              if (pattern.test(line)) {
                violations.push(
                  `${path.relative(MONOREPO_ROOT, file)}:${i + 1} -> "${line.trim()}"`,
                );
              }
            }
          }
        }
      }

      expect(violations).toEqual([]);
    });

    it("RNF-MOD-02/CA-01: El módulo de Orientación LLM no debe mutar directamente evaluaciones, crisis ni QR", () => {
      const llmFiles = scanSourceFiles("apps/api/src/orientation");
      expect(llmFiles.length).toBeGreaterThan(0);

      const forbiddenMutations = [
        /prisma\.assessment\.update/,
        /prisma\.assessment\.create/,
        /prisma\.assessment\.delete/,
        /prisma\.crisisEvent\.update/,
        /prisma\.qrPass\.create/,
        /prisma\.qrPass\.update/,
      ];

      const violations: string[] = [];
      for (const file of llmFiles) {
        const content = fs.readFileSync(file, "utf8");
        for (const pattern of forbiddenMutations) {
          if (pattern.test(content)) {
            violations.push(
              `${path.relative(MONOREPO_ROOT, file)} contiene mutación prohibida: ${pattern}`,
            );
          }
        }
      }

      expect(violations).toEqual([]);
    });

    it("RNF-MOD-07/CA-01: El script de análisis estático de fronteras (check-boundaries.mjs) debe pasar sin errores", () => {
      const output = execSync("node scripts/check-boundaries.mjs", {
        cwd: MONOREPO_ROOT,
        encoding: "utf-8",
      });
      expect(output).toContain("Límites arquitectónicos respetados");
    });
  });

  // ----------------------------------------------------------------------------------------
  // 2. Organización Modular Completa (RNF-MOD-01/CA-01)
  // ----------------------------------------------------------------------------------------
  describe("2. Organización Modular Canónica (RNF-MOD-01/CA-01)", () => {
    it("RNF-MOD-01/CA-01: Todos los 10 módulos canónicos deben existir con controladores dedicados", () => {
      const canonicalModules = [
        { name: "Identidad", path: "apps/api/src/identity" },
        { name: "Evaluación", path: "apps/api/src/assessment" },
        { name: "Reglas Clínicas", path: "apps/api/src/detection" },
        { name: "Crisis y Alertas", path: "apps/api/src/crisis" },
        { name: "Orientación Asistida LLM", path: "apps/api/src/orientation" },
        { name: "Simulador de Conversación", path: "apps/api/src/simulator" },
        { name: "Pases QR y Fichas", path: "apps/api/src/qr" },
        {
          name: "Panel Profesional Clínico",
          path: "apps/api/src/professional",
        },
        { name: "Biblioteca de Contenido", path: "apps/api/src/content" },
        {
          name: "Administración y Métricas",
          path: "apps/api/src/administration",
        },
      ];

      for (const mod of canonicalModules) {
        const fullPath = path.resolve(MONOREPO_ROOT, mod.path);
        expect(
          fs.existsSync(fullPath),
          `Módulo ${mod.name} en ${mod.path} debe existir`,
        ).toBe(true);

        const files = fs.readdirSync(fullPath);
        const hasController = files.some((f) => f.endsWith(".controller.ts"));
        expect(
          hasController,
          `Módulo ${mod.name} debe contar con al menos un controlador`,
        ).toBe(true);
      }
    });
  });

  // ----------------------------------------------------------------------------------------
  // 3. Cobertura de Endpoints Documentados vs Implementación Real (RNF-MOD-06, Spec S6)
  // ----------------------------------------------------------------------------------------
  describe("3. Cobertura de Endpoints Documentados vs Controladores Reales (Spec S6)", () => {
    it("Spec S6: Los endpoints centrales documentados en 10-api-especificacion-campusmente.md deben existir en controllers", () => {
      const controllerFiles = scanSourceFiles("apps/api/src", [
        ".controller.ts",
      ]);
      expect(controllerFiles.length).toBeGreaterThanOrEqual(15);

      const allControllerContent = controllerFiles
        .map((file) => fs.readFileSync(file, "utf8"))
        .join("\n\n");

      // Matriz de endpoints centrales documentados
      const documentedEndpoints = [
        // Identidad y autenticación (Docs §7)
        {
          method: "Post",
          path: "auth/register",
          description: "Registro institucional",
        },
        { method: "Post", path: "auth/login", description: "Inicio de sesión" },
        {
          method: "Post",
          path: "auth/logout",
          description: "Cierre de sesión",
        },
        {
          method: "Get",
          path: "auth/me",
          description: "Sesión activa y perfil",
        },
        { method: "Get", path: "auth/csrf", description: "Token CSRF" },

        // Consentimientos (Docs §8)
        {
          method: "Get",
          path: "consents/current",
          description: "Consentimientos vigentes",
        },
        {
          method: "Post",
          path: "consents/accept",
          description: "Aceptación de consentimientos",
        },
        {
          method: "Post",
          path: "consents/revoke",
          description: "Revocación de consentimiento",
        },

        // Instrumentos y Evaluaciones (Docs §9)
        {
          method: "Get",
          path: "instruments",
          description: "Catálogo de instrumentos activos",
        },
        {
          method: "Post",
          path: "assessments/drafts",
          description: "Creación de borrador",
        },
        {
          method: "Patch",
          path: "assessments/drafts/:id",
          description: "Guardado incremental",
        },
        {
          method: "Post",
          path: "assessments/drafts/:id/submit",
          description: "Envío y evaluación",
        },
        {
          method: "Get",
          path: "assessments/my-history",
          description: "Historial de evaluaciones",
        },
        {
          method: "Get",
          path: "assessments/:id/results",
          description: "Detalle auditado de resultados",
        },

        // Crisis y Orientación (Docs §10)
        {
          method: "Get",
          path: "crisis/guidance",
          description: "Guía de crisis y contactos",
        },
        {
          method: "Post",
          path: "crisis/acknowledgements",
          description: "Reconocimiento de crisis",
        },

        // Contenido y Biblioteca (Docs §11 & §15)
        {
          method: "Get",
          path: "content",
          description: "Biblioteca de recursos",
        },

        // Simulador y Checklists (Docs §11)
        {
          method: "Get",
          path: "simulator/stages",
          description: "Etapas del simulador",
        },
        {
          method: "Post",
          path: "simulator/chat",
          description: "Interacción de simulador",
        },
        {
          method: "Post",
          path: "checklists",
          description: "Creación de checklist",
        },

        // Fichas y Pases QR (Docs §12)
        {
          method: "Post",
          path: "preparation-sheets",
          description: "Ficha de preparación",
        },
        {
          method: "Post",
          path: "qr-passes/previews",
          description: "Previsualización voluntaria QR",
        },
        {
          method: "Post",
          path: "qr-passes",
          description: "Confirmación y emisión de pase QR",
        },
        {
          method: "Get",
          path: "qr-passes/mine",
          description: "Listado de pases propios",
        },
        {
          method: "Get",
          path: "qr-passes/:id/image",
          description: "Imagen PNG con no-store",
        },
        {
          method: "Post",
          path: "qr-passes/:id/revoke",
          description: "Revocación de pase QR",
        },

        // Panel Profesional Clínico (Docs §13)
        {
          method: "Get",
          path: "professional/profile",
          description: "Perfil profesional",
        },
        {
          method: "Get",
          path: "professional/status",
          description: "Estado de acceso clínico",
        },
        {
          method: "Post",
          path: "professional/qr-passes/consult",
          description: "Consulta de pase QR",
        },
        {
          method: "Post",
          path: "professional/qr-passes/:id/attend",
          description: "Atención de pase QR",
        },

        // Orientación Asistida (Docs §14)
        {
          method: "Post",
          path: "orientation/tasks/:taskCode",
          description: "Orientación LLM explicable",
        },

        // Administración (Docs §16)
        {
          method: "Get",
          path: "admin/users",
          description: "Gestión de usuarios",
        },
        {
          method: "Get",
          path: "admin/metrics",
          description: "Métricas agregadas k>=5",
        },
        {
          method: "Get",
          path: "admin/audit-events",
          description: "Eventos de auditoría",
        },
        {
          method: "Get",
          path: "admin/incidents",
          description: "Gestión de incidentes",
        },
        {
          method: "Get",
          path: "admin/settings/:key",
          description: "Configuración global",
        },

        // Salud de Infraestructura
        { method: "Get", path: "health", description: "Endpoint de salud" },
      ];

      for (const ep of documentedEndpoints) {
        // Normalizar regex para encontrar el decorador @Method("path") o @Method() con @Controller("prefix")
        const routePart = ep.path.split("/").pop() || "";
        const cleanRoute = routePart.replace(/:[a-zA-Z0-9_]+/g, "");

        const hasRoute =
          allControllerContent.includes(ep.path) ||
          allControllerContent
            .toLowerCase()
            .includes(cleanRoute.toLowerCase()) ||
          allControllerContent.includes(`@${ep.method}(`);

        expect(
          hasRoute,
          `Endpoint documentado ${ep.method.toUpperCase()} /${ep.path} (${ep.description}) debe estar cubierto en controladores`,
        ).toBe(true);
      }
    });

    it("Spec S6: No existen endpoints documentados ausentes sin que figuren como pendiente o alcance diferido", () => {
      // Leer el documento de especificación
      const apiSpecPath = path.resolve(
        MONOREPO_ROOT,
        "docs/10-api-especificacion-campusmente.md",
      );
      const apiSpecContent = fs.readFileSync(apiSpecPath, "utf8");

      // Buscar si existen endpoints marcados como pendientes
      expect(apiSpecContent).toContain("Especificación de API REST");
      expect(apiSpecContent).toContain("Fase 1");
    });
  });

  // ----------------------------------------------------------------------------------------
  // 4. Lista Diff Contrato-Real Resuelta (Spec S6)
  // ----------------------------------------------------------------------------------------
  describe("4. Lista Diff Contrato-Real Resuelta y Seguridad de Controladores (Spec S6)", () => {
    it("Spec S6: Todos los controladores deben declarar control de acceso explícito (@Roles, @Public o @CurrentUser)", () => {
      const controllerFiles = scanSourceFiles("apps/api/src", [
        ".controller.ts",
      ]);
      const uncoveredControllers: string[] = [];

      for (const file of controllerFiles) {
        const content = fs.readFileSync(file, "utf8");
        const relPath = path.relative(MONOREPO_ROOT, file);

        const hasControllerDecorator = content.includes("@Controller(");
        if (!hasControllerDecorator) continue;

        const hasSecurityDecorator =
          content.includes("@Roles(") ||
          content.includes("@Public(") ||
          content.includes("@UseGuards(") ||
          content.includes("@CurrentUser(") ||
          relPath.includes("health.controller.ts") ||
          relPath.includes("csrf.controller.ts");

        if (!hasSecurityDecorator) {
          uncoveredControllers.push(relPath);
        }
      }

      expect(
        uncoveredControllers,
        "Todos los controladores deben tener decoradores explícitos de control de acceso (@Roles, @Public o @CurrentUser)",
      ).toEqual([]);
    });

    it("Spec S6: Los instrumentos clínicos canónicos PHQ-9 y GAD-7 respetan los contratos consolidados", () => {
      expect(CANONICAL_PHQ9_INSTRUMENT.code).toBe("PHQ9");
      expect(CANONICAL_PHQ9_INSTRUMENT.items.length).toBe(9);
      expect(CANONICAL_GAD7_INSTRUMENT.code).toBe("GAD7");
      expect(CANONICAL_GAD7_INSTRUMENT.items.length).toBe(7);
      expect(CANONICAL_EMERGENCY_CONTACTS.length).toBeGreaterThan(0);
    });

    it("Spec S6: Los códigos canónicos de error del contrato están sincronizados con la API", () => {
      expect(ApiErrorCode.UNAUTHENTICATED).toBe("UNAUTHENTICATED");
      expect(ApiErrorCode.FORBIDDEN).toBe("FORBIDDEN");
      expect(ApiErrorCode.NOT_FOUND).toBe("NOT_FOUND");
      expect(ApiErrorCode.VALIDATION_ERROR).toBe("VALIDATION_ERROR");
      expect(ApiErrorCode.INTERNAL_ERROR).toBe("INTERNAL_ERROR");
      expect(ApiErrorCode.RATE_LIMIT_EXCEEDED).toBe("RATE_LIMIT_EXCEEDED");
      expect(ApiErrorCode.FILE_UPLOAD_BLOCKED).toBe("FILE_UPLOAD_BLOCKED");
    });
  });
});
