import { describe, it, expect } from "vitest";
import { tokens } from "./index.js";

describe("@campusmente/ui - Tokens de Diseño Accesibles (WCAG AA)", () => {
  it("debe definir la paleta de colores institucional", () => {
    expect(tokens.colors.primary[600]).toBe("#0d9488");
    expect(tokens.colors.neutral[900]).toBe("#0f172a");
  });

  it("debe reservar colores de crisis según ADR-003", () => {
    expect(tokens.colors.crisis[600]).toBe("#e11d48");
    expect(tokens.colors.crisis[700]).toBe("#be123c");
  });

  it("debe definir radios de borde consistentes", () => {
    expect(tokens.radius.sm).toBe("0.25rem");
    expect(tokens.radius.full).toBe("9999px");
  });
});
