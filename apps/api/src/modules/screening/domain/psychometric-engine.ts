import { evaluateCrisisFirewall, type CrisisFirewallResult } from './crisis-firewall';
import { PsychometricValidationError } from './psychometric-validation.error';

export { PsychometricValidationError } from './psychometric-validation.error';

export type InstrumentCode = 'GAD7' | 'PHQ9' | 'BURNOUT_UNSCH' | 'SLEEP_BRIEF' | 'SAFETY_CHECK';

export type ScreeningDimensionCode =
  'ANXIETY' | 'MOOD' | 'ACADEMIC_BURNOUT' | 'SLEEP' | 'ACUTE_RISK';

export type DimensionSeverityLevel =
  'MINIMAL' | 'MILD' | 'MODERATE' | 'MODERATELY_SEVERE' | 'SEVERE' | 'CRITICAL';

export type OverallRiskLevel = 'MINIMAL' | 'MILD' | 'MODERATE' | 'HIGH' | 'CRISIS';

export type ScoredScreeningStatus = 'SCORED' | 'CRISIS_LOCKED';

export interface ScreeningInstrumentAnswers {
  /** GAD-7: 7 ítems `0..3`. */
  gad7: readonly number[];
  /** PHQ-9: 9 ítems `0..3` (el índice 8 es `PHQ9_Q9`). */
  phq9: readonly number[];
  /** Burnout académico UNSCH: 5 ítems `0..4`. */
  burnoutUnsch: readonly number[];
  /** Índice breve de sueño: 4 ítems `0..4`. */
  sleepBrief: readonly number[];
  /** Confirmación directa de urgencia `SAFETY_CHECK` (`0` | `1`). */
  safetyDirectConfirmation: 0 | 1;
}

export interface AssessScreeningOptions {
  freeText?: string | null;
}

export interface DimensionScore {
  dimension: ScreeningDimensionCode;
  instrumentCode: InstrumentCode;
  rawScore: number;
  maxScore: number;
  normalizedPct: number;
  severity: DimensionSeverityLevel;
  interpretationKey: string;
}

export interface ScreeningAssessment {
  dimensions: DimensionScore[];
  overallRiskLevel: OverallRiskLevel;
  status: ScoredScreeningStatus;
  crisis: CrisisFirewallResult;
}

interface InstrumentSpec {
  readonly dimension: ScreeningDimensionCode;
  readonly itemCount: number;
  readonly maxItemValue: number;
  readonly maxScore: number;
  /** Cortes ascendentes `[límite superior inclusivo, severidad]` (`docs/05` §3). */
  readonly cutoffs: ReadonlyArray<readonly [number, DimensionSeverityLevel]>;
}

const INSTRUMENTS: Readonly<Record<InstrumentCode, InstrumentSpec>> = {
  GAD7: {
    dimension: 'ANXIETY',
    itemCount: 7,
    maxItemValue: 3,
    maxScore: 21,
    cutoffs: [
      [4, 'MINIMAL'],
      [9, 'MILD'],
      [14, 'MODERATE'],
      [21, 'SEVERE'],
    ],
  },
  PHQ9: {
    dimension: 'MOOD',
    itemCount: 9,
    maxItemValue: 3,
    maxScore: 27,
    cutoffs: [
      [4, 'MINIMAL'],
      [9, 'MILD'],
      [14, 'MODERATE'],
      [19, 'MODERATELY_SEVERE'],
      [27, 'SEVERE'],
    ],
  },
  BURNOUT_UNSCH: {
    dimension: 'ACADEMIC_BURNOUT',
    itemCount: 5,
    maxItemValue: 4,
    maxScore: 20,
    cutoffs: [
      [5, 'MINIMAL'],
      [10, 'MILD'],
      [15, 'MODERATE'],
      [20, 'SEVERE'],
    ],
  },
  SLEEP_BRIEF: {
    dimension: 'SLEEP',
    itemCount: 4,
    maxItemValue: 4,
    maxScore: 16,
    cutoffs: [
      [3, 'MINIMAL'],
      [7, 'MILD'],
      [11, 'MODERATE'],
      [16, 'SEVERE'],
    ],
  },
  SAFETY_CHECK: {
    dimension: 'ACUTE_RISK',
    itemCount: 2,
    maxItemValue: 3,
    maxScore: 4,
    cutoffs: [
      [0, 'MINIMAL'],
      [4, 'CRITICAL'],
    ],
  },
};

const PHQ9_ITEM9_INDEX = 8;

/** Clasifica un puntaje bruto según los cortes deterministas del instrumento. */
export function classifySeverity(
  instrument: InstrumentCode,
  rawScore: number,
): DimensionSeverityLevel {
  const spec = INSTRUMENTS[instrument];
  if (!Number.isInteger(rawScore) || rawScore < 0 || rawScore > spec.maxScore) {
    throw new PsychometricValidationError(
      `Puntaje ${String(rawScore)} fuera de rango para ${instrument} (0..${spec.maxScore}).`,
    );
  }
  for (const [upperBound, severity] of spec.cutoffs) {
    if (rawScore <= upperBound) {
      return severity;
    }
  }
  /* c8 ignore next */
  throw new PsychometricValidationError(`Cortes incompletos para ${instrument}.`);
}

function sumValidatedItems(instrument: InstrumentCode, items: readonly number[]): number {
  const spec = INSTRUMENTS[instrument];
  if (!Array.isArray(items) || items.length !== spec.itemCount) {
    throw new PsychometricValidationError(
      `${instrument} requiere exactamente ${spec.itemCount} ítems.`,
    );
  }
  let total = 0;
  for (const value of items) {
    if (!Number.isInteger(value) || value < 0 || value > spec.maxItemValue) {
      throw new PsychometricValidationError(
        `${instrument} admite ítems enteros entre 0 y ${spec.maxItemValue}.`,
      );
    }
    total += value;
  }
  return total;
}

function buildDimensionScore(instrument: InstrumentCode, rawScore: number): DimensionScore {
  const spec = INSTRUMENTS[instrument];
  const severity = classifySeverity(instrument, rawScore);
  return {
    dimension: spec.dimension,
    instrumentCode: instrument,
    rawScore,
    maxScore: spec.maxScore,
    // Aritmética entera antes de dividir para evitar errores de redondeo binario.
    normalizedPct: Math.round((rawScore * 10_000) / spec.maxScore) / 100,
    severity,
    interpretationKey: `${spec.dimension.toLowerCase()}.${severity.toLowerCase()}`,
  };
}

function isSevereClass(severity: DimensionSeverityLevel): boolean {
  return severity === 'SEVERE' || severity === 'MODERATELY_SEVERE';
}

function isModerateOrWorse(severity: DimensionSeverityLevel): boolean {
  return severity === 'MODERATE' || isSevereClass(severity);
}

function resolveOverallRiskLevel(
  dimensions: readonly DimensionScore[],
  crisisTriggered: boolean,
): OverallRiskLevel {
  if (crisisTriggered) {
    return 'CRISIS';
  }

  const clinical = dimensions.filter((d) => d.dimension !== 'ACUTE_RISK');
  const severityOf = (dimension: ScreeningDimensionCode): DimensionSeverityLevel =>
    clinical.find((d) => d.dimension === dimension)?.severity ?? 'MINIMAL';

  const moderateOrWorseCount = clinical.filter((d) => isModerateOrWorse(d.severity)).length;
  if (
    isSevereClass(severityOf('ANXIETY')) ||
    isSevereClass(severityOf('MOOD')) ||
    moderateOrWorseCount >= 3
  ) {
    return 'HIGH';
  }
  if (moderateOrWorseCount >= 1) {
    return 'MODERATE';
  }
  if (clinical.some((d) => d.severity === 'MILD')) {
    return 'MILD';
  }
  return 'MINIMAL';
}

/**
 * `PsychometricEngine` (`RF-EVA-02`): función pura y determinista que calcula las 5 dimensiones,
 * ejecuta el `CrisisFirewall` y consolida `overallRiskLevel` sin intervención de IA generativa (`RN-03`).
 */
export function assessScreening(
  answers: ScreeningInstrumentAnswers,
  options: AssessScreeningOptions = {},
): ScreeningAssessment {
  const gad7Raw = sumValidatedItems('GAD7', answers.gad7);
  const phq9Raw = sumValidatedItems('PHQ9', answers.phq9);
  const burnoutRaw = sumValidatedItems('BURNOUT_UNSCH', answers.burnoutUnsch);
  const sleepRaw = sumValidatedItems('SLEEP_BRIEF', answers.sleepBrief);

  const phq9Item9 = answers.phq9[PHQ9_ITEM9_INDEX]!;
  const crisis = evaluateCrisisFirewall({
    phq9Item9,
    safetyDirectConfirmation: answers.safetyDirectConfirmation,
    freeText: options.freeText ?? null,
  });
  const safetyRaw = phq9Item9 + answers.safetyDirectConfirmation;

  const dimensions: DimensionScore[] = [
    buildDimensionScore('GAD7', gad7Raw),
    buildDimensionScore('PHQ9', phq9Raw),
    buildDimensionScore('BURNOUT_UNSCH', burnoutRaw),
    buildDimensionScore('SLEEP_BRIEF', sleepRaw),
    buildDimensionScore('SAFETY_CHECK', safetyRaw),
  ];

  const overallRiskLevel = resolveOverallRiskLevel(dimensions, crisis.triggered);
  return {
    dimensions,
    overallRiskLevel,
    status: overallRiskLevel === 'CRISIS' ? 'CRISIS_LOCKED' : 'SCORED',
    crisis,
  };
}
