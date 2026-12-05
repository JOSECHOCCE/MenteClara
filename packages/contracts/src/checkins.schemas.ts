import { z } from 'zod';
import { CrisisContainmentProtocolDtoSchema } from './screening.schemas';

export const CheckinWindowSchema = z.enum(['7d', '30d']);
export type CheckinWindow = z.infer<typeof CheckinWindowSchema>;

/** Entrada validada para `POST /api/v1/checkins` (`RF-CHK-01`). */
export const UpsertDailyCheckinRequestSchema = z.object({
  moodScore: z.number().int().min(1).max(5),
  sleepScore: z.number().int().min(1).max(5),
  academicLoadScore: z.number().int().min(1).max(5),
  shortNote: z.string().max(200).optional().nullable(),
});
export type UpsertDailyCheckinRequest = z.infer<typeof UpsertDailyCheckinRequestSchema>;

export const UpsertDailyCheckinResponseSchema = z.object({
  checkinId: z.string().uuid(),
  checkinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  moodScore: z.number().int().min(1).max(5),
  sleepScore: z.number().int().min(1).max(5),
  academicLoadScore: z.number().int().min(1).max(5),
  hasEncryptedNote: z.boolean(),
  crisisDetected: z.boolean(),
  crisisProtocol: CrisisContainmentProtocolDtoSchema.nullable(),
  createdAt: z.string().datetime(),
});
export type UpsertDailyCheckinResponse = z.infer<typeof UpsertDailyCheckinResponseSchema>;

export const CheckinTrendsQuerySchema = z.object({
  window: CheckinWindowSchema.default('7d'),
});
export type CheckinTrendsQuery = z.infer<typeof CheckinTrendsQuerySchema>;

export const CheckinTrendPointSchema = z.object({
  checkinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  moodScore: z.number().int().min(1).max(5),
  sleepScore: z.number().int().min(1).max(5),
  academicLoadScore: z.number().int().min(1).max(5),
  hasEncryptedNote: z.boolean(),
});
export type CheckinTrendPoint = z.infer<typeof CheckinTrendPointSchema>;

export const DeteriorationAlertSchema = z.object({
  triggered: z.boolean(),
  consecutiveCriticalDays: z.number().int().min(0),
  affectedDimensions: z.array(z.enum(['MOOD', 'SLEEP'])),
  recommendation: z.string().nullable(),
});
export type DeteriorationAlert = z.infer<typeof DeteriorationAlertSchema>;

export const CheckinTrendsResponseSchema = z.object({
  window: CheckinWindowSchema,
  timezone: z.literal('America/Lima'),
  todayLima: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currentStreakDays: z.number().int().min(0),
  longestStreakDays: z.number().int().min(0),
  averages: z.object({
    mood: z.number().nullable(),
    sleep: z.number().nullable(),
    academicLoad: z.number().nullable(),
  }),
  deteriorationAlert: DeteriorationAlertSchema,
  series: z.array(CheckinTrendPointSchema),
});
export type CheckinTrendsResponse = z.infer<typeof CheckinTrendsResponseSchema>;
