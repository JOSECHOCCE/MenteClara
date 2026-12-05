import { describe, expect, it } from 'vitest';
import {
  K_ANONYMITY_THRESHOLD,
  buildHeatmapReport,
  formatHeatmapCsv,
  sanitizeCsvCell,
  type RawSchoolAnalyticsCohort,
} from './heatmap-aggregator.engine';

function makeCohort(
  overrides: Partial<RawSchoolAnalyticsCohort> & {
    schoolId: string;
    schoolCode: string;
    schoolName: string;
    facultyId: string;
    facultyCode: string;
    facultyName: string;
    uniqueStudents: number;
    screeningsCount: number;
  },
): RawSchoolAnalyticsCohort {
  return {
    riskCounts: { MINIMAL: 0, MILD: 0, MODERATE: 0, HIGH: 0, CRISIS: 0 },
    dimensionPctSums: { ANXIETY: 0, MOOD: 0, ACADEMIC_BURNOUT: 0, SLEEP: 0, ACUTE_RISK: 0 },
    dimensionCounts: { ANXIETY: 0, MOOD: 0, ACADEMIC_BURNOUT: 0, SLEEP: 0, ACUTE_RISK: 0 },
    stressorCounts: {},
    ...overrides,
  };
}

describe('MC-DOM-004 HeatmapAggregator (k-anonymity >= 10) & Safe CSV Exporter', () => {
  it('suprime estrictamente escuelas con < 10 estudiantes únicos incluso si tienen >= 10 tamizajes repetidos', () => {
    expect(K_ANONYMITY_THRESHOLD).toBe(10);

    const report = buildHeatmapReport({
      window: '30d',
      generatedAt: '2026-12-05T20:00:00.000Z',
      cohorts: [
        makeCohort({
          facultyId: 'fac-1',
          facultyCode: 'F1',
          facultyName: 'Facultad Ingeniería',
          schoolId: 'sch-9',
          schoolCode: 'ING9',
          schoolName: 'Escuela Nueve',
          uniqueStudents: 9,
          screeningsCount: 15,
          riskCounts: { MINIMAL: 3, MILD: 3, MODERATE: 5, HIGH: 3, CRISIS: 1 },
          dimensionPctSums: {
            ANXIETY: 750,
            MOOD: 450,
            ACADEMIC_BURNOUT: 900,
            SLEEP: 600,
            ACUTE_RISK: 25,
          },
          dimensionCounts: {
            ANXIETY: 15,
            MOOD: 15,
            ACADEMIC_BURNOUT: 15,
            SLEEP: 15,
            ACUTE_RISK: 15,
          },
          stressorCounts: { EXAMS: 12 },
        }),
        makeCohort({
          facultyId: 'fac-2',
          facultyCode: 'F2',
          facultyName: 'Facultad Ciencias Salud',
          schoolId: 'sch-12',
          schoolCode: 'SAL12',
          schoolName: 'Escuela Doce',
          uniqueStudents: 12,
          screeningsCount: 12,
          riskCounts: { MINIMAL: 3, MILD: 3, MODERATE: 3, HIGH: 3, CRISIS: 0 },
          dimensionPctSums: {
            ANXIETY: 600,
            MOOD: 360,
            ACADEMIC_BURNOUT: 720,
            SLEEP: 480,
            ACUTE_RISK: 0,
          },
          dimensionCounts: {
            ANXIETY: 12,
            MOOD: 12,
            ACADEMIC_BURNOUT: 12,
            SLEEP: 12,
            ACUTE_RISK: 12,
          },
          stressorCounts: { EXAMS: 10, SLEEP_DEPRIVATION: 6 },
        }),
      ],
    });

    const sch9 = report.schools.find((s) => s.schoolId === 'sch-9')!;
    expect(sch9.suppressed).toBe(true);
    expect(sch9.uniqueStudents).toBeNull();
    expect(sch9.screeningsCount).toBeNull();
    expect(sch9.riskDistributionPct).toBeNull();
    expect(sch9.dimensionAverages).toBeNull();
    expect(sch9.topStressors).toBeNull();

    const sch12 = report.schools.find((s) => s.schoolId === 'sch-12')!;
    expect(sch12.suppressed).toBe(false);
    expect(sch12.uniqueStudents).toBe(12);
    expect(sch12.riskDistributionPct).toEqual({
      MINIMAL: 25,
      MILD: 25,
      MODERATE: 25,
      HIGH: 25,
      CRISIS: 0,
    });
    expect(sch12.dimensionAverages).toEqual({
      ANXIETY: 50,
      MOOD: 30,
      ACADEMIC_BURNOUT: 60,
      SLEEP: 40,
      ACUTE_RISK: 0,
    });
  });

  it('neutraliza prefijos de CSV Formula Injection (=, +, -, @, \\t, \\r) y oculta filas suprimidas en CSV', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(sanitizeCsvCell('+1+2')).toBe("'+1+2");
    expect(sanitizeCsvCell('-SUM(A1:A2)')).toBe("'-SUM(A1:A2)");
    expect(sanitizeCsvCell('@evil')).toBe("'@evil");
    expect(sanitizeCsvCell('\tpayload')).toBe("'\tpayload");
    expect(sanitizeCsvCell('\rpayload')).toBe(`"'\rpayload"`);
    expect(sanitizeCsvCell(' =1+1')).toBe("' =1+1");
    expect(sanitizeCsvCell('  -2+3')).toBe("'  -2+3");
    expect(sanitizeCsvCell('\n=1+1')).toBe(`"'\n=1+1"`);
    expect(sanitizeCsvCell('EXAMS\r=1+1')).toBe(`"EXAMS\r=1+1"`);
    expect(sanitizeCsvCell('Ingeniería de Sistemas')).toBe('Ingeniería de Sistemas');

    const report = buildHeatmapReport({
      window: '7d',
      generatedAt: '2026-12-05T20:00:00.000Z',
      cohorts: [
        makeCohort({
          facultyId: 'f-inj',
          facultyCode: 'FI',
          facultyName: '=HYPERLINK("http://evil")',
          schoolId: 's-inj',
          schoolCode: 'SI',
          schoolName: 'Escuela Pequeña',
          uniqueStudents: 5,
          screeningsCount: 5,
          riskCounts: { MINIMAL: 0, MILD: 0, MODERATE: 0, HIGH: 5, CRISIS: 0 },
        }),
      ],
    });

    const csv = formatHeatmapCsv(report);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain('SUPPRESSED');
    expect(csv).not.toContain(',100,');
  });

  it('aplica supresión complementaria a nivel facultad para evitar ataques por diferenciación', () => {
    const report = buildHeatmapReport({
      window: 'semester',
      generatedAt: '2026-12-05T20:00:00.000Z',
      cohorts: [
        makeCohort({
          facultyId: 'fac-mix',
          facultyCode: 'FM',
          facultyName: 'Facultad Mixta',
          schoolId: 'sch-visible',
          schoolCode: 'SV',
          schoolName: 'Escuela Visible',
          uniqueStudents: 12,
          screeningsCount: 12,
          riskCounts: { MINIMAL: 6, MILD: 6, MODERATE: 0, HIGH: 0, CRISIS: 0 },
        }),
        makeCohort({
          facultyId: 'fac-mix',
          facultyCode: 'FM',
          facultyName: 'Facultad Mixta',
          schoolId: 'sch-tiny',
          schoolCode: 'ST',
          schoolName: 'Escuela Pequeña',
          uniqueStudents: 3,
          screeningsCount: 3,
          riskCounts: { MINIMAL: 0, MILD: 0, MODERATE: 0, HIGH: 0, CRISIS: 3 },
        }),
      ],
      facultyUniqueStudents: { 'fac-mix': 15 },
    });

    expect(report.schools.find((s) => s.schoolId === 'sch-visible')?.suppressed).toBe(false);
    expect(report.schools.find((s) => s.schoolId === 'sch-tiny')?.suppressed).toBe(true);

    const facMix = report.faculties.find((f) => f.facultyId === 'fac-mix')!;
    expect(facMix.suppressed).toBe(true);
    expect(facMix.uniqueStudents).toBeNull();
    expect(facMix.riskDistributionPct).toBeNull();
  });
});
