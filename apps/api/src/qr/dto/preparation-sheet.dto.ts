import { z } from "zod";
import { PreparationSheetSource } from "@campusmente/contracts";

export const createPreparationSheetDtoSchema = z.object({
  concerns: z
    .string()
    .max(2000, "El campo 'concerns' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  questions: z
    .string()
    .max(2000, "El campo 'questions' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  goals: z
    .string()
    .max(2000, "El campo 'goals' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  selectedTopicIds: z
    .array(z.string().min(1).max(50))
    .max(10, "Se permite seleccionar como máximo 10 temas psicoeducativos.")
    .default([])
    .optional(),
  source: z
    .nativeEnum(PreparationSheetSource)
    .default(PreparationSheetSource.MANUAL)
    .optional(),
});

export type CreatePreparationSheetDto = z.infer<
  typeof createPreparationSheetDtoSchema
>;

export const updatePreparationSheetDtoSchema = z.object({
  expectedRevision: z
    .number()
    .int()
    .min(
      1,
      "La revisión esperada debe ser mayor o igual a 1 para control de concurrencia optimista.",
    ),
  concerns: z
    .string()
    .max(2000, "El campo 'concerns' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  questions: z
    .string()
    .max(2000, "El campo 'questions' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  goals: z
    .string()
    .max(2000, "El campo 'goals' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  selectedTopicIds: z
    .array(z.string().min(1).max(50))
    .max(10, "Se permite seleccionar como máximo 10 temas psicoeducativos.")
    .optional(),
  source: z.nativeEnum(PreparationSheetSource).optional(),
});

export type UpdatePreparationSheetDto = z.infer<
  typeof updatePreparationSheetDtoSchema
>;

export const importDraftActionSchema = z.enum(["APPLY", "DISCARD"]);

export const importPreparationDraftDtoSchema = z.object({
  action: importDraftActionSchema,
  sheetId: z.string().uuid("sheetId debe ser un UUID válido.").optional(),
  expectedRevision: z
    .number()
    .int()
    .min(1, "La revisión esperada debe ser mayor o igual a 1.")
    .optional(),
  concerns: z
    .string()
    .max(2000, "El campo 'concerns' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  questions: z
    .string()
    .max(2000, "El campo 'questions' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  goals: z
    .string()
    .max(2000, "El campo 'goals' no debe superar los 2000 caracteres.")
    .optional()
    .nullable(),
  selectedTopicIds: z
    .array(z.string().min(1).max(50))
    .max(10, "Se permite seleccionar como máximo 10 temas psicoeducativos.")
    .optional(),
  hasManualEdits: z.boolean().default(false),
});

export type ImportPreparationDraftDto = z.infer<
  typeof importPreparationDraftDtoSchema
>;
