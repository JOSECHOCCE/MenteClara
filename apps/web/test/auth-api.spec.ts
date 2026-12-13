import { describe, expect, it, vi } from 'vitest';
import {
  createAuthApi,
  mapLoginErrorToNotice,
  resolvePostLoginDestination,
} from '../src/lib/api/auth-api';
import { ApiClientError, createHttpClient } from '../src/lib/api/http-client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const sampleStudentSession = {
  user: {
    id: '2f29502d-50a1-4382-8928-694769260711',
    email: 'camila.mendoza@unsch.edu.pe',
    role: 'STUDENT' as const,
    displayAlias: 'Camila',
    schoolId: '892412c0-73ce-4191-9b96-8e34f3620f40',
    academicCycle: 6,
    school: {
      id: '892412c0-73ce-4191-9b96-8e34f3620f40',
      code: 'IS',
      name: 'Ingeniería de Sistemas',
      facultyCode: 'FIMGC',
      facultyName: 'Facultad de Ingeniería de Minas, Geología y Civil',
    },
    status: 'ACTIVE' as const,
    hasActiveConsent: false,
  },
  csrfToken: 'session-csrf-token-rotated-9876543210',
  expiresAt: '2026-12-13T18:00:00.000Z',
};

describe('MC-UI-LOGIN-4A · S2 HTTP CSRF client & auth contract', () => {
  it('loads and validates the public faculty catalog', async () => {
    const faculties = [
      {
        id: 'dfab10e5-4a59-4c87-9bb1-8ac16d498650',
        code: 'F1',
        name: 'Facultad',
        schools: [{ id: '892412c0-73ce-4191-9b96-8e34f3620f40', code: 'IS', name: 'Sistemas' }],
      },
    ];
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ faculties }));
    expect(await createAuthApi(createHttpClient({ fetchImpl: fetchMock })).faculties()).toEqual({
      faculties,
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/public/faculties', { credentials: 'include' });
  });
  it('registers a student using the CSRF cookie and stores the session token', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ csrfToken: 'pre-login-csrf-token-123456' }))
      .mockResolvedValueOnce(jsonResponse(sampleStudentSession))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    const auth = createAuthApi(createHttpClient({ fetchImpl: fetchMock }));
    await auth.register({
      email: ' CAMILA@UNSCH.EDU.PE ',
      password: '1234567890',
      schoolId: sampleStudentSession.user.schoolId,
      academicCycle: 6,
    });
    const [url, init] = fetchMock.mock.calls[1]!;
    expect(url).toBe('/api/v1/auth/register');
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('x-csrf-token')).toBe('pre-login-csrf-token-123456');
    expect(JSON.parse(String(init?.body)).email).toBe('camila@unsch.edu.pe');
    await auth.logout();
    expect(new Headers(fetchMock.mock.calls[2]![1]?.headers).get('x-csrf-token')).toBe(
      sampleStudentSession.csrfToken,
    );
  });
  it('distinguishes connection failures and rate limits from invalid credentials', () => {
    expect(mapLoginErrorToNotice(new TypeError('Network error')).title).toBe(
      'No pudimos conectarnos',
    );
    expect(
      mapLoginErrorToNotice(new ApiClientError(429, 'RATE_LIMIT_EXCEEDED', 'Limited')).title,
    ).toBe('Demasiados intentos');
  });
  it('fetches pre-login CSRF token automatically, normalizes email, sends x-csrf-token with credentials, and caches rotated session CSRF', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ csrfToken: 'pre-login-csrf-token-123456' }))
      .mockResolvedValueOnce(jsonResponse(sampleStudentSession))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    const http = createHttpClient({ fetchImpl: fetchMock });
    const authApi = createAuthApi(http);

    const session = await authApi.login({
      email: '  Camila.Mendoza@UNSCH.edu.pe ',
      password: 'MiCalma.UNSCH26',
    });

    expect(session.user.email).toBe('camila.mendoza@unsch.edu.pe');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [csrfUrl, csrfInit] = fetchMock.mock.calls[0]!;
    expect(csrfUrl).toBe('/api/v1/auth/csrf');
    expect(csrfInit?.credentials).toBe('include');

    const [loginUrl, loginInit] = fetchMock.mock.calls[1]!;
    expect(loginUrl).toBe('/api/v1/auth/login');
    expect(loginInit?.method).toBe('POST');
    expect(loginInit?.credentials).toBe('include');
    const headers = new Headers(loginInit?.headers);
    expect(headers.get('x-csrf-token')).toBe('pre-login-csrf-token-123456');
    expect(JSON.parse(String(loginInit?.body))).toEqual({
      email: 'camila.mendoza@unsch.edu.pe',
      password: 'MiCalma.UNSCH26',
    });

    await authApi.logout();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [, logoutInit] = fetchMock.mock.calls[2]!;
    expect(new Headers(logoutInit?.headers).get('x-csrf-token')).toBe(
      'session-csrf-token-rotated-9876543210',
    );
  });

  it('refreshes CSRF token once and retries automatically on 403 CSRF_INVALID', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ csrfToken: 'stale-csrf-token-000000' }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            statusCode: 403,
            errorCode: 'CSRF_INVALID',
            message: 'Token CSRF inválido o expirado.',
            requestId: 'req-csrf-1',
            timestamp: '2026-12-06T17:55:00.000Z',
          },
          403,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ csrfToken: 'fresh-csrf-token-111111' }))
      .mockResolvedValueOnce(jsonResponse(sampleStudentSession));

    const http = createHttpClient({ fetchImpl: fetchMock });
    const authApi = createAuthApi(http);

    const result = await authApi.login({
      email: 'camila.mendoza@unsch.edu.pe',
      password: 'MiCalma.UNSCH26',
    });

    expect(result.user.id).toBe(sampleStudentSession.user.id);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const retryHeaders = new Headers(fetchMock.mock.calls[3]?.[1]?.headers);
    expect(retryHeaders.get('x-csrf-token')).toBe('fresh-csrf-token-111111');
  });

  it('parses ErrorEnvelopeSchema into ApiClientError and maps discreet Spanish login notices', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ csrfToken: 'valid-csrf-token-123456' }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            statusCode: 401,
            errorCode: 'UNAUTHENTICATED',
            message: 'Credenciales inválidas.',
            requestId: 'req-auth-401',
            timestamp: '2026-12-06T17:55:00.000Z',
          },
          401,
        ),
      );

    const http = createHttpClient({ fetchImpl: fetchMock });
    const authApi = createAuthApi(http);

    let caught: unknown;
    try {
      await authApi.login({
        email: 'camila.mendoza@unsch.edu.pe',
        password: 'wrong-password',
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiClientError);
    const notice = mapLoginErrorToNotice(caught);
    expect(notice.title).toBe('Revisa tus datos de acceso');
    expect(notice.detail).toContain('Verifica tu escritura o restablece tu clave.');
    expect(notice.detail.toLowerCase()).not.toMatch(/psicol|clínic|salud mental/);
  });

  it('resolves role and active-consent post-login destinations deterministically', () => {
    expect(resolvePostLoginDestination(sampleStudentSession.user)).toBe('/consentimiento');
    expect(
      resolvePostLoginDestination({ ...sampleStudentSession.user, hasActiveConsent: true }),
    ).toBe('/inicio');
    expect(
      resolvePostLoginDestination({
        ...sampleStudentSession.user,
        role: 'PSYCHOLOGIST',
        schoolId: null,
        academicCycle: null,
        school: null,
      }),
    ).toBe('/psicologo');
    expect(
      resolvePostLoginDestination({
        ...sampleStudentSession.user,
        role: 'ADMIN',
        schoolId: null,
        academicCycle: null,
        school: null,
      }),
    ).toBe('/admin');
  });
});
