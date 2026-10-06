import { z } from "zod";
import {
  IDENTITY_CONSTRAINTS,
  isValidEmail,
} from "@campusmente/contracts";

/**
 * Esquema Zod estricto para registro público de estudiantes (RF-AUTH-01, RF-AUTH-02, RNF-SEC-09)
 * Rechaza de forma determinista campos desconocidos o intentos de inyección de roles (forbidNonWhitelisted).
 */
export const registerStudentSchema = z
  .object({
    fullName: z
      .string({
        required_error: "El nombre completo es obligatorio",
        invalid_type_error: "El nombre completo debe ser texto",
      })
      .trim()
      .min(
        IDENTITY_CONSTRAINTS.MIN_FULL_NAME_LENGTH,
        `El nombre completo debe tener al menos ${IDENTITY_CONSTRAINTS.MIN_FULL_NAME_LENGTH} caracteres`,
      )
      .max(
        IDENTITY_CONSTRAINTS.MAX_FULL_NAME_LENGTH,
        `El nombre completo no puede exceder ${IDENTITY_CONSTRAINTS.MAX_FULL_NAME_LENGTH} caracteres`,
      ),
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
        message:
          "Formato de correo electrónico inválido (RF-AUTH-01/CA-02, RF-AUTH-02/CA-02)",
      }),
    password: z
      .string({
        required_error: "La contraseña es obligatoria",
        invalid_type_error: "La contraseña debe ser texto",
      })
      .min(
        IDENTITY_CONSTRAINTS.MIN_PASSWORD_LENGTH,
        `La contraseña debe tener al menos ${IDENTITY_CONSTRAINTS.MIN_PASSWORD_LENGTH} caracteres (RF-AUTH-01/CA-02)`,
      )
      .max(
        IDENTITY_CONSTRAINTS.MAX_PASSWORD_LENGTH,
        `La contraseña no puede exceder ${IDENTITY_CONSTRAINTS.MAX_PASSWORD_LENGTH} caracteres`,
      ),
  })
  .strict();

export type RegisterStudentInput = z.infer<typeof registerStudentSchema>;
