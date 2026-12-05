import type { AnalyticsWindow, HeatmapReportResponse } from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { CACHE_PORT, CachePort } from '../../../core/ports/cache.port';
import {
  buildHeatmapReport,
  computeWindowStartUtc,
  formatHeatmapCsv,
} from '../domain/heatmap-aggregator.engine';
import {
  ANALYTICS_REPOSITORY_PORT,
  AnalyticsRepositoryPort,
} from './ports/analytics-repository.port';

export const HEATMAP_CACHE_TTL_SECONDS = 900;

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(ANALYTICS_REPOSITORY_PORT)
    private readonly analyticsRepository: AnalyticsRepositoryPort,
    @Inject(CACHE_PORT)
    private readonly cachePort: CachePort,
  ) {}

  async getHeatmap(window: AnalyticsWindow): Promise<HeatmapReportResponse> {
    const cacheKey = `analytics:heatmap:v1:${window}`;

    return this.cachePort.remember<HeatmapReportResponse>(
      cacheKey,
      HEATMAP_CACHE_TTL_SECONDS,
      async () => {
        const now = new Date();
        const sinceUtc = computeWindowStartUtc(window, now);
        const { cohorts, facultyUniqueStudents } =
          await this.analyticsRepository.loadSchoolCohortsInWindow(sinceUtc);

        // La supresión k-anonimato (k >= 10) se aplica estrictamente ANTES de escribir en Redis.
        return buildHeatmapReport({
          window,
          generatedAt: now.toISOString(),
          cohorts,
          facultyUniqueStudents,
        });
      },
    );
  }

  async getHeatmapCsv(window: AnalyticsWindow): Promise<string> {
    const report = await this.getHeatmap(window);
    return formatHeatmapCsv(report);
  }
}
