import type { RecentBackupSummary } from '@campusmente/contracts';
import type { RawSchoolAnalyticsCohort } from '../../domain/heatmap-aggregator.engine';

export const ANALYTICS_REPOSITORY_PORT = Symbol('ANALYTICS_REPOSITORY_PORT');

export interface LoadedAnalyticsCohorts {
  cohorts: RawSchoolAnalyticsCohort[];
  facultyUniqueStudents: Record<string, number>;
}

export interface DatabaseHealthCheckResult {
  status: 'UP' | 'DOWN';
  pgvectorInstalled: boolean;
  latencyMs: number;
}

/**
 * Puerto hexagonal del módulo de analítica institucional y observabilidad administrativa.
 * Libre de dependencias de ORM o proveedores externos.
 */
export interface AnalyticsRepositoryPort {
  loadSchoolCohortsInWindow(sinceUtc: Date): Promise<LoadedAnalyticsCohorts>;
  checkDatabaseAndPgVectorHealth(): Promise<DatabaseHealthCheckResult>;
  listRecentBackupRecords(limit: number): Promise<RecentBackupSummary[]>;
}
