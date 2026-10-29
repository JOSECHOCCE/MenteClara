import { z } from "zod";

/**
 * Esquema de validación para iniciar un nuevo borrador de evaluación (CM-EVA-001)
 */
export const createAssessmentDraftDtoSchema = z
  .object({
    instrumentCodes: z.array(z.string()).min(1).optional(),
  })
  .strict();

export type CreateAssessmentDraftDto = z.infer<typeof createAssessmentDraftDtoSchema>;
