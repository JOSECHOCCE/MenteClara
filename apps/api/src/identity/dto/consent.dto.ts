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
        message:
          "El código de consentimiento no es válido (debe ser GENERAL_PRIVACY, LLM_LIMITS o QR_SHARING)",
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

/**
 * Esquema de validación para revocar un consentimiento informado (CM-IDN-011 / RF-AUTH-07, HU-AUTH-05)
 */
export const revokeConsentSchema = z
  .object({
    consentCode: z
      .string({
        required_error: "El código de consentimiento es obligatorio",
        invalid_type_error: "El código de consentimiento debe ser texto",
      })
      .trim()
      .refine((val) => isConsentCodeValid(val), {
        message:
          "El código de consentimiento no es válido (debe ser GENERAL_PRIVACY, LLM_LIMITS o QR_SHARING)",
      }),
    reason: z
      .string({
        invalid_type_error: "El motivo de revocación debe ser texto",
      })
      .trim()
      .max(255, "El motivo de revocación no puede superar 255 caracteres")
      .optional(),
  })
  .strict();

export type RevokeConsentInput = z.infer<typeof revokeConsentSchema>;
