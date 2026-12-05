import { z } from 'zod';
import { DeteriorationAlertSchema } from './checkins.schemas';
import { RiskLevelSchema } from './common.schemas';
import {
  ScreeningAiOutputSchema,
  ScreeningDimensionDtoSchema,
  ScreeningStatusSchema,
} from './screening.schemas';

export const ContextPassStatusSchema = z.enum(['ACTIVE', 'ATTENDED', 'REVOKED', 'EXPIRED']);
export type ContextPassStatus = z.infer<typeof ContextPassStatusSchema>;

/** Entrada validada para `POST /api/v1/context-passes` (`RF-PAS-01`). */
export const IssueContextPassRequestSchema = z.object({
  screeningId: z.string().uuid(),
});
export type IssueContextPassRequest = z.infer<typeof IssueContextPassRequestSchema>;

/** Respuesta única al emitir pase: `qrToken` y `shortCode` se devuelven por única vez. */
export const IssueContextPassResponseSchema = z.object({
  passId: z.string().uuid(),
  screeningId: z.string().uuid(),
  status: ContextPassStatusSchema,
  qrToken: z.string().min(32),
  shortCode: z.string().length(6),
  shortCodeHint: z.string().length(2),
  expiresAt: z.string().datetime(),
  createdAt: z.string().datetime(),
});
export type IssueContextPassResponse = z.infer<typeof IssueContextPassResponseSchema>;

export const ActiveContextPassMetadataSchema = z.object({
  passId: z.string().uuid(),
  screeningId: z.string().uuid(),
  status: ContextPassStatusSchema,
  shortCodeHint: z.string().length(2),
  expiresAt: z.string().datetime(),
  attendedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
export type ActiveContextPassMetadata = z.infer<typeof ActiveContextPassMetadataSchema>;

export const ActiveContextPassResponseSchema = z.object({
  pass: ActiveContextPassMetadataSchema.nullable(),
});
export type ActiveContextPassResponse = z.infer<typeof ActiveContextPassResponseSchema>;

export const RevokeContextPassResponseSchema = z.object({
  passId: z.string().uuid(),
  status: z.literal('REVOKED'),
  revokedAt: z.string().datetime(),
});
export type RevokeContextPassResponse = z.infer<typeof RevokeContextPassResponseSchema>;

/** Entrada para `POST /api/v1/psychologist/passes/resolve`: `qrToken` XOR `shortCode`. */
export const ResolveContextPassRequestSchema = z
  .object({
    qrToken: z.string().trim().min(20).max(128).optional(),
    shortCode: z.string().trim().min(6).max(12).optional(),
  })
  .refine((data) => Boolean(data.qrToken) !== Boolean(data.shortCode), {
    message: 'Debes proporcionar exactamente uno de los campos: qrToken o shortCode.',
  });
export type ResolveContextPassRequest = z.infer<typeof ResolveContextPassRequestSchema>;

export const ContextPassClinicalSnapshotSchema = z.object({
  studentAlias: z.string(),
  facultyName: z.string(),
  schoolName: z.string(),
  academicCycle: z.number().int().nullable(),
  screeningId: z.string().uuid(),
  screeningStatus: ScreeningStatusSchema,
  overallRiskLevel: RiskLevelSchema,
  crisisDetected: z.boolean(),
  completedAt: z.string().datetime(),
  triggersSelected: z.array(z.string()),
  dimensions: z.array(ScreeningDimensionDtoSchema),
  psychologistBrief: ScreeningAiOutputSchema.shape.psychologistBrief.nullable(),
  recentCheckins: z.object({
    window: z.literal('7d'),
    entriesCount: z.number().int().min(0),
    currentStreakDays: z.number().int().min(0),
    averages: z.object({
      mood: z.number().nullable(),
      sleep: z.number().nullable(),
      academicLoad: z.number().nullable(),
    }),
    deteriorationAlert: DeteriorationAlertSchema,
  }),
});
export type ContextPassClinicalSnapshot = z.infer<typeof ContextPassClinicalSnapshotSchema>;

export const ResolveContextPassResponseSchema = z.object({
  passId: z.string().uuid(),
  status: ContextPassStatusSchema,
  shortCodeHint: z.string().length(2),
  expiresAt: z.string().datetime(),
  attendedAt: z.string().datetime().nullable(),
  snapshot: ContextPassClinicalSnapshotSchema,
});
export type ResolveContextPassResponse = z.infer<typeof ResolveContextPassResponseSchema>;

export const AttendContextPassResponseSchema = z.object({
  passId: z.string().uuid(),
  status: z.literal('ATTENDED'),
  attendedAt: z.string().datetime(),
  attendedByPsychologistId: z.string().uuid(),
});
export type AttendContextPassResponse = z.infer<typeof AttendContextPassResponseSchema>;
