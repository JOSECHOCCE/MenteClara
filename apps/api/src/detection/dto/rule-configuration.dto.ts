import { z } from "zod";
import { OrientationLevel, InstrumentCode } from "@campusmente/contracts";

/**
 * Esquema de rango de umbral orientativo.
 */
export const thresholdRangeDtoSchema = z.object({
  level: z.nativeEnum(OrientationLevel, {
    errorMap: () => ({ message: "Nivel de orientación inválido" }),
  }),
  minScore: z.number().int().min(0, "El puntaje mínimo no puede ser negativo"),
  maxScore: z.number().int().min(0, "El puntaje máximo no puede ser negativo"),
  title: z.string().min(1, "El título del umbral es obligatorio"),
  description: z.string().optional(),
  suggestedActions: z.array(z.string()).optional(),
});

export type ThresholdRangeDto = z.infer<typeof thresholdRangeDtoSchema>;

/**
 * DTO para creación de borrador de configuración de reglas.
 * RF-RULE-06: Fuente obligatoria, instrumento válido.
 */
export const createRuleConfigurationDtoSchema = z.object({
  instrumentCode: z.nativeEnum(InstrumentCode, {
    errorMap: () => ({ message: "Código de instrumento no válido" }),
  }),
  title: z.string().min(1, "El título es obligatorio").max(200),
  description: z.string().optional(),
  sourceReference: z
    .string({
      required_error:
        "La fuente bibliográfica o clínica es obligatoria (RF-CONT-06/CA-01)",
    })
    .trim()
    .min(1, "La fuente bibliográfica o clínica no puede estar vacía"),
  thresholds: z
    .array(thresholdRangeDtoSchema)
    .min(1, "Debe incluir al menos un rango de umbral"),
});

export type CreateRuleConfigurationDto = z.infer<
  typeof createRuleConfigurationDtoSchema
>;

/**
 * DTO para edición de borrador existente.
 */
export const updateRuleConfigurationDtoSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  sourceReference: z.string().trim().min(1).optional(),
  thresholds: z.array(thresholdRangeDtoSchema).min(1).optional(),
});

export type UpdateRuleConfigurationDto = z.infer<
  typeof updateRuleConfigurationDtoSchema
>;

/**
 * DTO para aprobación de configuración de reglas.
 * RF-RULE-06/CA-03 / DOC-22 §4: Exige evidencia o referencia de revisión.
 */
export const approveRuleConfigurationDtoSchema = z.object({
  reviewReference: z
    .string({
      required_error:
        "La referencia de revisión o evidencia clínica es obligatoria (DOC-22)",
    })
    .trim()
    .min(1, "La referencia de revisión no puede estar vacía"),
});

export type ApproveRuleConfigurationDto = z.infer<
  typeof approveRuleConfigurationDtoSchema
>;
