import { describe, expect, it } from 'vitest';
import {
  assessScreening,
  classifySeverity,
  PsychometricValidationError,
  type ScreeningInstrumentAnswers,
} from './psychometric-engine';

function answers(overrides: Partial<ScreeningInstrumentAnswers> = {}): ScreeningInstrumentAnswers {
  return {
    gad7: [0, 0, 0, 0, 0, 0, 0],
    phq9: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    burnoutUnsch: [0, 0, 0, 0, 0],
    sleepBrief: [0, 0, 0, 0],
    safetyDirectConfirmation: 0,
    ...overrides,
  };
}

/** Distribuye un puntaje bruto entre `n` ítems sin exceder `maxPerItem` y sin tocar los índices excluidos. */
function spread(total: number, n: number, maxPerItem: number, excluded: number[] = []): number[] {
  const items = new Array<number>(n).fill(0);
  let remaining = total;
  for (let i = 0; i < n && remaining > 0; i += 1) {
    if (excluded.includes(i)) continue;
    const value = Math.min(maxPerItem, remaining);
    items[i] = value;
    remaining -= value;
  }
  if (remaining > 0) throw new Error('spread: total excede la capacidad');
  return items;
}

function dim(result: ReturnType<typeof assessScreening>, dimension: string) {
  const found = result.dimensions.find((d) => d.dimension === dimension);
  if (!found) throw new Error(`dimension ${dimension} ausente`);
  return found;
}

describe('MC-AI-003 PsychometricEngine — cortes exactos por dimensión', () => {
  it('0 puntos en todas las dimensiones ⇒ MINIMAL y SCORED', () => {
    const result = assessScreening(answers());
    expect(result.overallRiskLevel).toBe('MINIMAL');
    expect(result.status).toBe('SCORED');
    expect(result.crisis.triggered).toBe(false);
    expect(result.dimensions.map((d) => d.dimension)).toEqual([
      'ANXIETY',
      'MOOD',
      'ACADEMIC_BURNOUT',
      'SLEEP',
      'ACUTE_RISK',
    ]);
    for (const d of result.dimensions) {
      expect(d.rawScore).toBe(0);
      expect(d.normalizedPct).toBe(0);
      expect(d.severity).toBe('MINIMAL');
    }
  });

  it.each([
    [0, 'MINIMAL'],
    [4, 'MINIMAL'],
    [5, 'MILD'],
    [9, 'MILD'],
    [10, 'MODERATE'],
    [14, 'MODERATE'],
    [15, 'SEVERE'],
    [21, 'SEVERE'],
  ])('GAD7 %i ⇒ %s', (raw, severity) => {
    const result = assessScreening(answers({ gad7: spread(raw, 7, 3) }));
    expect(dim(result, 'ANXIETY')).toMatchObject({ rawScore: raw, maxScore: 21, severity });
  });

  it.each([
    [0, 'MINIMAL'],
    [4, 'MINIMAL'],
    [5, 'MILD'],
    [9, 'MILD'],
    [10, 'MODERATE'],
    [14, 'MODERATE'],
    [15, 'MODERATELY_SEVERE'],
    [19, 'MODERATELY_SEVERE'],
    [20, 'SEVERE'],
    [24, 'SEVERE'],
  ])('PHQ9 %i (con Q9 = 0) ⇒ %s', (raw, severity) => {
    const result = assessScreening(answers({ phq9: spread(raw, 9, 3, [8]) }));
    expect(dim(result, 'MOOD')).toMatchObject({ rawScore: raw, maxScore: 27, severity });
  });

  it.each([
    [5, 'MINIMAL'],
    [6, 'MILD'],
    [10, 'MILD'],
    [11, 'MODERATE'],
    [15, 'MODERATE'],
    [16, 'SEVERE'],
    [20, 'SEVERE'],
  ])('BURNOUT_UNSCH %i ⇒ %s', (raw, severity) => {
    const result = assessScreening(answers({ burnoutUnsch: spread(raw, 5, 4) }));
    expect(dim(result, 'ACADEMIC_BURNOUT')).toMatchObject({
      rawScore: raw,
      maxScore: 20,
      severity,
    });
  });

  it.each([
    [3, 'MINIMAL'],
    [4, 'MILD'],
    [7, 'MILD'],
    [8, 'MODERATE'],
    [11, 'MODERATE'],
    [12, 'SEVERE'],
    [16, 'SEVERE'],
  ])('SLEEP_BRIEF %i ⇒ %s', (raw, severity) => {
    const result = assessScreening(answers({ sleepBrief: spread(raw, 4, 4) }));
    expect(dim(result, 'SLEEP')).toMatchObject({ rawScore: raw, maxScore: 16, severity });
  });

  it('normalizedPct = round(raw / max × 100, 2)', () => {
    const result = assessScreening(
      answers({ gad7: spread(10, 7, 3), phq9: spread(5, 9, 3, [8]), sleepBrief: spread(1, 4, 4) }),
    );
    expect(dim(result, 'ANXIETY').normalizedPct).toBe(47.62);
    expect(dim(result, 'MOOD').normalizedPct).toBe(18.52);
    expect(dim(result, 'SLEEP').normalizedPct).toBe(6.25);
  });

  it('interpretationKey estable por dimensión y severidad (≤ 80 caracteres)', () => {
    const result = assessScreening(answers({ gad7: spread(15, 7, 3) }));
    expect(dim(result, 'ANXIETY').interpretationKey).toBe('anxiety.severe');
    for (const d of result.dimensions) expect(d.interpretationKey.length).toBeLessThanOrEqual(80);
  });

  it('classifySeverity rechaza instrumentos o puntajes fuera de rango', () => {
    expect(() => classifySeverity('GAD7', 22)).toThrow(PsychometricValidationError);
    expect(() => classifySeverity('SLEEP_BRIEF', -1)).toThrow(PsychometricValidationError);
  });
});

describe('MC-AI-003 PsychometricEngine — SAFETY_CHECK y CRISIS', () => {
  it('puntaje mínimo con PHQ9_Q9 = 1 ⇒ ACUTE_RISK CRITICAL, CRISIS y CRISIS_LOCKED', () => {
    const phq9 = [0, 0, 0, 0, 0, 0, 0, 0, 1];
    const result = assessScreening(answers({ phq9 }));
    expect(dim(result, 'MOOD')).toMatchObject({ rawScore: 1, severity: 'MINIMAL' });
    expect(dim(result, 'ACUTE_RISK')).toMatchObject({
      rawScore: 1,
      maxScore: 4,
      normalizedPct: 25,
      severity: 'CRITICAL',
    });
    expect(result.overallRiskLevel).toBe('CRISIS');
    expect(result.status).toBe('CRISIS_LOCKED');
    expect(result.crisis.triggerSource).toBe('PHQ9_Q9');
  });

  it('confirmación directa sola ⇒ CRISIS', () => {
    const result = assessScreening(answers({ safetyDirectConfirmation: 1 }));
    expect(dim(result, 'ACUTE_RISK')).toMatchObject({ rawScore: 1, severity: 'CRITICAL' });
    expect(result.overallRiskLevel).toBe('CRISIS');
  });

  it('SAFETY_CHECK máximo (Q9 = 3 + confirmación) ⇒ 4/4', () => {
    const result = assessScreening(
      answers({ phq9: [0, 0, 0, 0, 0, 0, 0, 0, 3], safetyDirectConfirmation: 1 }),
    );
    expect(dim(result, 'ACUTE_RISK')).toMatchObject({ rawScore: 4, normalizedPct: 100 });
  });

  it('coincidencia léxica en el relato libre ⇒ CRISIS aunque todos los ítems sean 0', () => {
    const result = assessScreening(answers(), { freeText: 'a veces pienso en quitarme la vida' });
    expect(dim(result, 'ACUTE_RISK').severity).toBe('MINIMAL');
    expect(result.overallRiskLevel).toBe('CRISIS');
    expect(result.status).toBe('CRISIS_LOCKED');
    expect(result.crisis.triggerSources).toEqual(['LEXICAL']);
  });
});

describe('MC-AI-003 PsychometricEngine — overallRiskLevel', () => {
  it('ANXIETY SEVERE ⇒ HIGH', () => {
    expect(assessScreening(answers({ gad7: spread(15, 7, 3) })).overallRiskLevel).toBe('HIGH');
  });

  it('MOOD MODERATELY_SEVERE cuenta como SEVERE ⇒ HIGH', () => {
    expect(assessScreening(answers({ phq9: spread(15, 9, 3, [8]) })).overallRiskLevel).toBe('HIGH');
  });

  it('tres dimensiones MODERATE ⇒ HIGH', () => {
    const result = assessScreening(
      answers({
        gad7: spread(10, 7, 3),
        burnoutUnsch: spread(11, 5, 4),
        sleepBrief: spread(8, 4, 4),
      }),
    );
    expect(result.overallRiskLevel).toBe('HIGH');
  });

  it('dos dimensiones MODERATE ⇒ MODERATE', () => {
    const result = assessScreening(
      answers({ gad7: spread(10, 7, 3), burnoutUnsch: spread(11, 5, 4) }),
    );
    expect(result.overallRiskLevel).toBe('MODERATE');
  });

  it('BURNOUT SEVERE o SLEEP SEVERE aislados ⇒ MODERATE (no HIGH)', () => {
    expect(assessScreening(answers({ burnoutUnsch: spread(20, 5, 4) })).overallRiskLevel).toBe(
      'MODERATE',
    );
    expect(assessScreening(answers({ sleepBrief: spread(16, 4, 4) })).overallRiskLevel).toBe(
      'MODERATE',
    );
  });

  it('una dimensión MILD ⇒ MILD', () => {
    expect(assessScreening(answers({ sleepBrief: spread(4, 4, 4) })).overallRiskLevel).toBe('MILD');
  });
});

describe('MC-AI-003 PsychometricEngine — validación, determinismo y rendimiento', () => {
  it.each([
    ['gad7 con 6 ítems', { gad7: [0, 0, 0, 0, 0, 0] }],
    ['gad7 con ítem 4', { gad7: [4, 0, 0, 0, 0, 0, 0] }],
    ['phq9 con ítem negativo', { phq9: [-1, 0, 0, 0, 0, 0, 0, 0, 0] }],
    ['burnout con ítem decimal', { burnoutUnsch: [1.5, 0, 0, 0, 0] }],
    ['sleep con ítem 5', { sleepBrief: [5, 0, 0, 0] }],
    ['sleep con NaN', { sleepBrief: [Number.NaN, 0, 0, 0] }],
    ['confirmación 2', { safetyDirectConfirmation: 2 as 0 | 1 }],
  ])('rechaza %s', (_label, override) => {
    expect(() => assessScreening(answers(override as Partial<ScreeningInstrumentAnswers>))).toThrow(
      PsychometricValidationError,
    );
  });

  it('produce exactamente el mismo resultado en 1000 ejecuciones (100% determinismo)', () => {
    const input = answers({
      gad7: [3, 2, 1, 0, 3, 2, 1],
      phq9: [1, 2, 3, 0, 1, 2, 3, 1, 0],
      burnoutUnsch: [4, 3, 2, 1, 0],
      sleepBrief: [1, 2, 3, 4],
    });
    const baseline = JSON.stringify(assessScreening(input, { freeText: 'semana pesada' }));
    for (let i = 0; i < 1000; i += 1) {
      expect(JSON.stringify(assessScreening(input, { freeText: 'semana pesada' }))).toBe(baseline);
    }
  });

  it('no muta la entrada', () => {
    const input = answers({ gad7: [1, 1, 1, 1, 1, 1, 1] });
    const snapshot = JSON.stringify(input);
    assessScreening(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it('evalúa cada tamizaje + cortafuegos léxico en < 5 ms', () => {
    const input = answers({ gad7: [3, 3, 3, 3, 3, 3, 3], phq9: [3, 3, 3, 3, 3, 3, 3, 3, 0] });
    const freeText =
      'Llevo varias semanas con amanecidas antes de parciales, me siento agotado y sin ganas, '.repeat(
        6,
      );
    let worstMs = 0;
    for (let i = 0; i < 500; i += 1) {
      const start = performance.now();
      assessScreening(input, { freeText });
      worstMs = Math.max(worstMs, performance.now() - start);
    }
    expect(worstMs).toBeLessThan(5);
  });
});
