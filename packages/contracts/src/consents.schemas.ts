import { z } from 'zod';

/** Versión canónica vigente del consentimiento informado UNSCH v2 (`prisma/seed.ts` aligned). */
export const ACTIVE_CONSENT_VERSION = '2.0.0' as const;

/** Aceptación explícita y granular de consentimiento informado (`RF-IDN-04`). */
export const AcceptConsentRequestSchema = z.object({
  version: z.string().trim().min(1).max(32).optional(),
  acceptedScreening: z.boolean().refine((value) => value === true, {
    message:
      'Debes confirmar que comprendes que MenteClara realiza orientación preventiva y no diagnóstico médico.',
  }),
  acceptedAiProcessing: z.boolean().refine((value) => value === true, {
    message: 'Debes aceptar el procesamiento seguro asistido por IA para habilitar el tamizaje.',
  }),
  acceptedAnonymizedStats: z.boolean(),
});
export type AcceptConsentRequest = z.infer<typeof AcceptConsentRequestSchema>;

export const ConsentDisclaimersSchema = z.object({
  preventiveOrientationOnly: z.string().min(1),
  aiSafeProcessing: z.string().min(1),
  anonymizedStatsOptional: z.string().min(1),
});
export type ConsentDisclaimers = z.infer<typeof ConsentDisclaimersSchema>;

export const ConsentRecordSchema = z.object({
  id: z.string().uuid(),
  version: z.string().min(1),
  acceptedScreening: z.boolean(),
  acceptedAiProcessing: z.boolean(),
  acceptedAnonymizedStats: z.boolean(),
  acceptedAt: z.string().datetime(),
  revokedAt: z.string().datetime().nullable(),
});
export type ConsentRecord = z.infer<typeof ConsentRecordSchema>;

export const CurrentConsentResponseSchema = z.object({
  currentVersion: z.string().min(1),
  hasActiveConsent: z.boolean(),
  disclaimers: ConsentDisclaimersSchema,
  consent: ConsentRecordSchema.nullable(),
});
export type CurrentConsentResponse = z.infer<typeof CurrentConsentResponseSchema>;

export const RevokeConsentResponseSchema = z.object({
  revoked: z.boolean(),
  revokedConsentsCount: z.number().int().min(0),
  revokedPassesCount: z.number().int().min(0),
  revokedAt: z.string().datetime().nullable(),
});
export type RevokeConsentResponse = z.infer<typeof RevokeConsentResponseSchema>;

/** Modalidades públicas de respiración autonómica (`RF-CAL-01`). */
export const PublicCalmBreathingPatternSchema = z.enum(['BOX_4_4_4_4', 'RELAX_4_7_8']);
export type PublicCalmBreathingPattern = z.infer<typeof PublicCalmBreathingPatternSchema>;

export const PublicCalmBreathingRequestSchema = z.object({
  pattern: PublicCalmBreathingPatternSchema.default('BOX_4_4_4_4'),
  durationSeconds: z.number().int().min(10).max(1800).optional(),
  preDistressLevel: z.number().int().min(1).max(10).optional(),
  postDistressLevel: z.number().int().min(1).max(10).optional(),
  completed: z.boolean().default(true),
});
export type PublicCalmBreathingRequest = z.infer<typeof PublicCalmBreathingRequestSchema>;

export const PublicCalmBreathingResponseSchema = z.object({
  recorded: z.literal(true),
  sessionId: z.string().uuid(),
  toolType: z.literal('BREATHING'),
  pattern: PublicCalmBreathingPatternSchema,
  linkedToStudentSession: z.boolean(),
  durationSeconds: z.number().int().nullable(),
  createdAt: z.string().datetime(),
});
export type PublicCalmBreathingResponse = z.infer<typeof PublicCalmBreathingResponseSchema>;
