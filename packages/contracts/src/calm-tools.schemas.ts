import { z } from 'zod';
import { CrisisContainmentProtocolDtoSchema } from './screening.schemas';

/** Las 4 micro-herramientas interactivas oficiales (`RF-CAL-01..04`). */
export const CalmToolTypeSchema = z.enum([
  'BREATHING',
  'GROUNDING_54321',
  'COGNITIVE_REFRAMER',
  'ACADEMIC_UNBLOCKER',
]);
export type CalmToolType = z.infer<typeof CalmToolTypeSchema>;

export const BreathingPatternSchema = z.enum(['BOX_4444', 'RELAX_478']);
export type BreathingPattern = z.infer<typeof BreathingPatternSchema>;

export const CognitiveBiasSchema = z.enum([
  'CATASTROPHIZING',
  'ALL_OR_NOTHING',
  'MIND_READING',
  'OVERGENERALIZATION',
  'PERSONALIZATION',
  'OTHER',
]);
export type CognitiveBias = z.infer<typeof CognitiveBiasSchema>;

export const BreathingMetaSchema = z.object({
  pattern: BreathingPatternSchema,
  cyclesCompleted: z.number().int().min(1).max(60),
});

export const GroundingMetaSchema = z.object({
  completedStepsCount: z.number().int().min(1).max(5),
  reflectionNote: z.string().max(300).optional(),
});

export const AcademicMicroStepSchema = z.object({
  label: z.string().trim().min(3).max(140),
  durationMinutes: z.number().int().min(15).max(25),
  completed: z.boolean(),
});

export const AcademicUnblockerMetaSchema = z.object({
  overwhelmingTask: z.string().trim().min(3).max(200),
  microSteps: z.array(AcademicMicroStepSchema).length(3),
});

/** Entrada validada para `POST /api/v1/calm-tools/sessions`. */
export const CreateCalmToolSessionRequestSchema = z.object({
  toolType: CalmToolTypeSchema,
  screeningId: z.string().uuid().optional().nullable(),
  preDistressLevel: z.number().int().min(1).max(10).optional().nullable(),
  postDistressLevel: z.number().int().min(1).max(10).optional().nullable(),
  durationSeconds: z.number().int().min(1).max(7200).optional().nullable(),
  completed: z.boolean().default(true),
  ephemeralMode: z.boolean().default(false),
  breathingMeta: BreathingMetaSchema.optional(),
  groundingMeta: GroundingMetaSchema.optional(),
  unblockerMeta: AcademicUnblockerMetaSchema.optional(),
});
export type CreateCalmToolSessionRequest = z.infer<typeof CreateCalmToolSessionRequestSchema>;

export const CreateCalmToolSessionResponseSchema = z.object({
  sessionId: z.string().uuid().nullable(),
  toolType: CalmToolTypeSchema,
  crisisDetected: z.boolean(),
  crisisProtocol: CrisisContainmentProtocolDtoSchema.nullable(),
  preDistressLevel: z.number().int().nullable(),
  postDistressLevel: z.number().int().nullable(),
  distressDelta: z.number().int().nullable(),
  completed: z.boolean(),
  durationSeconds: z.number().int().nullable(),
  hasEncryptedPayload: z.boolean(),
  createdAt: z.string().datetime(),
});
export type CreateCalmToolSessionResponse = z.infer<typeof CreateCalmToolSessionResponseSchema>;

/** Entrada validada para `POST /api/v1/calm-tools/cognitive-reframer` (`RF-CAL-03`). */
export const CognitiveReframerRequestSchema = z.object({
  screeningId: z.string().uuid().optional().nullable(),
  situation: z.string().trim().min(5).max(350),
  automaticThought: z.string().trim().min(5).max(350),
  identifiedBias: CognitiveBiasSchema,
  preDistressLevel: z.number().int().min(1).max(10).optional().nullable(),
  postDistressLevel: z.number().int().min(1).max(10).optional().nullable(),
  durationSeconds: z.number().int().min(1).max(3600).optional().nullable(),
});
export type CognitiveReframerRequest = z.infer<typeof CognitiveReframerRequestSchema>;

/** Salida estructurada `FastTier` validada con Zod + `EthicalOutputValidator`. */
export const CognitiveReframerAiOutputSchema = z.object({
  compassionateValidation: z.string().min(40).max(320),
  balancedReframe: z.string().min(50).max(420),
  concreteMicroAction: z.string().min(20).max(220),
  socraticQuestion: z.string().min(20).max(200),
});
export type CognitiveReframerAiOutput = z.infer<typeof CognitiveReframerAiOutputSchema>;

export const CognitiveReframerResponseSchema = z.object({
  sessionId: z.string().uuid().nullable(),
  crisisDetected: z.boolean(),
  crisisProtocol: CrisisContainmentProtocolDtoSchema.nullable(),
  reframe: CognitiveReframerAiOutputSchema.nullable(),
  fallbackUsed: z.boolean(),
  modelUsed: z.string().nullable(),
  createdAt: z.string().datetime(),
});
export type CognitiveReframerResponse = z.infer<typeof CognitiveReframerResponseSchema>;

export const CalmToolHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type CalmToolHistoryQuery = z.infer<typeof CalmToolHistoryQuerySchema>;

export const CalmToolHistoryItemSchema = z.object({
  sessionId: z.string().uuid(),
  toolType: CalmToolTypeSchema,
  screeningId: z.string().uuid().nullable(),
  preDistressLevel: z.number().int().nullable(),
  postDistressLevel: z.number().int().nullable(),
  distressDelta: z.number().int().nullable(),
  completed: z.boolean(),
  durationSeconds: z.number().int().nullable(),
  hasEncryptedPayload: z.boolean(),
  createdAt: z.string().datetime(),
});
export type CalmToolHistoryItem = z.infer<typeof CalmToolHistoryItemSchema>;

export const CalmToolHistorySummarySchema = z.object({
  totalSessions: z.number().int().min(0),
  completedSessions: z.number().int().min(0),
  averageDistressReduction: z.number().nullable(),
  byToolType: z.object({
    BREATHING: z.number().int().min(0),
    GROUNDING_54321: z.number().int().min(0),
    COGNITIVE_REFRAMER: z.number().int().min(0),
    ACADEMIC_UNBLOCKER: z.number().int().min(0),
  }),
});
export type CalmToolHistorySummary = z.infer<typeof CalmToolHistorySummarySchema>;

export const CalmToolHistoryResponseSchema = z.object({
  sessions: z.array(CalmToolHistoryItemSchema),
  summary: CalmToolHistorySummarySchema,
});
export type CalmToolHistoryResponse = z.infer<typeof CalmToolHistoryResponseSchema>;
