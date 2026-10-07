import { z } from "zod";
import {
  IDENTITY_CONSTRAINTS,
  isValidEmail,
  validatePasswordPolicy,
} from "@campusmente/contracts";

/**
 * Esquema para solicitud de recuperación de contraseña (POST /auth/forgot-password) (RF-AUTH-04, HU-AUTH-03)
 */
export const forgotPasswordSchema = z
  .object({
    email: z
      .string({
        required_error: "El correo electrónico es obligatorio",
        invalid_type_error: "El correo electrónico debe ser texto",
      })
      .trim()
      .min(1, "El correo electrónico es obligatorio")
      .max(
        IDENTITY_CONSTRAINTS.MAX_EMAIL_LENGTH,
        `El correo no puede exceder ${IDENTITY_CONSTRAINTS.MAX_EMAIL_LENGTH} caracteres`,
      )
      .refine((val) => isValidEmail(val), {
        message: "Formato de correo electrónico inválido",
      }),
  })
  .strict();

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

/**
 * Esquema para confirmación de restablecimiento de contraseña (POST /auth/reset-password) (RF-AUTH-04, HU-AUTH-03)
 */
export const resetPasswordSchema = z
  .object({
    token: z
      .string({
        required_error: "El token de restablecimiento es obligatorio",
        invalid_type_error: "El token de restablecimiento debe ser texto",
      })
      .trim()
      .min(16, "El token de restablecimiento no es válido")
      .max(256, "El token de restablecimiento excede la longitud permitida"),
    newPassword: z
      .string({
        required_error: "La nueva contraseña es obligatoria",
        invalid_type_error: "La nueva contraseña debe ser texto",
      })
      .refine((val) => validatePasswordPolicy(val).valid, {
        message: `La contraseña debe tener entre ${IDENTITY_CONSTRAINTS.MIN_PASSWORD_LENGTH} y ${IDENTITY_CONSTRAINTS.MAX_PASSWORD_LENGTH} caracteres (RF-AUTH-01/CA-02, RNF-SEC-02/CA-01)`,
      }),
  })
  .strict();

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
