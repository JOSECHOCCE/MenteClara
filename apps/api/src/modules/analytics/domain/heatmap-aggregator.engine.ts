import type {
  AnalyticsWindow,
  DimensionAverages,
  FacultyHeatmapSummary,
  HeatmapReportResponse,
  RiskDistributionPct,
  SchoolHeatmapCell,
  TopStressor,
} from '@campusmente/contracts';

/** Umbral estricto de k-anonimato institucional (`RNF-PRI-02`, `RF-ADM-01`). */
export const K_ANONYMITY_THRESHOLD = 10 as const;

export const ANALYTICS_WINDOW_DAYS: Readonly<Record<AnalyticsWindow, number>> = {
  '7d': 7,
  '30d': 30,
  semester: 180,
};

export type RiskLevelKey = keyof RiskDistributionPct;
export type ScreeningDimensionKey = keyof DimensionAverages;

const RISK_LEVEL_KEYS: readonly RiskLevelKey[] = ['MINIMAL', 'MILD', 'MODERATE', 'HIGH', 'CRISIS'];
const DIMENSION_KEYS: readonly ScreeningDimensionKey[] = [
  'ANXIETY',
  'MOOD',
  'ACADEMIC_BURNOUT',
  'SLEEP',
  'ACUTE_RISK',
];

const CSV_FORMULA_PREFIX_REGEX = /^(?:[\t\r\n]|[\s]*[=+\-@])/;
const CSV_NEEDS_QUOTING_REGEX = /[,"\r\n]/;
const MAX_TOP_STRESSORS = 5;

export interface RawSchoolAnalyticsCohort {
  facultyId: string;
  facultyCode: string;
  facultyName: string;
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  uniqueStudents: number;
  screeningsCount: number;
  riskCounts: Record<RiskLevelKey, number>;
  dimensionPctSums: Record<ScreeningDimensionKey, number>;
  dimensionCounts: Record<ScreeningDimensionKey, number>;
  stressorCounts: Record<string, number>;
}

export interface BuildHeatmapReportInput {
  window: AnalyticsWindow;
  generatedAt: string;
  cohorts: readonly RawSchoolAnalyticsCohort[];
  /** Conteo exacto `COUNT(DISTINCT user_id)` por facultad cuando proviene de BD. */
  facultyUniqueStudents?: Readonly<Record<string, number>>;
}

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeWindowStartUtc(window: AnalyticsWindow, now = new Date()): Date {
  const days = ANALYTICS_WINDOW_DAYS[window];
  return new Date(now.getTime() - days * 86_400_000);
}

function computeRiskDistributionPct(
  riskCounts: Readonly<Record<RiskLevelKey, number>>,
  screeningsCount: number,
): RiskDistributionPct {
  const denom = screeningsCount > 0 ? screeningsCount : 1;
  return {
    MINIMAL: roundTwoDecimals(((riskCounts.MINIMAL ?? 0) / denom) * 100),
    MILD: roundTwoDecimals(((riskCounts.MILD ?? 0) / denom) * 100),
    MODERATE: roundTwoDecimals(((riskCounts.MODERATE ?? 0) / denom) * 100),
    HIGH: roundTwoDecimals(((riskCounts.HIGH ?? 0) / denom) * 100),
    CRISIS: roundTwoDecimals(((riskCounts.CRISIS ?? 0) / denom) * 100),
  };
}

function computeDimensionAverages(
  sums: Readonly<Record<ScreeningDimensionKey, number>>,
  counts: Readonly<Record<ScreeningDimensionKey, number>>,
): DimensionAverages {
  const avg = (key: ScreeningDimensionKey): number => {
    const count = counts[key] ?? 0;
    if (count <= 0) return 0;
    return roundTwoDecimals((sums[key] ?? 0) / count);
  };
  return {
    ANXIETY: avg('ANXIETY'),
    MOOD: avg('MOOD'),
    ACADEMIC_BURNOUT: avg('ACADEMIC_BURNOUT'),
    SLEEP: avg('SLEEP'),
    ACUTE_RISK: avg('ACUTE_RISK'),
  };
}

function computeTopStressors(
  stressorCounts: Readonly<Record<string, number>>,
  screeningsCount: number,
): TopStressor[] {
  const denom = screeningsCount > 0 ? screeningsCount : 1;
  return Object.entries(stressorCounts)
    .filter(([, count]) => count > 0)
    .sort(([aKey, aCount], [bKey, bCount]) => bCount - aCount || aKey.localeCompare(bKey))
    .slice(0, MAX_TOP_STRESSORS)
    .map(([stressor, count]) => ({
      stressor,
      count,
      pct: roundTwoDecimals((count / denom) * 100),
    }));
}

/**
 * Construye el reporte institucional del mapa de calor UNSCH aplicando
 * k-anonimato estricto ($k \ge 10$ sobre `COUNT(DISTINCT user_id)`).
 *
 * Toda cohorte con menos de `K_ANONYMITY_THRESHOLD` estudiantes únicos se
 * suprime con `suppressed: true` y métricas en `null` ANTES de serializar o
 * almacenar en caché Redis.
 */
export function buildHeatmapReport(input: BuildHeatmapReportInput): HeatmapReportResponse {
  const sortedCohorts = [...input.cohorts].sort(
    (a, b) =>
      a.facultyCode.localeCompare(b.facultyCode) || a.schoolCode.localeCompare(b.schoolCode),
  );

  const schools: SchoolHeatmapCell[] = sortedCohorts.map((cohort) => {
    if (cohort.uniqueStudents < K_ANONYMITY_THRESHOLD) {
      return {
        facultyId: cohort.facultyId,
        facultyCode: cohort.facultyCode,
        facultyName: cohort.facultyName,
        schoolId: cohort.schoolId,
        schoolCode: cohort.schoolCode,
        schoolName: cohort.schoolName,
        suppressed: true,
        uniqueStudents: null,
        screeningsCount: null,
        riskDistributionPct: null,
        dimensionAverages: null,
        topStressors: null,
      };
    }

    return {
      facultyId: cohort.facultyId,
      facultyCode: cohort.facultyCode,
      facultyName: cohort.facultyName,
      schoolId: cohort.schoolId,
      schoolCode: cohort.schoolCode,
      schoolName: cohort.schoolName,
      suppressed: false,
      uniqueStudents: cohort.uniqueStudents,
      screeningsCount: cohort.screeningsCount,
      riskDistributionPct: computeRiskDistributionPct(cohort.riskCounts, cohort.screeningsCount),
      dimensionAverages: computeDimensionAverages(cohort.dimensionPctSums, cohort.dimensionCounts),
      topStressors: computeTopStressors(cohort.stressorCounts, cohort.screeningsCount),
    };
  });

  // Agrupación por facultad aplicando k-anonimato + protección anti-diferenciación
  interface FacultyAccumulator {
    facultyId: string;
    facultyCode: string;
    facultyName: string;
    schoolsCount: number;
    suppressedSchoolsCount: number;
    visibleSchoolsCount: number;
    sumUniqueFromCohorts: number;
    visibleUniqueSum: number;
    suppressedUniqueSum: number;
    screeningsCount: number;
    riskCounts: Record<RiskLevelKey, number>;
    dimensionPctSums: Record<ScreeningDimensionKey, number>;
    dimensionCounts: Record<ScreeningDimensionKey, number>;
    stressorCounts: Record<string, number>;
  }

  const facultyMap = new Map<string, FacultyAccumulator>();

  for (const cohort of sortedCohorts) {
    let acc = facultyMap.get(cohort.facultyId);
    if (!acc) {
      acc = {
        facultyId: cohort.facultyId,
        facultyCode: cohort.facultyCode,
        facultyName: cohort.facultyName,
        schoolsCount: 0,
        suppressedSchoolsCount: 0,
        visibleSchoolsCount: 0,
        sumUniqueFromCohorts: 0,
        visibleUniqueSum: 0,
        suppressedUniqueSum: 0,
        screeningsCount: 0,
        riskCounts: { MINIMAL: 0, MILD: 0, MODERATE: 0, HIGH: 0, CRISIS: 0 },
        dimensionPctSums: { ANXIETY: 0, MOOD: 0, ACADEMIC_BURNOUT: 0, SLEEP: 0, ACUTE_RISK: 0 },
        dimensionCounts: { ANXIETY: 0, MOOD: 0, ACADEMIC_BURNOUT: 0, SLEEP: 0, ACUTE_RISK: 0 },
        stressorCounts: {},
      };
      facultyMap.set(cohort.facultyId, acc);
    }

    acc.schoolsCount += 1;
    acc.sumUniqueFromCohorts += cohort.uniqueStudents;
    acc.screeningsCount += cohort.screeningsCount;

    if (cohort.uniqueStudents < K_ANONYMITY_THRESHOLD) {
      acc.suppressedSchoolsCount += 1;
      acc.suppressedUniqueSum += cohort.uniqueStudents;
    } else {
      acc.visibleSchoolsCount += 1;
      acc.visibleUniqueSum += cohort.uniqueStudents;
    }

    for (const key of RISK_LEVEL_KEYS) {
      acc.riskCounts[key] += cohort.riskCounts[key] ?? 0;
    }
    for (const key of DIMENSION_KEYS) {
      acc.dimensionPctSums[key] += cohort.dimensionPctSums[key] ?? 0;
      acc.dimensionCounts[key] += cohort.dimensionCounts[key] ?? 0;
    }
    for (const [stressor, count] of Object.entries(cohort.stressorCounts)) {
      acc.stressorCounts[stressor] = (acc.stressorCounts[stressor] ?? 0) + count;
    }
  }

  const faculties: FacultyHeatmapSummary[] = Array.from(facultyMap.values())
    .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode))
    .map((acc) => {
      const exactUnique = input.facultyUniqueStudents?.[acc.facultyId] ?? acc.sumUniqueFromCohorts;
      // Supresión primaria (< k) o supresión complementaria anti-diferenciación
      // cuando existen escuelas visibles y las suprimidas o el residuo neto suman < k (> 0).
      const netResidualUnique = exactUnique - acc.visibleUniqueSum;
      const complementaryLeakRisk =
        acc.visibleSchoolsCount > 0 &&
        acc.suppressedUniqueSum > 0 &&
        (acc.suppressedUniqueSum < K_ANONYMITY_THRESHOLD ||
          netResidualUnique < K_ANONYMITY_THRESHOLD);
      const suppressed = exactUnique < K_ANONYMITY_THRESHOLD || complementaryLeakRisk;

      if (suppressed) {
        return {
          facultyId: acc.facultyId,
          facultyCode: acc.facultyCode,
          facultyName: acc.facultyName,
          schoolsCount: acc.schoolsCount,
          suppressedSchoolsCount: acc.suppressedSchoolsCount,
          suppressed: true,
          uniqueStudents: null,
          screeningsCount: null,
          riskDistributionPct: null,
          dimensionAverages: null,
          topStressors: null,
        };
      }

      return {
        facultyId: acc.facultyId,
        facultyCode: acc.facultyCode,
        facultyName: acc.facultyName,
        schoolsCount: acc.schoolsCount,
        suppressedSchoolsCount: acc.suppressedSchoolsCount,
        suppressed: false,
        uniqueStudents: exactUnique,
        screeningsCount: acc.screeningsCount,
        riskDistributionPct: computeRiskDistributionPct(acc.riskCounts, acc.screeningsCount),
        dimensionAverages: computeDimensionAverages(acc.dimensionPctSums, acc.dimensionCounts),
        topStressors: computeTopStressors(acc.stressorCounts, acc.screeningsCount),
      };
    });

  return {
    window: input.window,
    kAnonymityThreshold: K_ANONYMITY_THRESHOLD,
    generatedAt: input.generatedAt,
    faculties,
    schools,
  };
}

/**
 * Neutraliza prefijos peligrosos de *CSV Formula Injection* (`=`, `+`, `-`, `@`, `\t`, `\r`)
 * anteponiendo una comilla simple `'` y escapa comillas/comas/saltos de línea RFC 4180.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }

  const text = String(value);
  const neutralized = CSV_FORMULA_PREFIX_REGEX.test(text) ? `'${text}` : text;

  if (CSV_NEEDS_QUOTING_REGEX.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }

  return neutralized;
}

const HEATMAP_CSV_HEADER = [
  'facultyCode',
  'facultyName',
  'schoolCode',
  'schoolName',
  'kStatus',
  'uniqueStudents',
  'screeningsCount',
  'riskMinimalPct',
  'riskMildPct',
  'riskModeratePct',
  'riskHighPct',
  'riskCrisisPct',
  'avgAnxietyPct',
  'avgMoodPct',
  'avgBurnoutPct',
  'avgSleepPct',
  'avgAcuteRiskPct',
  'topStressors',
].join(',');

/**
 * Serializa el reporte del mapa de calor a CSV seguro (`text/csv; charset=utf-8`),
 * manteniendo ocultas las cohortes con `suppressed: true` y neutralizando fórmulas.
 */
export function formatHeatmapCsv(report: HeatmapReportResponse): string {
  const rows: string[] = [HEATMAP_CSV_HEADER];

  for (const school of report.schools) {
    if (school.suppressed) {
      rows.push(
        [
          school.facultyCode,
          school.facultyName,
          school.schoolCode,
          school.schoolName,
          'SUPPRESSED',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ]
          .map(sanitizeCsvCell)
          .join(','),
      );
      continue;
    }

    const stressorsText = (school.topStressors ?? [])
      .map((item) => `${item.stressor}:${item.pct}%`)
      .join('; ');

    rows.push(
      [
        school.facultyCode,
        school.facultyName,
        school.schoolCode,
        school.schoolName,
        'OK',
        school.uniqueStudents,
        school.screeningsCount,
        school.riskDistributionPct?.MINIMAL ?? 0,
        school.riskDistributionPct?.MILD ?? 0,
        school.riskDistributionPct?.MODERATE ?? 0,
        school.riskDistributionPct?.HIGH ?? 0,
        school.riskDistributionPct?.CRISIS ?? 0,
        school.dimensionAverages?.ANXIETY ?? 0,
        school.dimensionAverages?.MOOD ?? 0,
        school.dimensionAverages?.ACADEMIC_BURNOUT ?? 0,
        school.dimensionAverages?.SLEEP ?? 0,
        school.dimensionAverages?.ACUTE_RISK ?? 0,
        stressorsText,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return `${rows.join('\n')}\n`;
}
