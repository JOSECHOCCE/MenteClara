import { describe, expect, it } from 'vitest';
import {
  computeCheckinTrends,
  formatLimaCalendarDate,
  parseCalendarDateUtc,
  shiftCalendarDate,
} from './checkin-trends.engine';

describe('MC-DOM-002 Check-in Trends Engine (America/Lima, racha y deteriorationAlert)', () => {
  it('convierte instantes UTC a fecha calendario exacta en America/Lima (UTC-5)', () => {
    // 2026-12-06T03:30:00Z corresponde a 2026-12-05 22:30 en Lima (Perú)
    expect(formatLimaCalendarDate(new Date('2026-12-06T03:30:00.000Z'))).toBe('2026-12-05');
    // 2026-12-06T05:00:00Z corresponde a 2026-12-06 00:00 en Lima (Perú)
    expect(formatLimaCalendarDate(new Date('2026-12-06T05:00:00.000Z'))).toBe('2026-12-06');
    expect(shiftCalendarDate('2026-12-05', -3)).toBe('2026-12-02');
    expect(parseCalendarDateUtc('2026-12-05').toISOString()).toBe('2026-12-05T00:00:00.000Z');
  });

  it('calcula racha activa y promedios exactos en ventana 7d sin disparar alerta con 3 días críticos', () => {
    const result = computeCheckinTrends({
      window: '7d',
      todayLima: '2026-12-05',
      entries: [
        {
          checkinDate: '2026-12-02',
          moodScore: 4,
          sleepScore: 4,
          academicLoadScore: 3,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-03',
          moodScore: 2,
          sleepScore: 3,
          academicLoadScore: 2,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-04',
          moodScore: 2,
          sleepScore: 2,
          academicLoadScore: 2,
          hasEncryptedNote: true,
        },
        {
          checkinDate: '2026-12-05',
          moodScore: 3,
          sleepScore: 2,
          academicLoadScore: 3,
          hasEncryptedNote: false,
        },
      ],
    });

    expect(result.currentStreakDays).toBe(4);
    expect(result.longestStreakDays).toBe(4);
    expect(result.averages).toEqual({ mood: 2.75, sleep: 2.75, academicLoad: 2.5 });
    expect(result.deteriorationAlert.triggered).toBe(false);
    expect(result.deteriorationAlert.consecutiveCriticalDays).toBe(3);
  });

  it('dispara deteriorationAlert exactamente al alcanzar 4 días calendario consecutivos con ánimo o sueño <= 2', () => {
    const result = computeCheckinTrends({
      window: '7d',
      todayLima: '2026-12-05',
      entries: [
        {
          checkinDate: '2026-12-01',
          moodScore: 4,
          sleepScore: 4,
          academicLoadScore: 4,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-02',
          moodScore: 2,
          sleepScore: 3,
          academicLoadScore: 3,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-03',
          moodScore: 3,
          sleepScore: 1,
          academicLoadScore: 2,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-04',
          moodScore: 2,
          sleepScore: 2,
          academicLoadScore: 2,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-05',
          moodScore: 1,
          sleepScore: 2,
          academicLoadScore: 1,
          hasEncryptedNote: true,
        },
      ],
    });

    expect(result.currentStreakDays).toBe(5);
    expect(result.deteriorationAlert.triggered).toBe(true);
    expect(result.deteriorationAlert.consecutiveCriticalDays).toBe(4);
    expect(result.deteriorationAlert.affectedDimensions).toEqual(['MOOD', 'SLEEP']);
    expect(result.deteriorationAlert.recommendation).toContain('UNSCH');
  });

  it('mantiene racha si hoy aún no se registró pero ayer sí, y reinicia racha/alerta si existe hueco calendario', () => {
    const yesterdayStreak = computeCheckinTrends({
      window: '30d',
      todayLima: '2026-12-05',
      entries: [
        {
          checkinDate: '2026-12-02',
          moodScore: 4,
          sleepScore: 4,
          academicLoadScore: 4,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-03',
          moodScore: 4,
          sleepScore: 4,
          academicLoadScore: 4,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-04',
          moodScore: 4,
          sleepScore: 4,
          academicLoadScore: 4,
          hasEncryptedNote: false,
        },
      ],
    });
    expect(yesterdayStreak.currentStreakDays).toBe(3);

    const gappedCritical = computeCheckinTrends({
      window: '7d',
      todayLima: '2026-12-05',
      entries: [
        {
          checkinDate: '2026-12-01',
          moodScore: 1,
          sleepScore: 1,
          academicLoadScore: 2,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-02',
          moodScore: 1,
          sleepScore: 1,
          academicLoadScore: 2,
          hasEncryptedNote: false,
        },
        // Hueco el 2026-12-03 rompe la racha consecutiva
        {
          checkinDate: '2026-12-04',
          moodScore: 1,
          sleepScore: 1,
          academicLoadScore: 2,
          hasEncryptedNote: false,
        },
        {
          checkinDate: '2026-12-05',
          moodScore: 1,
          sleepScore: 1,
          academicLoadScore: 2,
          hasEncryptedNote: false,
        },
      ],
    });
    expect(gappedCritical.currentStreakDays).toBe(2);
    expect(gappedCritical.deteriorationAlert.triggered).toBe(false);
    expect(gappedCritical.deteriorationAlert.consecutiveCriticalDays).toBe(2);
  });

  it('separa correctamente ventanas 7d vs 30d y calcula promedios exactos por ventana', () => {
    const entries = [
      {
        checkinDate: '2026-11-20', // fuera de 7d, dentro de 30d
        moodScore: 5,
        sleepScore: 5,
        academicLoadScore: 5,
        hasEncryptedNote: false,
      },
      {
        checkinDate: '2026-12-04',
        moodScore: 2,
        sleepScore: 2,
        academicLoadScore: 3,
        hasEncryptedNote: false,
      },
      {
        checkinDate: '2026-12-05',
        moodScore: 2,
        sleepScore: 4,
        academicLoadScore: 3,
        hasEncryptedNote: false,
      },
    ];

    const w7 = computeCheckinTrends({ window: '7d', todayLima: '2026-12-05', entries });
    expect(w7.series).toHaveLength(2);
    expect(w7.averages).toEqual({ mood: 2, sleep: 3, academicLoad: 3 });

    const w30 = computeCheckinTrends({ window: '30d', todayLima: '2026-12-05', entries });
    expect(w30.series).toHaveLength(3);
    expect(w30.averages).toEqual({ mood: 3, sleep: 3.67, academicLoad: 3.67 });
  });
});
