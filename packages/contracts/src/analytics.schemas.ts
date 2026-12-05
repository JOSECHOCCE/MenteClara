import { z } from 'zod';

export const AnalyticsWindowSchema = z.enum(['7d', '30d', 'semester']);
export type AnalyticsWindow = z.infer<typeof AnalyticsWindowSchema>;

export const HeatmapQuerySchema = z.object({
  window: AnalyticsWindowSchema.default('30d'),
});
export type HeatmapQuery = z.infer<typeof HeatmapQuerySchema>;

export const RiskDistributionPctSchema = z.object({
  MINIMAL: z.number().min(0).max(100),
  MILD: z.number().min(0).max(100),
  MODERATE: z.number().min(0).max(100),
  HIGH: z.number().min(0).max(100),
  CRISIS: z.number().min(0).max(100),
});
export type RiskDistributionPct = z.infer<typeof RiskDistributionPctSchema>;

export const DimensionAveragesSchema = z.object({
  ANXIETY: z.number().min(0).max(100),
  MOOD: z.number().min(0).max(100),
  ACADEMIC_BURNOUT: z.number().min(0).max(100),
  SLEEP: z.number().min(0).max(100),
  ACUTE_RISK: z.number().min(0).max(100),
});
export type DimensionAverages = z.infer<typeof DimensionAveragesSchema>;

export const TopStressorSchema = z.object({
  stressor: z.string().min(1),
  count: z.number().int().nonnegative(),
  pct: z.number().min(0).max(100),
});
export type TopStressor = z.infer<typeof TopStressorSchema>;

export const SchoolHeatmapCellSchema = z.object({
  facultyId: z.string(),
  facultyCode: z.string(),
  facultyName: z.string(),
  schoolId: z.string(),
  schoolCode: z.string(),
  schoolName: z.string(),
  suppressed: z.boolean(),
  uniqueStudents: z.number().int().nonnegative().nullable(),
  screeningsCount: z.number().int().nonnegative().nullable(),
  riskDistributionPct: RiskDistributionPctSchema.nullable(),
  dimensionAverages: DimensionAveragesSchema.nullable(),
  topStressors: z.array(TopStressorSchema).nullable(),
});
export type SchoolHeatmapCell = z.infer<typeof SchoolHeatmapCellSchema>;

export const FacultyHeatmapSummarySchema = z.object({
  facultyId: z.string(),
  facultyCode: z.string(),
  facultyName: z.string(),
  schoolsCount: z.number().int().nonnegative(),
  suppressedSchoolsCount: z.number().int().nonnegative(),
  suppressed: z.boolean(),
  uniqueStudents: z.number().int().nonnegative().nullable(),
  screeningsCount: z.number().int().nonnegative().nullable(),
  riskDistributionPct: RiskDistributionPctSchema.nullable(),
  dimensionAverages: DimensionAveragesSchema.nullable(),
  topStressors: z.array(TopStressorSchema).nullable(),
});
export type FacultyHeatmapSummary = z.infer<typeof FacultyHeatmapSummarySchema>;

export const HeatmapReportResponseSchema = z.object({
  window: AnalyticsWindowSchema,
  kAnonymityThreshold: z.literal(10),
  generatedAt: z.string(),
  faculties: z.array(FacultyHeatmapSummarySchema),
  schools: z.array(SchoolHeatmapCellSchema),
});
export type HeatmapReportResponse = z.infer<typeof HeatmapReportResponseSchema>;

export const RecentBackupSummarySchema = z.object({
  id: z.string(),
  triggeredBy: z.enum(['CRON', 'MANUAL_ADMIN']),
  storageKey: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  checksumSha256: z.string(),
  encryptionKeyVersion: z.number().int().positive(),
  status: z.enum(['COMPLETED', 'FAILED', 'VERIFIED']),
  durationMs: z.number().int().nonnegative(),
  errorMessage: z.string().nullable(),
  createdAt: z.string(),
});
export type RecentBackupSummary = z.infer<typeof RecentBackupSummarySchema>;

export const AdminOpsOverviewResponseSchema = z.object({
  generatedAt: z.string(),
  database: z.object({
    status: z.enum(['UP', 'DOWN']),
    pgvectorInstalled: z.boolean(),
    latencyMs: z.number().nonnegative(),
  }),
  cache: z.object({
    hits: z.number().int().nonnegative(),
    misses: z.number().int().nonnegative(),
    hitRatePct: z.number().min(0).max(100),
    activeKeys: z.number().int().nonnegative(),
  }),
  queues: z.object({
    processRole: z.string(),
    workersActive: z.boolean(),
    queues: z.array(
      z.object({
        queueName: z.string(),
        dlqName: z.string(),
        waiting: z.number().int().nonnegative(),
        active: z.number().int().nonnegative(),
        delayed: z.number().int().nonnegative(),
        completed: z.number().int().nonnegative(),
        failed: z.number().int().nonnegative(),
        dlqCount: z.number().int().nonnegative(),
      }),
    ),
  }),
  aiGateway: z.object({
    totalRequests: z.number().int().nonnegative(),
    cacheHits: z.number().int().nonnegative(),
    primarySuccesses: z.number().int().nonnegative(),
    secondaryFallbacks: z.number().int().nonnegative(),
    localFallbacks: z.number().int().nonnegative(),
    avgLatencyMs: z.number().nonnegative(),
  }),
  recentBackups: z.array(RecentBackupSummarySchema),
});
export type AdminOpsOverviewResponse = z.infer<typeof AdminOpsOverviewResponseSchema>;

export const TriggerBackupResponseSchema = z.object({
  jobId: z.string(),
  queue: z.literal('ops.backup'),
  triggeredBy: z.literal('MANUAL_ADMIN'),
  requestedAt: z.string(),
});
export type TriggerBackupResponse = z.infer<typeof TriggerBackupResponseSchema>;
