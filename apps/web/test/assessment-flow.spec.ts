import { describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '../src/lib/api/http-client';
import { sections, submitAssessment } from '../src/features/home/assessment-data';

const answers = [
  [0, 1, 2, 3, 0, 1, 2, 3, 1],
  [3, 2, 1, 0, 1, 2, 3],
  [1, 2, 3, 4],
  [4, 3, 2, 1, 0],
  [0],
];

describe('Student assessment', () => {
  it('sends all 26 answers in API order including PHQ9 Q9 and explicit safety zero', async () => {
    expect(sections.map((s) => s.questions.length)).toEqual([9, 7, 4, 5, 1]);
    expect(sections[0]!.questions[8]).toContain('hacerte daño');
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ csrfToken: 'valid-csrf-token-123456' }))
      .mockResolvedValueOnce(
        Response.json({
          screeningId: 'e7100af9-1cb9-480b-b176-488327bf3f50',
          status: 'CRISIS_LOCKED',
          overallRiskLevel: 'CRISIS',
          crisisDetected: true,
          completedAt: '2026-12-10T12:00:00.000Z',
          dimensions: ['ANXIETY', 'MOOD', 'SLEEP', 'ACADEMIC_BURNOUT', 'ACUTE_RISK'].map(
            (dimension) => ({
              dimension,
              rawScore: 1,
              maxScore: 4,
              normalizedPct: 25,
              severity: 'MILD',
              interpretationKey: 'test',
            }),
          ),
          aiAnalysis: { status: 'NOT_APPLICABLE', streamUrl: null },
          crisisProtocol: {
            emergencyContacts: [],
            safetySteps: ['Apoyo'],
            groundingBreathing: 'Pausa',
          },
        }),
      );
    const result = await submitAssessment(createHttpClient({ fetchImpl }), answers);
    expect(result.crisisProtocol?.safetySteps).toEqual(['Apoyo']);
    const [url, init] = fetchImpl.mock.calls[1]!;
    expect(url).toBe('/api/v1/screenings');
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('x-csrf-token')).toBe('valid-csrf-token-123456');
    expect(JSON.parse(String(init?.body))).toEqual({
      gad7: answers[1],
      phq9: answers[0],
      sleepBrief: answers[2],
      burnoutUnsch: answers[3],
      safetyDirectConfirmation: 0,
      triggersSelected: [],
    });
  });

  it('never submits an unanswered safety question', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    await expect(
      submitAssessment(createHttpClient({ fetchImpl }), [...answers.slice(0, 4), []]),
    ).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
