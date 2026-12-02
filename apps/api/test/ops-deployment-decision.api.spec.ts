import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const MONOREPO_ROOT = path.resolve(__dirname, "../../..");

describe("Estrategia de Hosting y Correo para Demo Externa (CM-OPS-001 / Spec S1)", () => {
  // ----------------------------------------------------------------------------------------
  // 1. Verificación de ADR-018: Proveedor de Correo Electrónico
  // ----------------------------------------------------------------------------------------
  describe("1. ADR-018: Proveedor de Correo para Demo y Recuperación de Contraseña", () => {
    const adr018Path = path.join(
      MONOREPO_ROOT,
      "docs/decisiones/ADR-018-proveedor-correo-demo.md",
    );

    it("S1/CA-01: El documento ADR-018 debe existir y estar en estado Aceptado", () => {
      expect(fs.existsSync(adr018Path)).toBe(true);
      const content = fs.readFileSync(adr018Path, "utf-8");
      expect(content).toContain("Estado");
      expect(content).toContain("Aceptado");
      expect(content).toContain("Jose Yaranga");
    });

    it("S1/CA-02: ADR-018 define adaptador local capturado como base ($0) y Resend/Brevo como candidato externo", () => {
      const content = fs.readFileSync(adr018Path, "utf-8");
      expect(content).toMatch(/CapturedEmailAdapter|Mailpit/i);
      expect(content).toContain("Resend");
      expect(content).toMatch(/Brevo|Sendinblue/i);
      expect(content).toContain("$0.00");
    });

    it("S1/CA-03: ADR-018 prohíbe taxativamente la inclusión de datos clínicos y PII en correos electrónicos", () => {
      const content = fs.readFileSync(adr018Path, "utf-8");
      expect(content).toMatch(/PHQ-?9|GAD-?7/i);
      expect(content).toMatch(/prohíbe|prohibición/i);
      expect(content).toMatch(/reset-password\?token=/i);
    });
  });

  // ----------------------------------------------------------------------------------------
  // 2. Verificación de ADR-019: Plataforma de Despliegue y Hosting
  // ----------------------------------------------------------------------------------------
  describe("2. ADR-019: Plataforma de Despliegue, Contenedorización y pgvector", () => {
    const adr019Path = path.join(
      MONOREPO_ROOT,
      "docs/decisiones/ADR-019-plataforma-despliegue-demo.md",
    );

    it("S1/CA-04: El documento ADR-019 debe existir y estar en estado Aceptado", () => {
      expect(fs.existsSync(adr019Path)).toBe(true);
      const content = fs.readFileSync(adr019Path, "utf-8");
      expect(content).toContain("Estado");
      expect(content).toContain("Aceptado");
      expect(content).toContain("Jose Yaranga");
    });

    it("S1/CA-05: ADR-019 fija Docker Compose multi-stage como base de Fase 1 ($0) y evalúa PaaS en la nube", () => {
      const content = fs.readFileSync(adr019Path, "utf-8");
      expect(content).toContain("Docker Compose");
      expect(content).toMatch(/Railway|Render/i);
      expect(content).toContain("pgvector");
      expect(content).toContain("$0.00");
    });

    it("S1/CA-06: ADR-019 establece que credenciales/destino faltantes en la nube son bloqueo externo, no del desarrollo (Spec S1)", () => {
      const content = fs.readFileSync(adr019Path, "utf-8");
      expect(content).toContain("DESTINO-AUTORIZADO");
      expect(content).toMatch(/bloqueo del despliegue externo/i);
      expect(content).toMatch(/no del desarrollo|jamás bloquee el desarrollo/i);
    });

    it("S1/CA-07: ADR-019 exige aislamiento estricto de HTTPS, SameSite=Strict/Lax y variables de entorno", () => {
      const content = fs.readFileSync(adr019Path, "utf-8");
      expect(content).toContain("HTTPS");
      expect(content).toMatch(/SameSite=(Strict|Lax)/i);
      expect(content).toContain("DATABASE_URL");
      expect(content).toContain("JWT_SECRET");
    });
  });

  // ----------------------------------------------------------------------------------------
  // 3. Trazabilidad en Registro Centralizado y Documentos Maestros
  // ----------------------------------------------------------------------------------------
  describe("3. Trazabilidad en Registro Central y docs/08-adr-campusmente.md", () => {
    it("S1/CA-08: registro.json debe contener ADR-018 y ADR-019 con status ACEPTADA", () => {
      const registroPath = path.join(
        MONOREPO_ROOT,
        "docs/decisiones/registro.json",
      );
      expect(fs.existsSync(registroPath)).toBe(true);
      const registro = JSON.parse(fs.readFileSync(registroPath, "utf-8"));

      const adr018 = registro.find((r: { id: string }) => r.id === "ADR-018");
      expect(adr018).toBeDefined();
      expect(adr018.status).toBe("ACEPTADA");
      expect(adr018.applies_to).toContain("CM-OPS-001");

      const adr019 = registro.find((r: { id: string }) => r.id === "ADR-019");
      expect(adr019).toBeDefined();
      expect(adr019.status).toBe("ACEPTADA");
      expect(adr019.applies_to).toContain("CM-OPS-001");
    });

    it("S1/CA-09: docs/08-adr-campusmente.md debe registrar ADR-018 y ADR-019 como Aceptados", () => {
      const doc08Path = path.join(MONOREPO_ROOT, "docs/08-adr-campusmente.md");
      const content = fs.readFileSync(doc08Path, "utf-8");
      expect(content).toMatch(/ADR-018.*Aceptado/i);
      expect(content).toMatch(/ADR-019.*Aceptado/i);
      expect(content).toContain(
        "ADR-018/019 — Hosting y Correo para Despliegue y Demostración",
      );
    });
  });
});
