import { describe, expect, it } from 'vitest';
import {
  ACTIVE_CONSENT_VERSION,
  AcceptConsentRequestSchema,
  CurrentConsentResponseSchema,
  PublicCalmBreathingRequestSchema,
  PublicCalmBreathingResponseSchema,
  RevokeConsentResponseSchema,
} from '../src';

describe('MC-IDN-002 Consents & Public Calm Contracts', () => {
  it('exposes canonical ACTIVE_CONSENT_VERSION 2.0.0 and enforces mandatory screening/AI consent flags', () => {
    expect(ACTIVE_CONSENT_VERSION).toBe('2.0.0');

    const validAccept = AcceptConsentRequestSchema.parse({
      acceptedScreening: true,
      acceptedAiProcessing: true,
      acceptedAnonymizedStats: false,
    });
    expect(validAccept.acceptedAnonymizedStats).toBe(false);

    expect(() =>
      AcceptConsentRequestSchema.parse({
        acceptedScreening: false,
        acceptedAiProcessing: true,
        acceptedAnonymizedStats: true,
      }),
    ).toThrow();

    expect(() =>
      AcceptConsentRequestSchema.parse({
        acceptedScreening: true,
        acceptedAiProcessing: false,
        acceptedAnonymizedStats: false,
      }),
    ).toThrow();
  });

  it('validates current consent and revoke response envelopes', () => {
    const current = CurrentConsentResponseSchema.parse({
      currentVersion: '2.0.0',
      hasActiveConsent: true,
      disclaimers: {
        preventiveOrientationOnly: 'Orientación preventiva universitaria, no diagnóstico médico.',
        aiSafeProcessing: 'Procesamiento IA protegido bajo confidencialidad.',
        anonymizedStatsOptional: 'Aporte estadístico anonimizado opcional por facultad.',
      },
      consent: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        version: '2.0.0',
        acceptedScreening: true,
        acceptedAiProcessing: true,
        acceptedAnonymizedStats: true,
        acceptedAt: new Date().toISOString(),
        revokedAt: null,
      },
    });
    expect(current.hasActiveConsent).toBe(true);

    const revoked = RevokeConsentResponseSchema.parse({
      revoked: true,
      revokedConsentsCount: 1,
      revokedPassesCount: 2,
      revokedAt: new Date().toISOString(),
    });
    expect(revoked.revokedPassesCount).toBe(2);
  });

  it('validates frictionless public breathing request/response bounds', () => {
    const parsedReq = PublicCalmBreathingRequestSchema.parse({
      pattern: 'RELAX_4_7_8',
      durationSeconds: 120,
      preDistressLevel: 8,
      postDistressLevel: 4,
      completed: true,
    });
    expect(parsedReq.pattern).toBe('RELAX_4_7_8');

    expect(() =>
      PublicCalmBreathingRequestSchema.parse({
        durationSeconds: 5,
      }),
    ).toThrow();

    expect(() =>
      PublicCalmBreathingRequestSchema.parse({
        preDistressLevel: 11,
      }),
    ).toThrow();

    const parsedRes = PublicCalmBreathingResponseSchema.parse({
      recorded: true,
      sessionId: '550e8400-e29b-41d4-a716-446655440010',
      toolType: 'BREATHING',
      pattern: 'BOX_4_4_4_4',
      linkedToStudentSession: false,
      durationSeconds: 90,
      createdAt: new Date().toISOString(),
    });
    expect(parsedRes.toolType).toBe('BREATHING');
  });
});
