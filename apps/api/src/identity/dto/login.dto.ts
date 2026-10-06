import { z } from "zod";

/**
 * Esquema Zod para autenticación de usuarios (RF-AUTH-03, RNF-SEC-09)
 * Lista blanca estricta para mitigar ataques de inyección de parámetros.
 */
export const loginSchema = z
  .object({
    email: z
      .string({
        required_error: "El correo electrónico es obligatorio",
        invalid_type_error: "El correo electrónico debe ser texto",
      })
      .trim()
      .min(1, "El correo electrónico es obligatorio"),
    password: z
      .string({
        required_error: "La contraseña es obligatoria",
        invalid_type_error: "La contraseña debe ser texto",
      })
      .min(1, "La contraseña es obligatoria"),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;
