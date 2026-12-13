import { describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '../src/lib/api/http-client';
import {
  createRecoveryApi,
  isInvalidResetLinkError,
  mapRecoveryError,
  readResetToken,
} from '../src/lib/api/recovery-api';

const token = 'a'.repeat(43);
const password = 'UnaClaveNueva26';
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const envelope = (statusCode: number, errorCode: string) => ({
  statusCode,
  errorCode,
  message: 'Request failed',
  requestId: 'recovery-test',
  timestamp: '2026-12-10T18:00:00.000Z',
});

describe('Password recovery API', () => {
  it('normalizes email and requests instructions through the existing CSRF client', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ csrfToken: 'pre-session-csrf-123456789' }))
      .mockResolvedValueOnce(json({ ok: true }));
    const result = await createRecoveryApi(createHttpClient({ fetchImpl })).request({
      email: '  CAMILA@UNSCH.EDU.PE ',
    });
    expect(result).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[1]!;
    expect(url).toBe('/api/v1/auth/password-reset/request');
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('x-csrf-token')).toBe('pre-session-csrf-123456789');
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'camila@unsch.edu.pe' });
  });

  it('sends the token only in the confirmation POST body and omits local confirmation', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ csrfToken: 'pre-session-csrf-123456789' }))
      .mockResolvedValueOnce(json({ ok: true }));
    await createRecoveryApi(createHttpClient({ fetchImpl })).confirm({
      token,
      password,
      confirmation: password,
    });
    const [url, init] = fetchImpl.mock.calls[1]!;
    expect(url).toBe('/api/v1/auth/password-reset/confirm');
    expect(JSON.parse(String(init?.body))).toEqual({ token, password });
    expect(new Headers(init?.headers).get('x-csrf-token')).toBe('pre-session-csrf-123456789');
    expect(init?.credentials).toBe('include');
  });

  it.each([
    { token: '', password, confirmation: password },
    { token: 'invalid', password, confirmation: password },
    { token, password: 'short', confirmation: 'short' },
    { token, password: 'a'.repeat(129), confirmation: 'a'.repeat(129) },
    { token, password, confirmation: 'OtraClaveNueva26' },
  ])('rejects invalid reset input before any request', async (input) => {
    const fetchImpl = vi.fn<typeof fetch>();
    await expect(
      createRecoveryApi(createHttpClient({ fetchImpl })).confirm(input),
    ).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('rejects malformed email before requesting a CSRF token', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    await expect(
      createRecoveryApi(createHttpClient({ fetchImpl })).request({ email: 'not-an-email' }),
    ).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('keeps provider failure distinct from generic accepted confirmation', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ csrfToken: 'pre-session-csrf-123456789' }))
      .mockResolvedValueOnce(json(envelope(503, 'INTERNAL_ERROR'), 503));
    await expect(
      createRecoveryApi(createHttpClient({ fetchImpl })).request({ email: 'camila@unsch.edu.pe' }),
    ).rejects.toThrow();
    expect(mapRecoveryError(new TypeError('Connection failed'))).toContain('No pudimos');
  });

  it('recognizes the invalid, expired or already consumed reset response', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ csrfToken: 'pre-session-csrf-123456789' }))
      .mockResolvedValueOnce(json(envelope(400, 'VALIDATION_ERROR'), 400));
    const error = await createRecoveryApi(createHttpClient({ fetchImpl }))
      .confirm({ token, password, confirmation: password })
      .catch((caught: unknown) => caught);
    expect(isInvalidResetLinkError(error)).toBe(true);
    expect(mapRecoveryError(error, 'confirm')).toContain('enlace');
  });

  it('does not treat an unexpected success body as completed recovery', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ csrfToken: 'pre-session-csrf-123456789' }))
      .mockResolvedValueOnce(json({ delivered: true }));
    await expect(
      createRecoveryApi(createHttpClient({ fetchImpl })).request({ email: 'camila@unsch.edu.pe' }),
    ).rejects.toThrow();
  });

  it('reads only a single valid hash token and rejects absent or ambiguous fragments', () => {
    expect(readResetToken(`#token=${token}`)).toBe(token);
    for (const hash of [
      '',
      `?token=${token}`,
      '#token=invalid',
      `#token=${token}&token=${token}`,
    ]) {
      expect(readResetToken(hash)).toBeNull();
    }
  });
});
