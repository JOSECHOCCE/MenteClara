import { z } from "zod";

/**
 * Esquema de validación para iniciar un nuevo borrador de evaluación (CM-EVA-001)
 */
export const createAssessmentDraftDtoSchema = z
  .object({
    instrumentCodes: z.array(z.string()).min(1).optional(),
  })
  .strict();

export type CreateAssessmentDraftDto = z.infer<
  typeof createAssessmentDraftDtoSchema
>;

/**
 * Esquema de validación para una respuesta individual en el borrador (CM-EVA-002 / RF-EVAL-06/CA-03)
 */
export const saveAssessmentAnswerItemSchema = z
  .object({
    instrumentCode: z
      .string()
      .min(1, "El código del instrumento es obligatorio."),
    itemCode: z.string().min(1, "El código del ítem es obligatorio."),
    numericValue: z.number().int().min(0).max(3).optional(),
    textValue: z.string().optional(),
    isPreferNotToAnswer: z.boolean().optional().default(false),
  })
  .strict()
  .refine(
    (data) =>
      data.isPreferNotToAnswer === true ||
      data.numericValue !== undefined ||
      (data.textValue !== undefined && data.textValue.trim().length > 0),
    {
      message:
        "Debe proporcionar una opción numérica válida, texto o indicar 'isPreferNotToAnswer'.",
    },
  );

/**
 * Esquema de validación para actualizar progresivamente un borrador con concurrencia optimista (CM-EVA-002 / RF-EVAL-05)
 */
export const saveAssessmentDraftDtoSchema = z
  .object({
    expectedRevision: z
      .number()
      .int()
      .min(1, "La revisión esperada debe ser mayor o igual a 1."),
    answers: z
      .array(saveAssessmentAnswerItemSchema)
      .min(1, "Debe enviar al menos una respuesta para guardar."),
  })
  .strict();

export type SaveAssessmentDraftDto = z.infer<
  typeof saveAssessmentDraftDtoSchema
>;
