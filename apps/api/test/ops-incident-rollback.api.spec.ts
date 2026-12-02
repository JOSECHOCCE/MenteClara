/**
 * Suite de Pruebas Automatizadas: Ensayos de Rollback y Respuesta a Incidentes (CM-OPS-007)
 *
 * Bloque: F10 — Operación, Despliegue y Manuales
 * Especificación S6: "Ejercicio sintético restaura servicio; registrar acciones/evidencia sin datos; no asumir rollback migración automático (CM-OPS-007)."
 * Requisitos Trazables: RNF-DISP-06, DOC-12 §14, DOC-16 §12, CM-OPS-002, CM-OPS-005, CM-ADM-010
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  runDrillSuite,
  runSecretsDrill,
  runQrDrill,
  runLlmDrill,
  runCrisisDrill,
  runDbRestoreDrill,
  assertIncidentClean,
  PROHIBITED_SECRET_PATTERNS,
  PROHIBITED_HEALTH_PATTERNS,
} from "../../../scripts/incident-drill.mjs";

import {
  restoreBackup,
  DEPENDENCY_RESTORATION_ORDER,
} from "../../../scripts/db-backup-restore.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MONOREPO_ROOT = path.resolve(__dirname, "../../..");

describe("CM-OPS-007: Ensayar rollback y respuesta a incidentes (Spec S6)", () => {
  describe("Invariantes Operacionales y Principios de Recuperación (RNF-DISP-06, DOC-16 §12)", () => {
    it("S6/CA-01: No asume rollback automático de migraciones (migraciones Prisma unidireccionales y restauración deliberada)", () => {
      const runbookPath = path.resolve(
        MONOREPO_ROOT,
        "docs/operacion/runbooks-incidentes-y-rollback.md",
      );
      expect(fs.existsSync(runbookPath)).toBe(true);
      const content = fs.readFileSync(runbookPath, "utf-8");

      // Invariante explícito de Spec S6
      expect(content).toMatch(
        /no asumir rollback autom[aá]tico de migraciones/i,
      );
      expect(content).toContain("prisma migrate deploy");
      expect(content).toContain("scripts/db-backup-restore.mjs");
    });

    it("S6/CA-02: Runbook Secreto Expuesto valida sanitización estricta y rechaza registros con credenciales", () => {
      // Intento de registrar incidente que filtra un hash de password
      const taintedIncident = {
        title: "Fuga de passwordHash en log",
        description:
          "El usuario student@example.test filtró passwordHash: $2b$10$abcdef",
        category: "SECURITY",
        severity: "CRITICAL",
      };

      expect(() => assertIncidentClean(taintedIncident)).toThrow(
        /VIOLACION_SEGURIDAD/,
      );

      // Incidente sanitizado legítimo
      const cleanIncident = {
        title:
          "Rotación forzada de claves de sesión por sospecha de exposición",
        description:
          "Se detectó actividad inusual en el token de sesión. Clave rotada y sesiones revocadas.",
        category: "SECURITY",
        severity: "CRITICAL",
      };
      expect(assertIncidentClean(cleanIncident)).toBe(true);
    });

    it("S6/CA-03: Runbook QR Comprometido valida retiro de clave y fallo seguro 503 sin exponer tokens", async () => {
      const drillResult = await runQrDrill({ logger: () => {} });
      expect(drillResult.passed).toBe(true);
      expect(drillResult.failedSecurely).toBe(true);
      expect(drillResult.errorReturned).toContain(
        "no tiene disponible la clave requerida",
      );
    });

    it("S6/CA-04: Runbook Degradación LLM garantiza scoring psicométrico local y fallback no diagnóstico", async () => {
      const drillResult = await runLlmDrill({ logger: () => {} });
      expect(drillResult.passed).toBe(true);
      expect(drillResult.totalScore).toBe(10);
      expect(drillResult.fallbackOperated).toBe(true);
    });

    it("S6/CA-05: Runbook Protocolo de Crisis garantiza prioridad humana (Línea 113 Minsa / UNSCH) y prohíbe IA", async () => {
      const drillResult = await runCrisisDrill({ logger: () => {} });
      expect(drillResult.passed).toBe(true);
      expect(drillResult.contactsProvided).toBeGreaterThanOrEqual(2);
      expect(drillResult.llmBlocked).toBe(true);
    });
  });

  describe("Restauración Sintética de Servicio y Límites de Entorno Demo (RNF-DISP-06/CA-01)", () => {
    it("S6/CA-06: Ejercicio sintético restaura base temporal comprobando orden FK y muestras consistentes", async () => {
      const drillResult = await runDbRestoreDrill({ logger: () => {} });
      expect(drillResult.passed).toBe(true);
      expect(drillResult.tablesRestored).toBeGreaterThanOrEqual(10);
      expect(drillResult.sampleCheckPassed).toBe(true);
      expect(drillResult.maintenanceToggled).toBe(true);
    });

    it("S6/CA-07: Bitácora de incidentes técnicos prohíbe terminología diagnóstica y datos clínicos de salud", () => {
      const taintedHealthIncident = {
        title: "Fallo al procesar evaluación de depresión severa",
        description:
          "El estudiante reportó ideación suicida y diagnóstico clínico en el formulario.",
        category: "DATA",
        severity: "HIGH",
      };

      expect(() => assertIncidentClean(taintedHealthIncident)).toThrow(
        /VIOLACION_PRIVACIDAD/,
      );
    });

    it("S6/CA-08: Confirmaciones y guardas de seguridad bloquean comandos destructivos fuera de entorno demo", async () => {
      // Simular intento en producción sin autorización explícita
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";

      try {
        await expect(
          runDbRestoreDrill({ forceDemo: false, logger: () => {} }),
        ).rejects.toThrow(/ACCESO_DENEGADO/);
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });

    it("S6/CA-09: Motor CLI scripts/incident-drill.mjs ejecuta la suite completa de 5 escenarios con éxito", async () => {
      const suiteResult = await runDrillSuite({
        scenario: "all",
        dryRun: true,
        logger: () => {},
      });

      expect(suiteResult.allPassed).toBe(true);
      expect(suiteResult.results.secrets.passed).toBe(true);
      expect(suiteResult.results.qr.passed).toBe(true);
      expect(suiteResult.results.llm.passed).toBe(true);
      expect(suiteResult.results.crisis.passed).toBe(true);
      expect(suiteResult.results.dbRestore.passed).toBe(true);
    });

    it("S6/CA-10: Manual formal documentado RUNBOOK-OPS-007-INC describe procedimientos y comandos exactos", () => {
      const docPath = path.resolve(
        MONOREPO_ROOT,
        "docs/operacion/runbooks-incidentes-y-rollback.md",
      );
      expect(fs.existsSync(docPath)).toBe(true);
      const content = fs.readFileSync(docPath, "utf-8");

      expect(content).toContain("RUNBOOK-OPS-007-INC");
      expect(content).toContain("Runbook A: Secreto Expuesto");
      expect(content).toContain("Runbook B: Claves QR Comprometidas");
      expect(content).toContain(
        "Runbook C: Caída o Degradación del Proveedor LLM",
      );
      expect(content).toContain(
        "Runbook D: Activación del Protocolo de Crisis",
      );
      expect(content).toContain("Línea 113 Salud Mental Minsa");
      expect(content).toContain("MaintenanceGuard");
      expect(content).toContain("incident-drill.mjs");
    });
  });
});
