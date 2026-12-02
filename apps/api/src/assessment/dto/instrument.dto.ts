import { z } from "zod";
import {
  InstrumentCode,
  InstrumentCategory,
  InstrumentVersionStatus,
  validateInstrumentItemsOrder,
  hasUniqueItemCodes,
} from "@campusmente/contracts";

/**
 * Esquema de opción de escala de respuesta.
 */
export const scaleOptionDtoSchema = z.object({
  value: z.union([z.number(), z.string()]),
  label: z.string().min(1, "La etiqueta de la opción es obligatoria"),
  description: z.string().optional(),
});

export type ScaleOptionDto = z.infer<typeof scaleOptionDtoSchema>;

/**
 * Esquema de ítem individual de un instrumento.
 */
export const instrumentItemDtoSchema = z.object({
  itemCode: z.string().min(1, "El código del ítem es obligatorio"),
  order: z.number().int().positive("El orden debe ser un entero positivo"),
  questionText: z.string().min(1, "El texto de la pregunta es obligatorio"),
  isRequired: z.boolean(),
  isCriticalSignal: z.boolean().optional(),
  isComplementary: z.boolean().optional(),
  allowPreferNotToAnswer: z.boolean().optional(),
  options: z
    .array(scaleOptionDtoSchema)
    .min(1, "Debe incluir al menos una opción de escala"),
});

export type InstrumentItemDto = z.infer<typeof instrumentItemDtoSchema>;

/**
 * Esquema de creación de versión de instrumento.
 * RF-EVAL-02, RF-EVAL-03, RF-EVAL-04: Fuente obligatoria, ítems únicos y ordenados.
 */
export const createInstrumentVersionDtoSchema = z
  .object({
    title: z.string().min(1, "El título es obligatorio").max(200),
    description: z.string().optional(),
    instructions: z.string().min(1, "Las instrucciones son obligatorias"),
    referencePeriod: z
      .string()
      .min(1, "El periodo de referencia es obligatorio"),
    language: z.string().min(2).max(10).default("es"),
    sourceReference: z
      .string({
        required_error:
          "La fuente bibliográfica o clínica es obligatoria (RF-CONT-06/CA-01)",
      })
      .trim()
      .min(1, "La fuente bibliográfica o clínica no puede estar vacía"),
    isDemo: z.boolean().default(false),
    status: z
      .nativeEnum(InstrumentVersionStatus)
      .default(InstrumentVersionStatus.DRAFT),
    scaleOptions: z
      .array(scaleOptionDtoSchema)
      .min(1, "Debe definir las opciones de escala"),
    items: z
      .array(instrumentItemDtoSchema)
      .min(1, "Debe incluir al menos un ítem"),
  })
  .superRefine((data, ctx) => {
    if (!validateInstrumentItemsOrder(data.items)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Los ítems deben estar ordenados de forma estrictamente correlativa desde 1 hasta N",
        path: ["items"],
      });
    }
    if (!hasUniqueItemCodes(data.items)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cada ítem debe tener un código único no repetido",
        path: ["items"],
      });
    }
  });

export type CreateInstrumentVersionDto = z.infer<
  typeof createInstrumentVersionDtoSchema
>;

/**
 * Esquema de respuesta para el catálogo activo de instrumentos (/instruments/active).
 */
export const activeInstrumentResponseDtoSchema = z.object({
  code: z.nativeEnum(InstrumentCode),
  name: z.string(),
  title: z.string(),
  description: z.string().optional(),
  category: z.nativeEnum(InstrumentCategory),
  versionNumber: z.number().int(),
  instructions: z.string(),
  referencePeriod: z.string(),
  language: z.string(),
  sourceReference: z.string(),
  isDemo: z.boolean(),
  isComplementary: z.boolean().optional(),
  scaleOptions: z.array(scaleOptionDtoSchema),
  items: z.array(instrumentItemDtoSchema),
});

export type ActiveInstrumentResponseDto = z.infer<
  typeof activeInstrumentResponseDtoSchema
>;
