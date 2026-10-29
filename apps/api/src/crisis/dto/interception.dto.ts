import { z } from "zod";
import { SECURITY_LIMITS } from "@campusmente/contracts";

export const evaluateStructuredAnswersDtoSchema = z.object({
  answers: z
    .array(
      z.object({
        itemCode: z.string().trim().min(1, "El código de ítem es obligatorio."),
        numericValue: z.number().int().min(0).max(3),
      }),
    )
    .min(1, "Debe enviar al menos una respuesta para evaluación."),
  isPartialDraft: z.boolean().default(false),
});

export type EvaluateStructuredAnswersDto = z.infer<
  typeof evaluateStructuredAnswersDtoSchema
>;

export const evaluateFreeTextDtoSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "El texto a evaluar no puede estar vacío.")
    .max(
      SECURITY_LIMITS.MAX_LLM_INPUT_LENGTH,
      `El texto no puede exceder los ${SECURITY_LIMITS.MAX_LLM_INPUT_LENGTH} caracteres.`,
    ),
});

export type EvaluateFreeTextDto = z.infer<typeof evaluateFreeTextDtoSchema>;
