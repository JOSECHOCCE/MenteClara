import { z } from "zod";
import { isConsentCodeValid } from "@campusmente/contracts";

/**
 * Esquema de validación para aceptar un consentimiento informado (CM-IDN-009 / RF-AUTH-06)
 */
export const acceptConsentSchema = z
  .object({
    consentCode: z
      .string({
        required_error: "El código de consentimiento es obligatorio",
        invalid_type_error: "El código de consentimiento debe ser texto",
      })
      .trim()
      .refine((val) => isConsentCodeValid(val), {
        message: "El código de consentimiento no es válido (debe ser GENERAL_PRIVACY, LLM_LIMITS o QR_SHARING)",
      }),
    version: z
      .string({
        required_error: "La versión del consentimiento es obligatoria",
        invalid_type_error: "La versión del consentimiento debe ser texto",
      })
      .trim()
      .min(1, "La versión no puede estar vacía")
      .max(30, "La versión no puede superar 30 caracteres"),
  })
  .strict();

export type AcceptConsentInput = z.infer<typeof acceptConsentSchema>;
