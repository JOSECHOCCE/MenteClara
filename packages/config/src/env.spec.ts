import { describe, it, expect } from "vitest";
import { validateApiEnv, validateWebEnv, getGoogleOidcConfig } from "./env.js";

describe("Google OIDC configuration", () => {
  const base = { DATABASE_URL: "postgresql://localhost/test" };
  const google = {
    GOOGLE_OIDC_CLIENT_ID: "fixture-client",
    GOOGLE_OIDC_CLIENT_SECRET: "fixture-private-value",
    GOOGLE_OIDC_REDIRECT_URI: "http://localhost:3000/api/auth/google/callback",
  };

  it("fails closed for absent or partial configuration", () => {
    expect(getGoogleOidcConfig(validateApiEnv(base))).toBeNull();
    for (const key of Object.keys(google)) {
      expect(
        getGoogleOidcConfig(
          validateApiEnv({
            ...base,
            [key]: google[key as keyof typeof google],
          }),
        ),
      ).toBeNull();
    }
    expect(
      getGoogleOidcConfig(validateApiEnv({ ...base, ...google })),
    ).not.toBeNull();
  });

  it.each([
    "http://example.com/api/auth/google/callback",
    "https://example.com/wrong",
    "https://example.com/api/auth/google/callback?next=evil",
    "https://user:pass@example.com/api/auth/google/callback",
    "https://example.com/api/auth/google/callback#fragment",
  ])(
    "rejects unsafe configured redirects without leaking values: %s",
    (uri) => {
      expect(() =>
        validateApiEnv({ ...base, ...google, GOOGLE_OIDC_REDIRECT_URI: uri }),
      ).toThrow();
      try {
        validateApiEnv({ ...base, ...google, GOOGLE_OIDC_REDIRECT_URI: uri });
      } catch (error) {
        expect(String(error)).not.toContain(uri);
        expect(String(error)).not.toContain(google.GOOGLE_OIDC_CLIENT_SECRET);
      }
    },
  );

  it("requires HTTPS in production and never exposes private Google configuration to web", () => {
    expect(() =>
      validateApiEnv({ ...base, ...google, NODE_ENV: "production" }),
    ).toThrow();
    expect(
      getGoogleOidcConfig(
        validateApiEnv({
          ...base,
          ...google,
          NODE_ENV: "production",
          GOOGLE_OIDC_REDIRECT_URI:
            "https://campus.example/api/auth/google/callback",
        }),
      ),
    ).not.toBeNull();
    expect(validateWebEnv(google)).not.toHaveProperty(
      "GOOGLE_OIDC_CLIENT_SECRET",
    );
  });
});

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
    expect(parsed.EMBEDDING_PROVIDER).toBe("google");
    expect(parsed.EMBEDDING_MODEL).toBe("text-embedding-004");
    expect(parsed.EMBEDDING_DIMENSION).toBe(768);
    expect(parsed.GEMINI_MODEL).toBe("gemini-1.5-flash");
  });

  it("debe garantizar que GEMINI_API_KEY jamás se expone al entorno público del frontend (web build sin key / RNF-PRI-06)", () => {
    const rawWebEnv = {
      GEMINI_API_KEY: "secret-key-that-must-never-reach-client",
      NEXT_PUBLIC_API_URL: "http://localhost:4000",
    };
    const parsedWeb = validateWebEnv(rawWebEnv);
    expect(
      (parsedWeb as Record<string, unknown>).GEMINI_API_KEY,
    ).toBeUndefined();
    expect(parsedWeb).not.toHaveProperty("GEMINI_API_KEY");
  });

  it("debe permitir configurar el proveedor sintético determinista de embeddings para CI/testing", () => {
    const syntheticEnv = {
      DATABASE_URL: "postgresql://localhost:5433/db",
      SESSION_SECRET: "demo-session-secret-at-least-16-chars-long",
      EMBEDDING_PROVIDER: "synthetic",
      EMBEDDING_MODEL: "synthetic-hash-768",
      EMBEDDING_DIMENSION: "768",
    };

    const parsed = validateApiEnv(syntheticEnv);
    expect(parsed.EMBEDDING_PROVIDER).toBe("synthetic");
    expect(parsed.EMBEDDING_MODEL).toBe("synthetic-hash-768");
    expect(parsed.EMBEDDING_DIMENSION).toBe(768);
  });

  it("debe rechazar una dimensión de embeddings incompatible con el modelo configurado", () => {
    expect(() =>
      validateApiEnv({
        DATABASE_URL: "postgresql://localhost:5433/db",
        SESSION_SECRET: "demo-session-secret-at-least-16-chars-long",
        EMBEDDING_MODEL: "text-embedding-004",
        EMBEDDING_DIMENSION: "1536", // dimensión incompatible
      }),
    ).toThrowError(/La dimensión configurada debe ser 768/);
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

  describe("Rechazo de placeholders en claves y secretos (CM-OPS-005 / Spec S5)", () => {
    it.each([
      "YOUR_API_KEY",
      "your_gemini_api_key",
      "CHANGE_ME",
      "PLACEHOLDER",
      "TODO",
      "insert_key_here",
      "tu_clave_aqui",
    ])(
      "rechaza GEMINI_API_KEY con valor placeholder '%s' (Spec S5)",
      (placeholder) => {
        expect(() =>
          validateApiEnv({
            DATABASE_URL: "postgresql://localhost:5433/db",
            SESSION_SECRET: "valid-session-secret-32-bytes-long",
            GEMINI_API_KEY: placeholder,
          }),
        ).toThrowError(/GEMINI_API_KEY contiene un placeholder no válido/);
      },
    );

    it("rechaza SESSION_SECRET con placeholders obvios (Spec S5)", () => {
      expect(() =>
        validateApiEnv({
          DATABASE_URL: "postgresql://localhost:5433/db",
          SESSION_SECRET: "placeholder-secret-change-me",
        }),
      ).toThrowError(/SESSION_SECRET contiene un placeholder no seguro/);
    });

    it("establece la zona horaria predeterminada en America/Lima (RNF-COMP-06)", () => {
      const parsed = validateApiEnv({
        DATABASE_URL: "postgresql://localhost:5433/db",
        SESSION_SECRET: "valid-session-secret-32-bytes-long",
      });
      expect(parsed.TZ).toBe("America/Lima");
    });
  });
});
