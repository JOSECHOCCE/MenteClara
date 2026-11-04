import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { Roles, CurrentUser } from "../common/index.js";
import { UserRole, type AuthenticatedUser, type DashboardMetricsViewModel } from "@campusmente/contracts";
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
 * Controlador de métricas de administración (CM-ADM-001, CM-ADM-002 / RF-ADMIN-03, HU-ADMIN-03)
 */
@Controller("administration/metrics")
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
  async getDashboard(@Query() query: unknown): Promise<DashboardMetricsViewModel> {
    return this.metricsService.getDashboardViewModel(query);
  }
}
