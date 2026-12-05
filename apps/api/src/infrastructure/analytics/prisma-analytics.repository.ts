import type { RecentBackupSummary } from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type {
  AnalyticsRepositoryPort,
  DatabaseHealthCheckResult,
  LoadedAnalyticsCohorts,
} from '../../modules/analytics/application/ports/analytics-repository.port';
import type {
  RawSchoolAnalyticsCohort,
  RiskLevelKey,
  ScreeningDimensionKey,
} from '../../modules/analytics/domain/heatmap-aggregator.engine';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class PrismaAnalyticsRepository implements AnalyticsRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async loadSchoolCohortsInWindow(sinceUtc: Date): Promise<LoadedAnalyticsCohorts> {
    const schools = await this.prisma.school.findMany({
      where: {
        isActive: true,
        faculty: { isActive: true },
      },
      include: {
        faculty: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [{ faculty: { code: 'asc' } }, { code: 'asc' }],
    });

    const cohortBySchoolId = new Map<string, RawSchoolAnalyticsCohort>();
    const schoolUserSets = new Map<string, Set<string>>();
    const facultyUserSets = new Map<string, Set<string>>();

    for (const school of schools) {
      cohortBySchoolId.set(school.id, {
        facultyId: school.faculty.id,
        facultyCode: school.faculty.code,
        facultyName: school.faculty.name,
        schoolId: school.id,
        schoolCode: school.code,
        schoolName: school.name,
        uniqueStudents: 0,
        screeningsCount: 0,
        riskCounts: { MINIMAL: 0, MILD: 0, MODERATE: 0, HIGH: 0, CRISIS: 0 },
        dimensionPctSums: { ANXIETY: 0, MOOD: 0, ACADEMIC_BURNOUT: 0, SLEEP: 0, ACUTE_RISK: 0 },
        dimensionCounts: { ANXIETY: 0, MOOD: 0, ACADEMIC_BURNOUT: 0, SLEEP: 0, ACUTE_RISK: 0 },
        stressorCounts: {},
      });
      schoolUserSets.set(school.id, new Set<string>());
      if (!facultyUserSets.has(school.faculty.id)) {
        facultyUserSets.set(school.faculty.id, new Set<string>());
      }
    }

    const screenings = await this.prisma.screening.findMany({
      where: {
        completedAt: { gte: sinceUtc },
      },
      select: {
        userId: true,
        schoolIdSnapshot: true,
        overallRiskLevel: true,
        triggersSelected: true,
        dimensionScores: {
          select: {
            dimension: true,
            normalizedPct: true,
          },
        },
      },
    });

    for (const screening of screenings) {
      const cohort = cohortBySchoolId.get(screening.schoolIdSnapshot);
      if (!cohort) {
        continue;
      }

      schoolUserSets.get(cohort.schoolId)?.add(screening.userId);
      facultyUserSets.get(cohort.facultyId)?.add(screening.userId);

      cohort.screeningsCount += 1;

      const riskKey = screening.overallRiskLevel as RiskLevelKey;
      cohort.riskCounts[riskKey] = (cohort.riskCounts[riskKey] ?? 0) + 1;

      for (const score of screening.dimensionScores) {
        const dimKey = score.dimension as ScreeningDimensionKey;
        cohort.dimensionPctSums[dimKey] =
          (cohort.dimensionPctSums[dimKey] ?? 0) + Number(score.normalizedPct);
        cohort.dimensionCounts[dimKey] = (cohort.dimensionCounts[dimKey] ?? 0) + 1;
      }

      if (Array.isArray(screening.triggersSelected)) {
        for (const item of screening.triggersSelected) {
          if (typeof item === 'string') {
            const trimmed = item.trim();
            if (trimmed.length > 0) {
              cohort.stressorCounts[trimmed] = (cohort.stressorCounts[trimmed] ?? 0) + 1;
            }
          }
        }
      }
    }

    const cohorts: RawSchoolAnalyticsCohort[] = [];
    for (const [schoolId, cohort] of cohortBySchoolId.entries()) {
      cohort.uniqueStudents = schoolUserSets.get(schoolId)?.size ?? 0;
      cohorts.push(cohort);
    }

    const facultyUniqueStudents: Record<string, number> = {};
    for (const [facultyId, users] of facultyUserSets.entries()) {
      facultyUniqueStudents[facultyId] = users.size;
    }

    return {
      cohorts,
      facultyUniqueStudents,
    };
  }

  async checkDatabaseAndPgVectorHealth(): Promise<DatabaseHealthCheckResult> {
    const startedAt = Date.now();
    try {
      const rows = await this.prisma.$queryRaw<Array<{ extname: string }>>`
        SELECT extname
        FROM pg_extension
        WHERE extname = 'vector'
      `;
      return {
        status: 'UP',
        pgvectorInstalled: rows.some((row) => row.extname === 'vector'),
        latencyMs: Math.max(0, Date.now() - startedAt),
      };
    } catch {
      return {
        status: 'DOWN',
        pgvectorInstalled: false,
        latencyMs: Math.max(0, Date.now() - startedAt),
      };
    }
  }

  async listRecentBackupRecords(limit: number): Promise<RecentBackupSummary[]> {
    const records = await this.prisma.backupRecord.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return records.map((record) => ({
      id: record.id,
      triggeredBy: record.triggeredBy,
      storageKey: record.storageKey,
      sizeBytes: Number(record.sizeBytes),
      checksumSha256: record.checksumSha256,
      encryptionKeyVersion: record.encryptionKeyVersion,
      status: record.status,
      durationMs: record.durationMs,
      errorMessage: record.errorMessage,
      createdAt: record.createdAt.toISOString(),
    }));
  }
}
