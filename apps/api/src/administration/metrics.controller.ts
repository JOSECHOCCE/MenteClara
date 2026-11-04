import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { Roles } from "../common/index.js";
import { UserRole } from "@campusmente/contracts";
import { MetricsService, type RecordEventResult } from "./metrics.service.js";

/**
 * Controlador para ingesta de eventos de uso operativo y telemetría (CM-ADM-001, CM-ADM-002)
 */
@Controller("usage-events")
export class UsageEventsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async recordUsageEvent(@Body() body: unknown): Promise<RecordEventResult> {
    return this.metricsService.recordEvent(body);
  }
}

/**
 * Controlador de métricas de administración (CM-ADM-001 / RF-ADMIN-03, HU-ADMIN-03)
 */
@Controller("administration/metrics")
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Post("events")
  @HttpCode(HttpStatus.OK)
  async recordMetricEvent(@Body() body: unknown): Promise<RecordEventResult> {
    return this.metricsService.recordEvent(body);
  }

  @Get("summary")
  @Roles(UserRole.ADMIN)
  async getSummary(@Query() query: unknown) {
    return this.metricsService.getAggregatedSummary(query);
  }
}
