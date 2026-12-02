import { z } from "zod";
import { CrisisTriggerSource } from "@campusmente/contracts";

/**
 * Esquema de validación para registrar un evento técnico de crisis (CM-CRI-004)
 * RF-CRISIS-06, HU-CRISIS-04, RNF-PRI-04: Respetando minimización de datos
 */
export const createCrisisEventDtoSchema = z
  .object({
    triggerSource: z.nativeEnum(CrisisTriggerSource),
    ruleCode: z.string().min(1, "El código de regla es obligatorio").max(100),
    protocolCode: z
      .string()
      .min(1, "El código de protocolo es obligatorio")
      .max(100),
    protocolVersion: z
      .number()
      .int()
      .positive("La versión debe ser un entero positivo"),
  })
  .strict(); // .strict() prohíbe explícitamente cualquier campo extra/narrativa

export type CreateCrisisEventDto = z.infer<typeof createCrisisEventDtoSchema>;

/**
 * Esquema de validación para confirmar visualización técnica de la guía de auxilio
 */
export const acknowledgeCrisisEventDtoSchema = z
  .object({
    routedToSafeResource: z.boolean().optional(),
  })
  .strict();

export type AcknowledgeCrisisEventDto = z.infer<
  typeof acknowledgeCrisisEventDtoSchema
>;
