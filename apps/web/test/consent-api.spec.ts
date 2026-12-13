import { describe, expect, it, vi } from 'vitest';
import { createConsentApi } from '../src/lib/api/consent-api';
import { createHttpClient } from '../src/lib/api/http-client';

const current = {
  currentVersion: '2.0.0',
  hasActiveConsent: false,
  disclaimers: {
    preventiveOrientationOnly: 'Orientación preventiva.',
    aiSafeProcessing: 'Procesamiento asistido por IA.',
    anonymizedStatsOptional: 'Estadísticas opcionales.',
  },
  consent: null,
};
const response = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe('Consent API', () => {
  it('reads the current version and sends explicit choices with CSRF', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(current))
      .mockResolvedValueOnce(response({ csrfToken: 'valid-csrf-token-123456' }))
      .mockResolvedValueOnce(response({ ...current, hasActiveConsent: true }));
    const api = createConsentApi(createHttpClient({ fetchImpl: fetchMock }));
    expect((await api.current()).currentVersion).toBe('2.0.0');
    await api.accept({
      version: '2.0.0',
      acceptedScreening: true,
      acceptedAiProcessing: true,
      acceptedAnonymizedStats: false,
    });
    const [url, init] = fetchMock.mock.calls[2]!;
    expect(url).toBe('/api/v1/consents/accept');
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('x-csrf-token')).toBe('valid-csrf-token-123456');
    expect(JSON.parse(String(init?.body))).toEqual({
      version: '2.0.0',
      acceptedScreening: true,
      acceptedAiProcessing: true,
      acceptedAnonymizedStats: false,
    });
  });
});
