import { z } from "zod";

/**
 * Esquema de validación para desactivación de cuenta de usuario (CM-IDN-012 / RF-AUTH-08/CA-01)
 */
export const deactivateAccountSchema = z
  .object({
    confirmation: z
      .string({
        required_error: "La confirmación de desactivación es obligatoria",
      })
      .trim()
      .refine(
        (val) =>
          val.toUpperCase() === "CONFIRMAR_DESACTIVACION" ||
          val.toUpperCase() === "DESACTIVAR",
        {
          message:
            'Para desactivar la cuenta debes confirmar explícitamente ingresando "CONFIRMAR_DESACTIVACION" o "DESACTIVAR" (RF-AUTH-08/CA-01)',
        },
      ),
    reason: z
      .string({
        invalid_type_error: "El motivo debe ser texto",
      })
      .trim()
      .max(255, "El motivo no puede superar 255 caracteres")
      .optional(),
  })
  .strict();

export type DeactivateAccountInput = z.infer<typeof deactivateAccountSchema>;

/**
 * Esquema de validación para solicitud de eliminación/purga demo (CM-IDN-012 / RF-AUTH-08/CA-01, RNF-PRI-05)
 */
export const deletionRequestSchema = z
  .object({
    confirmation: z
      .string({
        required_error:
          "La confirmación de solicitud de eliminación es obligatoria",
      })
      .trim()
      .refine(
        (val) =>
          val.toUpperCase() === "CONFIRMAR_ELIMINACION" ||
          val.toUpperCase() === "ELIMINAR",
        {
          message:
            'Para solicitar la eliminación debes confirmar explícitamente ingresando "CONFIRMAR_ELIMINACION" o "ELIMINAR" (RF-AUTH-08/CA-01)',
        },
      ),
    reason: z
      .string({
        invalid_type_error: "El motivo debe ser texto",
      })
      .trim()
      .max(255, "El motivo no puede superar 255 caracteres")
      .optional(),
  })
  .strict();

export type DeletionRequestInput = z.infer<typeof deletionRequestSchema>;
