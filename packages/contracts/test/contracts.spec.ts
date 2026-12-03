import { describe, expect, it } from 'vitest';
import {
  DimensionSchema,
  DimensionSeveritySchema,
  ErrorEnvelopeSchema,
  HealthResponseSchema,
  RiskLevelSchema,
  RoleSchema,
} from '../src';

describe('@campusmente/contracts common schemas', () => {
  it('accepts strictly the 3 institutional roles and rejects legacy or unknown ones', () => {
    expect(RoleSchema.options).toEqual(['STUDENT', 'PSYCHOLOGIST', 'ADMIN']);
    expect(RoleSchema.safeParse('STUDENT').success).toBe(true);
    expect(RoleSchema.safeParse('PSYCHOLOGIST').success).toBe(true);
    expect(RoleSchema.safeParse('ADMIN').success).toBe(true);
    expect(RoleSchema.safeParse('MODERATOR').success).toBe(false);
  });

  it('validates all 5 screening dimensions and risk levels', () => {
    expect(DimensionSchema.options).toEqual([
      'ANXIETY',
      'MOOD',
      'ACADEMIC_BURNOUT',
      'SLEEP',
      'ACUTE_RISK',
    ]);
    expect(DimensionSeveritySchema.safeParse('CRITICAL').success).toBe(true);
    expect(RiskLevelSchema.safeParse('CRISIS').success).toBe(true);
    expect(RiskLevelSchema.safeParse('UNKNOWN').success).toBe(false);
  });

  it('validates ErrorEnvelopeSchema and HealthResponseSchema contracts', () => {
    const err = ErrorEnvelopeSchema.safeParse({
      statusCode: 403,
      errorCode: 'CLINICAL_PRIVACY_VIOLATION',
      message: 'Acceso clínico denegado al administrador.',
      requestId: 'req_01',
      timestamp: '2026-12-03T02:00:00.000Z',
    });
    expect(err.success).toBe(true);

    const health = HealthResponseSchema.safeParse({
      status: 'ok',
      service: 'menteclara-api',
      version: '2.0.0',
      processRole: 'all',
      timestamp: '2026-12-03T02:00:00.000Z',
    });
    expect(health.success).toBe(true);
  });
});
