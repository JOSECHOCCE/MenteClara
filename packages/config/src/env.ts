import { z } from "zod";

/**
 * Esquema de variables de entorno para el Backend (API)
 */
export const ApiEnvSchema = z.object({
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
});

export type ApiEnv = z.infer<typeof ApiEnvSchema>;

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
