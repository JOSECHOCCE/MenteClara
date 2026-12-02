import { z } from "zod";
import { ChecklistItemCategory } from "@campusmente/contracts";

export const createChecklistItemDtoSchema = z.object({
  text: z.string().min(1, "El texto del ítem no puede estar vacío.").max(500),
  isCompleted: z.boolean().default(false).optional(),
  displayOrder: z.number().int().min(1).max(100).default(1).optional(),
  category: z.nativeEnum(ChecklistItemCategory).optional().nullable(),
});

export const createSimulatorChecklistDtoSchema = z.object({
  title: z
    .string()
    .min(1)
    .max(200, "El título no debe superar los 200 caracteres.")
    .default("Mi lista de preparación")
    .optional(),
  reasonsToCommunicate: z.string().max(2000).optional().nullable(),
  questionsToAsk: z.string().max(2000).optional().nullable(),
  locationNotes: z.string().max(2000).optional().nullable(),
  validatedScheduleNotes: z.string().max(2000).optional().nullable(),
  requiredDocuments: z.string().max(2000).optional().nullable(),
  bringQrPass: z.boolean().default(false).optional(),
  items: z.array(createChecklistItemDtoSchema).max(50).optional(),
});

export type CreateSimulatorChecklistDto = z.infer<
  typeof createSimulatorChecklistDtoSchema
>;

export const updateChecklistItemDtoSchema = z.object({
  id: z.string().optional(),
  text: z.string().min(1, "El texto del ítem no puede estar vacío.").max(500),
  isCompleted: z.boolean().default(false),
  displayOrder: z.number().int().min(1).max(100),
  category: z.nativeEnum(ChecklistItemCategory).optional().nullable(),
});

export const updateSimulatorChecklistDtoSchema = z.object({
  expectedRevision: z
    .number()
    .int()
    .min(
      1,
      "La revisión esperada debe ser mayor o igual a 1 para control de concurrencia optimista.",
    ),
  title: z.string().min(1).max(200).optional(),
  reasonsToCommunicate: z.string().max(2000).optional().nullable(),
  questionsToAsk: z.string().max(2000).optional().nullable(),
  locationNotes: z.string().max(2000).optional().nullable(),
  validatedScheduleNotes: z.string().max(2000).optional().nullable(),
  requiredDocuments: z.string().max(2000).optional().nullable(),
  bringQrPass: z.boolean().optional(),
  items: z.array(updateChecklistItemDtoSchema).max(50).optional(),
});

export type UpdateSimulatorChecklistDto = z.infer<
  typeof updateSimulatorChecklistDtoSchema
>;
