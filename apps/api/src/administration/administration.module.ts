import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { MetricsService } from "./metrics.service.js";
import { MetricsController, UsageEventsController } from "./metrics.controller.js";
import { AdminAuditService } from "./admin-audit.service.js";
import { AdminAuditController } from "./admin-audit.controller.js";

@Module({
  imports: [PrismaModule],
  controllers: [MetricsController, UsageEventsController, AdminAuditController],
  providers: [MetricsService, AdminAuditService],
  exports: [MetricsService, AdminAuditService],
})
export class AdministrationModule {}
