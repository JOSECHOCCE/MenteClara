import { z } from "zod";
import {
  PHQ9_ITEM_CODES,
  GAD7_ITEM_CODES,
  OrientationLevel,
} from "@campusmente/contracts";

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

/**
 * Esquema Zod para la solicitud de explicación orientativa versionada.
 * RF-RULE-03, RF-RULE-04.
 */
export const explainEvaluationDtoSchema = z.object({
  instrumentCode: z.enum(["PHQ9", "GAD7"], {
    errorMap: () => ({
      message: "El código de instrumento debe ser 'PHQ9' o 'GAD7'",
    }),
  }),
  totalScore: z
    .number({ required_error: "El puntaje total es obligatorio" })
    .int("El puntaje total debe ser un número entero")
    .min(0, "El puntaje total no puede ser negativo"),
  severityLevel: z.nativeEnum(OrientationLevel, {
    errorMap: () => ({ message: "Nivel de severidad orientativo inválido" }),
  }),
  criticalSignalDetected: z.boolean().optional(),
  criticalItemScore: z.number().int().min(0).max(3).optional(),
});

export type ExplainEvaluationDto = z.infer<typeof explainEvaluationDtoSchema>;
