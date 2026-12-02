import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  Header,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import { Roles, CurrentUser } from "../common/index.js";
import {
  UserRole,
  type AuthenticatedUser,
  type DashboardMetricsViewModel,
} from "@campusmente/contracts";
import { MetricsService, type RecordEventResult } from "./metrics.service.js";

/**
 * Controlador para ingesta de eventos de uso operativo y telemetría (CM-ADM-001, CM-ADM-002 / S1, S2)
 */
@Controller("usage-events")
export class UsageEventsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async recordUsageEvent(
    @Body() body: unknown,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<RecordEventResult> {
    return this.metricsService.recordUsageEvent(body, { userId: user?.id });
  }
}

/**
 * Controlador de métricas de administración (CM-ADM-001, CM-ADM-002, CM-ADM-004, CM-ADM-005 / RF-ADMIN-03, RF-ADMIN-05, HU-ADMIN-03, HU-ADMIN-06)
 */
@Controller(["administration/metrics", "admin/metrics"])
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Post("events")
  @HttpCode(HttpStatus.OK)
  async recordMetricEvent(
    @Body() body: unknown,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<RecordEventResult> {
    return this.metricsService.recordUsageEvent(body, { userId: user?.id });
  }

  @Get("summary")
  @Roles(UserRole.ADMIN)
  async getSummary(@Query() query: unknown) {
    return this.metricsService.getAggregatedSummary(query);
  }

  @Get("dashboard")
  @Roles(UserRole.ADMIN)
  async getDashboard(
    @Query() query: unknown,
  ): Promise<DashboardMetricsViewModel> {
    return this.metricsService.getDashboardViewModel(query);
  }

  @Get("export.csv")
  @Roles(UserRole.ADMIN)
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Cache-Control", "no-store, no-cache, must-revalidate")
  async exportCsvFile(
    @Query() query: unknown,
    @CurrentUser() user?: AuthenticatedUser,
    @Res({ passthrough: true }) res?: Response,
  ): Promise<string> {
    return this.handleCsvExport(query, user, res);
  }

  @Get("export")
  @Roles(UserRole.ADMIN)
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Cache-Control", "no-store, no-cache, must-revalidate")
  async exportCsv(
    @Query() query: unknown,
    @CurrentUser() user?: AuthenticatedUser,
    @Res({ passthrough: true }) res?: Response,
  ): Promise<string> {
    return this.handleCsvExport(query, user, res);
  }

  private async handleCsvExport(
    query: unknown,
    user?: AuthenticatedUser,
    res?: Response,
  ): Promise<string> {
    const result = await this.metricsService.exportAggregatedMetricsCsv(query, {
      user,
    });
    if (res) {
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${result.filename}"`,
      );
    }
    return result.csv;
  }
}
