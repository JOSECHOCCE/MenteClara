import { z } from "zod";
import { UserRole, AccountStatus } from "@campusmente/contracts";

export const updateUserRoleSchema = z
  .object({
    role: z.nativeEnum(UserRole, {
      errorMap: () => ({ message: "Rol institucional inválido" }),
    }),
    clinicalAuthorizationEvidence: z
      .string()
      .max(255, { message: "La evidencia no puede exceder 255 caracteres" })
      .optional(),
    licenseNumber: z
      .string()
      .max(50, {
        message: "El número de colegiatura no puede exceder 50 caracteres",
      })
      .optional(),
  })
  .strict();

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;

export const updateUserStatusSchema = z
  .object({
    status: z.nativeEnum(AccountStatus, {
      errorMap: () => ({ message: "Estado de cuenta inválido" }),
    }),
    reason: z
      .string()
      .max(255, { message: "El motivo no puede exceder 255 caracteres" })
      .optional(),
  })
  .strict();

export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
