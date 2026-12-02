import { z } from "zod";
import { SimulatorEventCode } from "@campusmente/contracts";

/**
 * Esquema de validación estricto para eventos técnicos de avance del simulador.
 * RNF-SEC-04, RF-SIM-07/CA-01: Prohibición de texto libre y datos clínicos mediante .strict().
 */
export const recordSimulatorEventDtoSchema = z
  .object({
    eventId: z
      .string()
      .min(1, "El campo 'eventId' es requerido para garantizar idempotencia.")
      .max(100),
    eventCode: z.nativeEnum(SimulatorEventCode, {
      errorMap: () => ({
        message:
          "El campo 'eventCode' debe pertenecer al catálogo permitido: STAGE_VIEWED, SCENARIO_VIEWED, JOURNEY_STARTED, JOURNEY_COMPLETED.",
      }),
    }),
    stageCode: z.string().max(50).optional().nullable(),
    scenarioCode: z.string().max(80).optional().nullable(),
    stepNumber: z.number().int().min(1).max(20).optional().nullable(),
    contentVersion: z.string().max(30).optional().nullable(),
    clientTimestamp: z
      .string()
      .datetime({ offset: true })
      .optional()
      .nullable()
      .or(z.string().optional()),
  })
  .strict({
    message:
      "VIOLATION_DATA_MINIMIZATION: No se admiten propiedades adicionales o texto libre en eventos del simulador.",
  });

export type RecordSimulatorEventDto = z.infer<
  typeof recordSimulatorEventDtoSchema
>;
