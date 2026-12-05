import type {
  CheckinTrendPoint,
  CheckinTrendsResponse,
  CheckinWindow,
} from '@campusmente/contracts';

const LIMA_TIMEZONE = 'America/Lima';
const CRITICAL_SCORE_THRESHOLD = 2;
const DETERIORATION_CONSECUTIVE_DAYS = 4;

const LIMA_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: LIMA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Convierte cualquier instante UTC a fecha calendario `YYYY-MM-DD` en zona horaria `America/Lima`. */
export function formatLimaCalendarDate(date: Date): string {
  return LIMA_DATE_FORMATTER.format(date);
}

/** Convierte una fecha calendario `YYYY-MM-DD` a `Date` UTC a medianoche (`@db.Date`). */
export function parseCalendarDateUtc(calendarDate: string): Date {
  return new Date(`${calendarDate}T00:00:00.000Z`);
}

/** Desplaza una fecha calendario `YYYY-MM-DD` en `deltaDays` días exactos. */
export function shiftCalendarDate(calendarDate: string, deltaDays: number): string {
  const base = parseCalendarDateUtc(calendarDate);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface ComputeCheckinTrendsInput {
  window: CheckinWindow;
  todayLima: string;
  entries: readonly CheckinTrendPoint[];
}

/**
 * Motor determinista de tendencias diarias (`RF-CHK-02`):
 * calcula ventana `7d`/`30d`, promedios móviles, racha de autocuidado y `deteriorationAlert`
 * ante >= 4 días calendario consecutivos recientes con ánimo o sueño <= 2/5.
 */
export function computeCheckinTrends(input: ComputeCheckinTrendsInput): CheckinTrendsResponse {
  const entryByDate = new Map<string, CheckinTrendPoint>();
  for (const entry of input.entries) {
    entryByDate.set(entry.checkinDate, entry);
  }

  const allDatesAsc = [...entryByDate.keys()].sort();
  const windowDays = input.window === '30d' ? 30 : 7;
  const windowStart = shiftCalendarDate(input.todayLima, -(windowDays - 1));

  const series = allDatesAsc
    .filter((date) => date >= windowStart && date <= input.todayLima)
    .map((date) => entryByDate.get(date)!);

  let averages: CheckinTrendsResponse['averages'];
  if (series.length === 0) {
    averages = { mood: null, sleep: null, academicLoad: null };
  } else {
    const moodSum = series.reduce((acc, item) => acc + item.moodScore, 0);
    const sleepSum = series.reduce((acc, item) => acc + item.sleepScore, 0);
    const loadSum = series.reduce((acc, item) => acc + item.academicLoadScore, 0);
    averages = {
      mood: roundTwoDecimals(moodSum / series.length),
      sleep: roundTwoDecimals(sleepSum / series.length),
      academicLoad: roundTwoDecimals(loadSum / series.length),
    };
  }

  // Racha histórica más larga
  let longestStreakDays = 0;
  let runningStreak = 0;
  let prevDate: string | null = null;
  for (const date of allDatesAsc) {
    if (prevDate !== null && shiftCalendarDate(prevDate, 1) === date) {
      runningStreak += 1;
    } else {
      runningStreak = 1;
    }
    if (runningStreak > longestStreakDays) {
      longestStreakDays = runningStreak;
    }
    prevDate = date;
  }

  // Racha activa (hoy o ayer si hoy todavía no se registró)
  const yesterdayLima = shiftCalendarDate(input.todayLima, -1);
  let anchorDate: string | null = null;
  if (entryByDate.has(input.todayLima)) {
    anchorDate = input.todayLima;
  } else if (entryByDate.has(yesterdayLima)) {
    anchorDate = yesterdayLima;
  }

  let currentStreakDays = 0;
  if (anchorDate !== null) {
    let cursor = anchorDate;
    while (entryByDate.has(cursor)) {
      currentStreakDays += 1;
      cursor = shiftCalendarDate(cursor, -1);
    }
  }

  // Alerta preventiva determinista por deterioro sostenido (>= 4 días consecutivos críticos)
  let consecutiveCriticalDays = 0;
  let moodAffected = false;
  let sleepAffected = false;

  if (anchorDate !== null) {
    let cursor = anchorDate;
    while (entryByDate.has(cursor)) {
      const point = entryByDate.get(cursor)!;
      const isMoodCritical = point.moodScore <= CRITICAL_SCORE_THRESHOLD;
      const isSleepCritical = point.sleepScore <= CRITICAL_SCORE_THRESHOLD;
      if (!isMoodCritical && !isSleepCritical) {
        break;
      }
      consecutiveCriticalDays += 1;
      if (isMoodCritical) moodAffected = true;
      if (isSleepCritical) sleepAffected = true;
      cursor = shiftCalendarDate(cursor, -1);
    }
  }

  const affectedDimensions: Array<'MOOD' | 'SLEEP'> = [];
  if (moodAffected) affectedDimensions.push('MOOD');
  if (sleepAffected) affectedDimensions.push('SLEEP');

  const triggered = consecutiveCriticalDays >= DETERIORATION_CONSECUTIVE_DAYS;

  return {
    window: input.window,
    timezone: LIMA_TIMEZONE,
    todayLima: input.todayLima,
    currentStreakDays,
    longestStreakDays,
    averages,
    deteriorationAlert: {
      triggered,
      consecutiveCriticalDays,
      affectedDimensions,
      recommendation: triggered
        ? 'Llevas 4 o más días seguidos con ánimo o descanso bajo. Te sugerimos realizar un nuevo tamizaje de bienestar o consultar la Guía Visual del Servicio de Psicología UNSCH.'
        : null,
    },
    series,
  };
}
