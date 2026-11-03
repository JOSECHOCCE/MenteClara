import { z } from "zod";

/**
 * Esquema de variables de entorno para el Backend (API)
 */
export const ApiEnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().default(4000),
    HOST: z.string().default("0.0.0.0"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL es obligatoria"),
    DEMO_MODE: z.coerce.boolean().default(true),
    SESSION_SECRET: z
      .string()
      .min(16, "SESSION_SECRET debe tener al menos 16 caracteres")
      .default("demo-session-secret-at-least-16-chars"),
    FRONTEND_URL: z.string().url().default("http://localhost:3000"),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default("gemini-1.5-flash"),
    EMBEDDING_PROVIDER: z.enum(["google", "synthetic"]).default("google"),
    EMBEDDING_MODEL: z.string().default("text-embedding-004"),
    EMBEDDING_DIMENSION: z.coerce.number().int().default(768),
    GOOGLE_OIDC_CLIENT_ID: z.string().trim().max(512).optional(),
    GOOGLE_OIDC_CLIENT_SECRET: z.string().trim().max(4096).optional(),
    GOOGLE_OIDC_REDIRECT_URI: z.string().max(2048).optional(),
  })
  .superRefine((env, ctx) => {
    if (
      (env.EMBEDDING_MODEL === "text-embedding-004" ||
        env.EMBEDDING_MODEL === "synthetic-hash-768") &&
      env.EMBEDDING_DIMENSION !== 768
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["EMBEDDING_DIMENSION"],
        message: "La dimensión configurada debe ser 768 para compatibilidad con pgvector y el modelo elegido",
      });
    }

    if (
      env.GOOGLE_OIDC_REDIRECT_URI &&
      !isGoogleOidcRedirectAllowed(env.GOOGLE_OIDC_REDIRECT_URI, env.NODE_ENV)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["GOOGLE_OIDC_REDIRECT_URI"],
        message: "Callback de Google no permitido",
      });
    }
  });

export type ApiEnv = z.infer<typeof ApiEnvSchema>;

export interface GoogleOidcConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function isGoogleOidcRedirectAllowed(
  uri: string,
  environment: string,
): boolean {
  try {
    const url = new URL(uri);
    const secure = url.protocol === "https:";
    const local =
      environment !== "production" &&
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return (
      (secure || local) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === "/api/auth/google/callback"
    );
  } catch {
    return false;
  }
}

/** Configuración privada del servidor; una configuración parcial no habilita Google. */
export function getGoogleOidcConfig(env: ApiEnv): GoogleOidcConfig | null {
  const {
    GOOGLE_OIDC_CLIENT_ID: clientId,
    GOOGLE_OIDC_CLIENT_SECRET: clientSecret,
    GOOGLE_OIDC_REDIRECT_URI: redirectUri,
  } = env;
  if (
    !clientId ||
    !clientSecret ||
    !redirectUri ||
    !isGoogleOidcRedirectAllowed(redirectUri, env.NODE_ENV)
  )
    return null;
  return { clientId, clientSecret, redirectUri };
}

/**
 * Esquema de variables de entorno públicas para el Frontend (Web)
 * Solo variables prefijadas con NEXT_PUBLIC_ se exponen al navegador.
 */
export const WebEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(3000),
  NEXT_PUBLIC_API_URL: z.string().url().default("http://localhost:4000"),
  NEXT_PUBLIC_DEMO_MODE: z.coerce.boolean().default(true),
});

export type WebEnv = z.infer<typeof WebEnvSchema>;

/**
 * Función segura para validar variables de entorno sin exponer valores de secretos en errores
 */
export function validateApiEnv(
  rawEnv: Record<string, unknown> = process.env,
): ApiEnv {
  const result = ApiEnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const redactedErrors = result.error.errors.map((err) => ({
      field: err.path.join("."),
      message: err.message,
      // NOTA: jamás se imprime err.input o valores recibidos para proteger secretos
    }));
    const errorMessage = `[Config Error] Error de validación de entorno API: ${JSON.stringify(redactedErrors)}`;
    throw new Error(errorMessage);
  }
  return result.data;
}

export function validateWebEnv(
  rawEnv: Record<string, unknown> = process.env,
): WebEnv {
  const result = WebEnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const redactedErrors = result.error.errors.map((err) => ({
      field: err.path.join("."),
      message: err.message,
    }));
    throw new Error(
      `[Config Error] Error de validación de entorno Web: ${JSON.stringify(redactedErrors)}`,
    );
  }
  return result.data;
}
