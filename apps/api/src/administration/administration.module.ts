import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { MetricsService } from "./metrics.service.js";
import { MetricsController, UsageEventsController } from "./metrics.controller.js";

@Module({
  imports: [PrismaModule],
  controllers: [MetricsController, UsageEventsController],
  providers: [MetricsService],
  exports: [MetricsService],
})
export class AdministrationModule {}
