import { z } from 'zod';
import { DimensionSchema, DimensionSeveritySchema, RiskLevelSchema } from './common.schemas';

/** Estado del ciclo de vida de un tamizaje híbrido (`docs/05` §2.3). */
export const ScreeningStatusSchema = z.enum([
  'SCORED',
  'AI_COMPLETED',
  'AI_FALLBACK',
  'CRISIS_LOCKED',
]);
export type ScreeningStatus = z.infer<typeof ScreeningStatusSchema>;

/** Micro-herramientas válidas que la IA puede recomendar (`docs/05` §4.2). */
export const RecommendedToolCodeSchema = z.enum([
  'BREATHING',
  'GROUNDING_54321',
  'COGNITIVE_REFRAMER',
  'ACADEMIC_UNBLOCKER',
]);
export type RecommendedToolCode = z.infer<typeof RecommendedToolCodeSchema>;

/** Entrada validada para `POST /api/v1/screenings` (`RF-EVA-01`, `RF-EVA-03`). */
export const CreateScreeningRequestSchema = z.object({
  gad7: z.array(z.number().int().min(0).max(3)).length(7),
  phq9: z.array(z.number().int().min(0).max(3)).length(9),
  burnoutUnsch: z.array(z.number().int().min(0).max(4)).length(5),
  sleepBrief: z.array(z.number().int().min(0).max(4)).length(4),
  safetyDirectConfirmation: z.union([z.literal(0), z.literal(1)]),
  triggersSelected: z.array(z.string().trim().min(2).max(60)).max(8).default([]),
  freeText: z.string().max(600).optional().nullable(),
});
export type CreateScreeningRequest = z.infer<typeof CreateScreeningRequestSchema>;

/**
 * Contrato `Zod` oficial de salida estructurada del análisis híbrido (`docs/05` §4.2).
 * El LLM tiene prohibido recalcular puntajes o emitir diagnósticos clínicos.
 */
export const ScreeningAiOutputSchema = z.object({
  studentView: z.object({
    empathicReflection: z.string().min(80).max(650),
    dimensionConnections: z.array(z.string().max(220)).min(1).max(3),
    recommendedTools: z.array(RecommendedToolCodeSchema).min(1).max(3),
    suggestUnschVisit: z.boolean(),
    practicalNextStep: z.string().min(30).max(240),
  }),
  psychologistBrief: z.object({
    tenSecondHeadline: z.string().min(30).max(180),
    primaryAcademicStressors: z.array(z.string().max(120)).max(4),
    contextualObservations: z.array(z.string().max(220)).min(1).max(3),
    consistencyNote: z.string().max(220),
    suggestedInterviewFocus: z.string().min(30).max(240),
  }),
});
export type ScreeningAiOutput = z.infer<typeof ScreeningAiOutputSchema>;

export const ScreeningDimensionDtoSchema = z.object({
  dimension: DimensionSchema,
  rawScore: z.number().int().min(0),
  maxScore: z.number().int().min(1),
  normalizedPct: z.number().min(0).max(100),
  severity: DimensionSeveritySchema,
  interpretationKey: z.string().min(1).max(80),
});
export type ScreeningDimensionDto = z.infer<typeof ScreeningDimensionDtoSchema>;

export const EmergencyContactDtoSchema = z.object({
  id: z.enum(['MINSA_113', 'SAMU_106', 'UNSCH_BIENESTAR']),
  label: z.string(),
  phone: z.string().nullable(),
  option: z.string().nullable(),
  availability: z.string(),
  description: z.string(),
});

export const CrisisContainmentProtocolDtoSchema = z.object({
  emergencyContacts: z.array(EmergencyContactDtoSchema),
  safetySteps: z.array(z.string()),
  groundingBreathing: z.string(),
});
export type CrisisContainmentProtocolDto = z.infer<typeof CrisisContainmentProtocolDtoSchema>;

export const CreateScreeningResponseSchema = z.object({
  screeningId: z.string().uuid(),
  status: ScreeningStatusSchema,
  overallRiskLevel: RiskLevelSchema,
  crisisDetected: z.boolean(),
  dimensions: z.array(ScreeningDimensionDtoSchema).length(5),
  aiAnalysis: z.object({
    status: z.enum(['PROCESSING', 'NOT_APPLICABLE']),
    streamUrl: z.string().nullable(),
  }),
  crisisProtocol: CrisisContainmentProtocolDtoSchema.nullable(),
  completedAt: z.string().datetime(),
});
export type CreateScreeningResponse = z.infer<typeof CreateScreeningResponseSchema>;

export const ListScreeningsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
export type ListScreeningsQuery = z.infer<typeof ListScreeningsQuerySchema>;

export const ScreeningStudentAiReportDtoSchema = z.object({
  empathicReflection: z.string(),
  dimensionConnections: z.array(z.string()),
  recommendedTools: z.array(RecommendedToolCodeSchema),
  suggestUnschVisit: z.boolean(),
  practicalNextStep: z.string(),
  ragChunkIds: z.array(z.string()),
  modelUsed: z.string(),
  tierUsed: z.string(),
  fallbackUsed: z.boolean(),
  createdAt: z.string().datetime(),
});
export type ScreeningStudentAiReportDto = z.infer<typeof ScreeningStudentAiReportDtoSchema>;

export const ScreeningListItemSchema = z.object({
  screeningId: z.string().uuid(),
  status: ScreeningStatusSchema,
  overallRiskLevel: RiskLevelSchema,
  crisisDetected: z.boolean(),
  triggersSelected: z.array(z.string()),
  dimensions: z.array(ScreeningDimensionDtoSchema),
  hasAiReport: z.boolean(),
  completedAt: z.string().datetime(),
});
export type ScreeningListItem = z.infer<typeof ScreeningListItemSchema>;

export const ListScreeningsResponseSchema = z.object({
  items: z.array(ScreeningListItemSchema),
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});
export type ListScreeningsResponse = z.infer<typeof ListScreeningsResponseSchema>;

export const ScreeningDetailResponseSchema = z.object({
  screeningId: z.string().uuid(),
  status: ScreeningStatusSchema,
  overallRiskLevel: RiskLevelSchema,
  crisisDetected: z.boolean(),
  schoolIdSnapshot: z.string().uuid(),
  academicCycleSnapshot: z.number().int().nullable(),
  triggersSelected: z.array(z.string()),
  dimensions: z.array(ScreeningDimensionDtoSchema),
  aiReport: ScreeningStudentAiReportDtoSchema.nullable(),
  crisis: z
    .object({
      triggerSource: z.string(),
      acknowledgedResourcesAt: z.string().datetime().nullable(),
      protocol: CrisisContainmentProtocolDtoSchema,
    })
    .nullable(),
  completedAt: z.string().datetime(),
});
export type ScreeningDetailResponse = z.infer<typeof ScreeningDetailResponseSchema>;

export const CrisisAckResponseSchema = z.object({
  screeningId: z.string().uuid(),
  acknowledgedResourcesAt: z.string().datetime(),
});
export type CrisisAckResponse = z.infer<typeof CrisisAckResponseSchema>;

export const ScreeningSseEventNameSchema = z.enum(['ai.completed', 'ai.fallback', 'crisis.locked']);
export type ScreeningSseEventName = z.infer<typeof ScreeningSseEventNameSchema>;

export const ScreeningSseEventSchema = z.object({
  event: ScreeningSseEventNameSchema,
  screeningId: z.string().uuid(),
  status: ScreeningStatusSchema,
  emittedAt: z.string().datetime(),
  aiReport: ScreeningStudentAiReportDtoSchema.nullable(),
});
export type ScreeningSseEvent = z.infer<typeof ScreeningSseEventSchema>;
