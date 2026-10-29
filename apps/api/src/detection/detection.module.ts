import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { AuditModule } from "../common/audit/audit.module.js";
import { RuleConfigurationService } from "./rule-configuration.service.js";
import { RuleConfigurationController } from "./rule-configuration.controller.js";

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [RuleConfigurationController],
  providers: [RuleConfigurationService],
  exports: [RuleConfigurationService],
})
export class DetectionModule {}
