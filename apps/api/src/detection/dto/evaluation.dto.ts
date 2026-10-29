import { z } from "zod";
import { PHQ9_ITEM_CODES, GAD7_ITEM_CODES } from "@campusmente/contracts";

/**
 * Esquema Zod para la evaluación y cómputo de PHQ-9.
 * RF-RULE-01/CA-01: Exige los 9 ítems completos con valores 0 a 3.
 * RF-RULE-01/CA-02: Permite respuestas complementarias opcionales.
 */
export const phq9EvaluationDtoSchema = z.object({
  responses: z
    .record(
      z.string(),
      z
        .number({ required_error: "El valor del ítem es requerido" })
        .int("Cada respuesta debe ser un número entero")
        .min(0, "El valor mínimo de respuesta es 0")
        .max(3, "El valor máximo de respuesta es 3"),
    )
    .refine(
      (responses) => {
        return PHQ9_ITEM_CODES.every(
          (code) => responses[code] !== undefined && responses[code] !== null,
        );
      },
      {
        message:
          "La evaluación requiere las respuestas completas de los 9 ítems del PHQ-9 (phq9_1 a phq9_9).",
      },
    ),
  complementaryResponses: z
    .record(z.string(), z.union([z.string(), z.number()]))
    .optional(),
});

export type PHQ9EvaluationDto = z.infer<typeof phq9EvaluationDtoSchema>;

/**
 * Esquema Zod para la evaluación y cómputo de GAD-7.
 * RF-RULE-02/CA-01: Exige los 7 ítems completos con valores 0 a 3.
 * RF-RULE-02/CA-02: Permite respuestas complementarias opcionales.
 */
export const gad7EvaluationDtoSchema = z.object({
  responses: z
    .record(
      z.string(),
      z
        .number({ required_error: "El valor del ítem es requerido" })
        .int("Cada respuesta debe ser un número entero")
        .min(0, "El valor mínimo de respuesta es 0")
        .max(3, "El valor máximo de respuesta es 3"),
    )
    .refine(
      (responses) => {
        return GAD7_ITEM_CODES.every(
          (code) => responses[code] !== undefined && responses[code] !== null,
        );
      },
      {
        message:
          "La evaluación requiere las respuestas completas de los 7 ítems del GAD-7 (gad7_1 a gad7_7).",
      },
    ),
  complementaryResponses: z
    .record(z.string(), z.union([z.string(), z.number()]))
    .optional(),
});

export type GAD7EvaluationDto = z.infer<typeof gad7EvaluationDtoSchema>;

