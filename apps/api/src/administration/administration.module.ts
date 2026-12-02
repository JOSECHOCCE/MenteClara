import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { MetricsService } from "./metrics.service.js";
import {
  MetricsController,
  UsageEventsController,
} from "./metrics.controller.js";
import { AdminAuditService } from "./admin-audit.service.js";
import { AdminAuditController } from "./admin-audit.controller.js";
import { AdminSettingsService } from "./admin-settings.service.js";
import { AdminSettingsController } from "./admin-settings.controller.js";
import { AdminIncidentsService } from "./admin-incidents.service.js";
import { AdminIncidentsController } from "./admin-incidents.controller.js";

@Module({
  imports: [PrismaModule],
  controllers: [
    MetricsController,
    UsageEventsController,
    AdminAuditController,
    AdminSettingsController,
    AdminIncidentsController,
  ],
  providers: [
    MetricsService,
    AdminAuditService,
    AdminSettingsService,
    AdminIncidentsService,
  ],
  exports: [
    MetricsService,
    AdminAuditService,
    AdminSettingsService,
    AdminIncidentsService,
  ],
})
export class AdministrationModule {}
