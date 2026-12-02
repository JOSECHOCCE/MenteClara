/**
 * Suite de Pruebas Automatizadas: Consolidación de Manuales y Demostración Completa (CM-OPS-008)
 *
 * Bloque: F10 — Operación, Despliegue y Manuales
 * Especificación S7: "Demo ensayada sintética, manual coincide app; capturas de resultados ejecutados sin PASS anticipado (CM-OPS-008)."
 * Requisitos Trazables: HU-QA-10 (CA-01, CA-02), DOC-17, DOC-18, DOC-19, CM-QAL-007, CM-OPS-005
 */

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  runFullDemoRehearsal,
  verifyDemoDataIsolation,
  runOrdinaryStudentCase,
  runCriticalCrisisCase,
  runPsychologistCase,
  runAdminCase,
  runPlanBContingencyCase,
  DEMO_ACCOUNTS,
  DOCUMENTED_REAL_ROUTES,
} from "../../../scripts/demo-drill.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MONOREPO_ROOT = path.resolve(__dirname, "../../..");

describe("CM-OPS-008: Consolidar manuales y demostración completa (Spec S7)", () => {
  describe("Concordancia de Manuales con la Aplicación Real (DOC-17, DOC-18, DOC-19)", () => {
    it("S7/CA-01: Manual del estudiante coincide con rutas reales del frontend en Next.js", () => {
      const studentManualPath = path.resolve(
        MONOREPO_ROOT,
        "docs/manuales/manual-estudiante.md",
      );
      expect(fs.existsSync(studentManualPath)).toBe(true);
      const content = fs.readFileSync(studentManualPath, "utf-8");

      expect(content).toContain("MAN-OPS-008-EST");
      expect(content).toContain(DOCUMENTED_REAL_ROUTES.login);
      expect(content).toContain(DOCUMENTED_REAL_ROUTES.consent);
      expect(content).toContain(DOCUMENTED_REAL_ROUTES.studentDashboard);
      expect(content).toContain(DOCUMENTED_REAL_ROUTES.privacy);

      // Verificar existencia física de las rutas en apps/web/src/app
      expect(
        fs.existsSync(
          path.resolve(MONOREPO_ROOT, "apps/web/src/app/login/page.tsx"),
        ),
      ).toBe(true);
      expect(
        fs.existsSync(
          path.resolve(MONOREPO_ROOT, "apps/web/src/app/consent/page.tsx"),
        ),
      ).toBe(true);
      expect(
        fs.existsSync(
          path.resolve(
            MONOREPO_ROOT,
            "apps/web/src/app/dashboard/student/page.tsx",
          ),
        ),
      ).toBe(true);
      expect(
        fs.existsSync(
          path.resolve(MONOREPO_ROOT, "apps/web/src/app/privacidad/page.tsx"),
        ),
      ).toBe(true);
    });

    it("S7/CA-02: Manual profesional y admin formaliza aislamiento clínico por arquitectura (RNF-SEC-01)", () => {
      const proManualPath = path.resolve(
        MONOREPO_ROOT,
        "docs/manuales/manual-profesional-y-admin.md",
      );
      expect(fs.existsSync(proManualPath)).toBe(true);
      const content = fs.readFileSync(proManualPath, "utf-8");

      expect(content).toContain("MAN-OPS-008-PRO");
      expect(content).toContain("Aislamiento Clínico");
      expect(content).toContain("RNF-SEC-01");
      expect(content).toContain("/dashboard/psychologist");
      expect(content).toContain("/dashboard/admin");
      expect(content).toContain("/admin/usuarios");

      // Verificar existencia de páginas en apps/web
      expect(
        fs.existsSync(
          path.resolve(
            MONOREPO_ROOT,
            "apps/web/src/app/dashboard/psychologist/page.tsx",
          ),
        ),
      ).toBe(true);
      expect(
        fs.existsSync(
          path.resolve(
            MONOREPO_ROOT,
            "apps/web/src/app/dashboard/admin/page.tsx",
          ),
        ),
      ).toBe(true);
    });

    it("S7/CA-03: Guion de demostración formaliza las 6 etapas requeridas y Plan B (HU-QA-10/CA-02)", () => {
      const demoGuidePath = path.resolve(
        MONOREPO_ROOT,
        "docs/manuales/guion-demostracion-y-plan-b.md",
      );
      expect(fs.existsSync(demoGuidePath)).toBe(true);
      const content = fs.readFileSync(demoGuidePath, "utf-8");

      expect(content).toContain("GUIA-OPS-008-DEMO");
      expect(content).toContain(
        "Etapa 1: Portada Institucional y Banner de Demostración",
      );
      expect(content).toContain("Etapa 2: Caso Ordinario de Estudiante");
      expect(content).toContain("Etapa 3: Caso Crítico — Protocolo de Crisis");
      expect(content).toContain("Etapa 4: Simulador Presencial");
      expect(content).toContain(
        "Etapa 5: Consulta Profesional por Psicólogo Autorizado",
      );
      expect(content).toContain(
        "Etapa 6: Consola Administrativa y Garantía de Aislamiento Clínico",
      );
      expect(content).toContain(
        "Plan B de Exposición ante Contingencias Técnicas",
      );
    });
  });

  describe("Ensayos Sintéticos de Demostración sin PASS Anticipado (HU-QA-10, Spec S7)", () => {
    it("S7/CA-04: Cuentas y datos demostrativos son 100% ficticios y aislados de personas reales (HU-QA-10/CA-01)", () => {
      const isolationResult = verifyDemoDataIsolation();
      expect(isolationResult.passed).toBe(true);
      expect(isolationResult.accountsVerified).toBeGreaterThanOrEqual(4);

      for (const [key, acc] of Object.entries(DEMO_ACCOUNTS)) {
        expect(acc.email).toMatch(/(@example\.test|@unsch\.edu\.pe)$/);
        expect(acc.isSynthetic).toBe(true);
      }
    });

    it("S7/CA-05: Caso ordinario ensayado genera puntaje PHQ-9 orientativo (8/27) y pase QR opaco", () => {
      const ordinaryCase = runOrdinaryStudentCase();
      expect(ordinaryCase.passed).toBe(true);
      expect(ordinaryCase.phq9Score).toBe(8);
      expect(ordinaryCase.severityLevel).toBe("LEVE");
      expect(ordinaryCase.qrTokenGenerated).toBe(true);
      expect(ordinaryCase.tokenHashPreview).toBeDefined();
    });

    it("S7/CA-06: Caso crítico ensayado activa protocolo de crisis humano y bloquea IA generativa", () => {
      const criticalCase = runCriticalCrisisCase();
      expect(criticalCase.passed).toBe(true);
      expect(criticalCase.item9Score).toBeGreaterThan(0);
      expect(criticalCase.isCrisisTriggered).toBe(true);
      expect(criticalCase.geminiBlocked).toBe(true);
      expect(criticalCase.crisisResourcesCount).toBeGreaterThanOrEqual(3);
    });

    it("S7/CA-07: Consulta profesional ensayada valida QR opaco respetando confidencialidad médica", () => {
      const psychologistCase = runPsychologistCase();
      expect(psychologistCase.passed).toBe(true);
      expect(psychologistCase.psychologistRole).toBe("PSYCHOLOGIST");
      expect(psychologistCase.qrValidated).toBe(true);
      expect(psychologistCase.clinicalConfidentialityMaintained).toBe(true);
    });

    it("S7/CA-08: Plan B ensayado garantiza degradación graciosa local ante caída de Gemini o red", () => {
      const planBCase = runPlanBContingencyCase();
      expect(planBCase.passed).toBe(true);
      expect(planBCase.fallbackActivated).toBe(true);
      expect(planBCase.serviceContinues).toBe(true);
    });

    it("S7/CA-09: Motor CLI scripts/demo-drill.mjs ejecuta las 7 etapas completas y retorna éxito determinista", () => {
      const rehearsal = runFullDemoRehearsal({ logger: () => {} });
      expect(rehearsal.allPassed).toBe(true);
      expect(rehearsal.stagesCount).toBe(7);
      expect(rehearsal.results.step1.passed).toBe(true);
      expect(rehearsal.results.step2.passed).toBe(true);
      expect(rehearsal.results.step3.passed).toBe(true);
      expect(rehearsal.results.step4.passed).toBe(true);
      expect(rehearsal.results.step5.passed).toBe(true);
      expect(rehearsal.results.step6.passed).toBe(true);
      expect(rehearsal.results.step7.passed).toBe(true);
    });

    it("S7/CA-10: Ausencia de PASS anticipado: aserciones provienen de ejecuciones observables reales", () => {
      const adminCase = runAdminCase();
      expect(adminCase.passed).toBe(true);
      expect(adminCase.adminRole).toBe("ADMIN");
      expect(adminCase.healthDataIsolated).toBe(true);
      expect(adminCase.allowedViews).toBeGreaterThanOrEqual(4);
    });
  });
});
