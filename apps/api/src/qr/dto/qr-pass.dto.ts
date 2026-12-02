import { z } from "zod";
import {
  QrShareableField,
  QrPassStatus,
  QR_PREVIEW_EXPIRY_MINUTES,
  QR_PASS_DEFAULT_VALIDITY_DAYS,
  QrPassProjection,
} from "@campusmente/contracts";

export const createQrPassPreviewDtoSchema = z
  .object({
    selectedFields: z
      .array(z.nativeEnum(QrShareableField))
      .min(
        1,
        "Debe seleccionar al menos un campo para compartir en el pase QR",
      ),
    preparationSheetId: z.string().uuid().optional(),
    assessmentId: z.string().uuid().optional(),
    consentVersion: z.string().min(1).default("1.0"),
  })
  .strict();

export type CreateQrPassPreviewDto = z.infer<
  typeof createQrPassPreviewDtoSchema
>;

export const confirmQrPassDtoSchema = z
  .object({
    previewId: z.string().uuid(),
    confirmed: z.literal(true, {
      errorMap: () => ({
        message: "Debe confirmar explícitamente la creación del pase QR",
      }),
    }),
  })
  .strict();

export type ConfirmQrPassDto = z.infer<typeof confirmQrPassDtoSchema>;

export const revokeQrPassDtoSchema = z
  .object({
    confirmed: z.literal(true, {
      errorMap: () => ({
        message: "Debe confirmar explícitamente la revocación del pase QR",
      }),
    }),
    reason: z.string().max(500).optional(),
  })
  .strict();

export type RevokeQrPassDto = z.infer<typeof revokeQrPassDtoSchema>;

export const listQrPassesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListQrPassesQueryDto = z.infer<typeof listQrPassesQuerySchema>;

export {
  QrShareableField,
  QrPassStatus,
  QR_PREVIEW_EXPIRY_MINUTES,
  QR_PASS_DEFAULT_VALIDITY_DAYS,
  QrPassProjection,
};
