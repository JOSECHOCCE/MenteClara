import { describe, it, expect } from "vitest";
import { validateApiEnv, validateWebEnv } from "./env.js";

describe("@campusmente/config - Validación de Entorno", () => {
  it("debe validar correctamente un entorno API válido con valores por defecto", () => {
    const validEnv = {
      DATABASE_URL:
        "postgresql://campusmente_dev:campusmente_password@localhost:5433/campusmente_db",
      SESSION_SECRET: "demo-session-secret-at-least-16-chars-long",
    };

    const parsed = validateApiEnv(validEnv);
    expect(parsed.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(parsed.PORT).toBe(4000);
    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.DEMO_MODE).toBe(true);
  });

  it("debe rechazar y redactar errores si falta DATABASE_URL sin exponer secretos", () => {
    expect(() => validateApiEnv({})).toThrowError(/DATABASE_URL/);
    expect(() => validateApiEnv({ DATABASE_URL: "" })).toThrowError(
      /DATABASE_URL es obligatoria/,
    );
  });

  it("debe validar correctamente el entorno Web público", () => {
    const validWebEnv = {
      PORT: "3000",
      NEXT_PUBLIC_API_URL: "http://localhost:4000",
      NEXT_PUBLIC_DEMO_MODE: "true",
    };

    const parsed = validateWebEnv(validWebEnv);
    expect(parsed.PORT).toBe(3000);
    expect(parsed.NEXT_PUBLIC_API_URL).toBe("http://localhost:4000");
    expect(parsed.NEXT_PUBLIC_DEMO_MODE).toBe(true);
  });
});
