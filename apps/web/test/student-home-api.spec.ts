import { describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '../src/lib/api/http-client';
import { createStudentHomeApi } from '../src/lib/api/student-home-api';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('Student home API', () => {
  it('loads a week by default and a full tracking window on demand', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () =>
      json({
        window: '30d',
        timezone: 'America/Lima',
        todayLima: '2026-12-12',
        series: [],
        currentStreakDays: 0,
        longestStreakDays: 0,
        averages: { mood: null, sleep: null, academicLoad: null },
        deteriorationAlert: {
          triggered: false,
          consecutiveCriticalDays: 0,
          affectedDimensions: [],
          recommendation: null,
        },
      }),
    );
    const api = createStudentHomeApi(createHttpClient({ fetchImpl: fetchMock }));
    await api.trends();
    await api.trends('30d');
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/v1/checkins/trends?window=7d',
      '/api/v1/checkins/trends?window=30d',
    ]);
  });

  it('validates and saves the three check-in answers with session credentials and CSRF', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ csrfToken: 'valid-csrf-token-123456' }))
      .mockResolvedValueOnce(
        json({
          checkinId: 'e7100af9-1cb9-480b-b176-488327bf3f50',
          checkinDate: '2026-12-10',
          moodScore: 3,
          sleepScore: 2,
          academicLoadScore: 4,
          hasEncryptedNote: false,
          crisisDetected: false,
          crisisProtocol: null,
          createdAt: '2026-12-10T12:00:00.000Z',
        }),
      );
    const api = createStudentHomeApi(createHttpClient({ fetchImpl: fetchMock }));
    await api.saveCheckin({ moodScore: 3, sleepScore: 2, academicLoadScore: 4 });
    const [url, init] = fetchMock.mock.calls[1]!;
    expect(url).toBe('/api/v1/checkins');
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('x-csrf-token')).toBe('valid-csrf-token-123456');
    expect(JSON.parse(String(init?.body))).toEqual({
      moodScore: 3,
      sleepScore: 2,
      academicLoadScore: 4,
    });
  });

  it('does not send an incomplete check-in', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const api = createStudentHomeApi(createHttpClient({ fetchImpl: fetchMock }));
    await expect(api.saveCheckin({ moodScore: 3 } as never)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
