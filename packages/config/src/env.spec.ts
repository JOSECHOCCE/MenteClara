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

  it("debe redactar errores de validación sin filtrar valores sensibles en el mensaje de error", () => {
    const sensitiveValue = "secret-123";
    try {
      validateApiEnv({
        DATABASE_URL: "postgresql://localhost:5433/db",
        SESSION_SECRET: sensitiveValue, // demasiado corto (< 16 caracteres)
      });
      expect.fail("Debió lanzar un error de validación");
    } catch (err: unknown) {
      const error = err as Error;
      expect(error.message).toContain("SESSION_SECRET");
      expect(error.message).not.toContain(sensitiveValue); // ¡Jamás se imprime el input recibido!
    }
  });

  it("debe aislar estrictamente el entorno web sin exponer variables privadas ni secretos", () => {
    const mixedEnv = {
      PORT: "3000",
      NEXT_PUBLIC_API_URL: "http://localhost:4000",
      DATABASE_URL: "postgresql://secret-db:5432/db",
      SESSION_SECRET: "secret-key-that-must-never-be-in-web",
    };

    const parsed = validateWebEnv(mixedEnv);
    expect(parsed).not.toHaveProperty("DATABASE_URL");
    expect(parsed).not.toHaveProperty("SESSION_SECRET");
    expect(parsed.NEXT_PUBLIC_API_URL).toBe("http://localhost:4000");
  });
});
