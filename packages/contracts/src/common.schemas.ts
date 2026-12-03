import { z } from 'zod';

/** Roles oficiales de MenteClara UNSCH v2 (exactamente 3 roles autenticados). */
export const RoleSchema = z.enum(['STUDENT', 'PSYCHOLOGIST', 'ADMIN']);
export type Role = z.infer<typeof RoleSchema>;

/** Las 5 dimensiones evaluadas por el motor psicométrico determinista. */
export const DimensionSchema = z.enum([
  'ANXIETY',
  'MOOD',
  'ACADEMIC_BURNOUT',
  'SLEEP',
  'ACUTE_RISK',
]);
export type Dimension = z.infer<typeof DimensionSchema>;

/** Niveles de severidad clínica por dimensión individual. */
export const DimensionSeveritySchema = z.enum([
  'MINIMAL',
  'MILD',
  'MODERATE',
  'MODERATELY_SEVERE',
  'SEVERE',
  'CRITICAL',
]);
export type DimensionSeverity = z.infer<typeof DimensionSeveritySchema>;

/** Nivel de riesgo global consolidado tras evaluar las 5 dimensiones y el cortafuegos de crisis. */
export const RiskLevelSchema = z.enum(['MINIMAL', 'MILD', 'MODERATE', 'HIGH', 'CRISIS']);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

/** Catálogo canónico de códigos de error HTTP del sistema. */
export const ErrorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'CSRF_INVALID',
  'CLINICAL_PRIVACY_VIOLATION',
  'INSUFFICIENT_ROLE',
  'PASS_NOT_FOUND_OR_INACTIVE',
  'PASS_EXPIRED',
  'CONSENT_REQUIRED',
  'RATE_LIMIT_EXCEEDED',
  'INTERNAL_ERROR',
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

/** Envoltorio estándar de errores REST expuesto por la API. */
export const ErrorEnvelopeSchema = z.object({
  statusCode: z.number().int().min(400).max(599),
  errorCode: ErrorCodeSchema,
  message: z.string().min(1),
  requestId: z.string().min(1),
  timestamp: z.string().datetime(),
});
export type ErrorEnvelope = z.infer<typeof ErrorEnvelopeSchema>;

/** Modo de despliegue del proceso backend (monolito dual API+Worker o separado). */
export const ProcessRoleSchema = z.enum(['all', 'api', 'worker']);
export type ProcessRole = z.infer<typeof ProcessRoleSchema>;

/** Contrato público de la sonda de salud `/health`. */
export const HealthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.literal('menteclara-api'),
  version: z.string().min(1),
  processRole: ProcessRoleSchema,
  timestamp: z.string().datetime(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
