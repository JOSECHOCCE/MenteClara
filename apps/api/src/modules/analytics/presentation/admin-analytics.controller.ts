import { HeatmapQuerySchema, type HeatmapReportResponse } from '@campusmente/contracts';
import { Controller, Get, HttpStatus, Inject, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../../identity/presentation/auth.decorators';
import { RolesGuard } from '../../identity/presentation/guards/roles.guard';
import { SessionGuard } from '../../identity/presentation/guards/session.guard';
import { AnalyticsService } from '../application/analytics.service';

@Controller('api/v1/admin/analytics')
@UseGuards(SessionGuard, RolesGuard)
@Roles('ADMIN')
export class AdminAnalyticsController {
  constructor(@Inject(AnalyticsService) private readonly analyticsService: AnalyticsService) {}

  @Get('heatmap')
  async getHeatmap(@Query() query: Record<string, unknown>): Promise<HeatmapReportResponse> {
    const { window } = HeatmapQuerySchema.parse(query);
    return this.analyticsService.getHeatmap(window);
  }

  @Get('heatmap.csv')
  async exportHeatmapCsv(
    @Query() query: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    const { window } = HeatmapQuerySchema.parse(query);
    const csv = await this.analyticsService.getHeatmapCsv(window);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="menteclara-unsch-heatmap-${window}.csv"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(HttpStatus.OK).send(csv);
  }
}
