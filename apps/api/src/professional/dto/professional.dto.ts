import { z } from "zod";

/**
 * Esquema de validación estricto para consulta de pase QR por profesional (CM-PSY-003 / S2).
 * DOC-22 §6, §125: "POST /professional/qr-passes/consult acepta token en body".
 */
export const consultQrPassDtoSchema = z
  .object({
    token: z
      .string({
        required_error: "El token del pase QR es obligatorio",
      })
      .min(10, "El token debe tener al menos 10 caracteres")
      .max(256, "El token no puede exceder 256 caracteres")
      .trim(),
  })
  .strict();

export type ConsultQrPassDto = z.infer<typeof consultQrPassDtoSchema>;
