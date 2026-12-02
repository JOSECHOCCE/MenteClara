import { z } from "zod";
import { CrisisContactChannel } from "@campusmente/contracts";

export const emergencyContactDtoSchema = z.object({
  id: z.string().uuid().optional(),
  name: z
    .string()
    .trim()
    .min(2, "El nombre del contacto debe tener al menos 2 caracteres.")
    .max(150),
  phone: z
    .string()
    .trim()
    .min(3, "El número de teléfono debe tener al menos 3 dígitos.")
    .max(100),
  secondaryPhone: z.string().trim().max(100).optional(),
  channelType: z.nativeEnum(CrisisContactChannel, {
    errorMap: () => ({ message: "Canal de contacto no reconocido." }),
  }),
  availability: z
    .string()
    .trim()
    .min(2, "La disponibilidad es requerida.")
    .max(150),
  address: z.string().trim().max(500).optional(),
  free: z.boolean().default(true),
  source: z
    .string()
    .trim()
    .min(3, "La fuente institucional del contacto es obligatoria.")
    .max(500),
  validatedAt: z.union([z.string().datetime(), z.date()]).optional(),
  validatedByUserId: z.string().uuid().optional(),
  isDemo: z.boolean().default(false),
  priorityOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export type EmergencyContactDto = z.infer<typeof emergencyContactDtoSchema>;

export const createCrisisProtocolDtoSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "El código del protocolo debe tener al menos 3 caracteres.")
    .max(50)
    .regex(
      /^[A-Z0-9_-]+$/,
      "El código debe contener solo letras mayúsculas, números, guiones y guiones bajos.",
    ),
  title: z
    .string()
    .trim()
    .min(3, "El título debe tener al menos 3 caracteres.")
    .max(200),
  description: z.string().trim().max(2000).optional(),
  generalGuidance: z
    .string()
    .trim()
    .min(10, "La guía general debe tener al menos 10 caracteres."),
  immediateSteps: z
    .array(z.string().trim().min(3, "Cada paso inmediato debe ser claro."))
    .min(1, "Debe incluir al menos un paso secuencial de auxilio inmediato."),
  sourceReference: z
    .string()
    .trim()
    .min(5, "La fuente o referencia institucional es obligatoria."),
  isDemo: z.boolean().default(false),
  contacts: z.array(emergencyContactDtoSchema).default([]),
});

export type CreateCrisisProtocolDto = z.infer<
  typeof createCrisisProtocolDtoSchema
>;

export const createCrisisProtocolVersionDtoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "El título debe tener al menos 3 caracteres.")
    .max(200),
  generalGuidance: z
    .string()
    .trim()
    .min(10, "La guía general debe tener al menos 10 caracteres."),
  immediateSteps: z
    .array(z.string().trim().min(3, "Cada paso inmediato debe ser claro."))
    .min(1, "Debe incluir al menos un paso secuencial de auxilio inmediato."),
  sourceReference: z
    .string()
    .trim()
    .min(5, "La fuente o referencia institucional es obligatoria."),
  isDemo: z.boolean().default(false),
  contacts: z.array(emergencyContactDtoSchema).default([]),
});

export type CreateCrisisProtocolVersionDto = z.infer<
  typeof createCrisisProtocolVersionDtoSchema
>;

export const updateCrisisProtocolVersionDtoSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  generalGuidance: z.string().trim().min(10).optional(),
  immediateSteps: z.array(z.string().trim().min(3)).min(1).optional(),
  sourceReference: z.string().trim().min(5).optional(),
  isDemo: z.boolean().optional(),
  contacts: z.array(emergencyContactDtoSchema).optional(),
});

export type UpdateCrisisProtocolVersionDto = z.infer<
  typeof updateCrisisProtocolVersionDtoSchema
>;
