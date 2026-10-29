import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { AuditModule } from "../common/audit/audit.module.js";
import { RuleConfigurationService } from "./rule-configuration.service.js";
import { RuleConfigurationController } from "./rule-configuration.controller.js";
import { ClinicalEvaluationService } from "./clinical-evaluation.service.js";
import { ClinicalEvaluationController } from "./clinical-evaluation.controller.js";

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [RuleConfigurationController, ClinicalEvaluationController],
  providers: [RuleConfigurationService, ClinicalEvaluationService],
  exports: [RuleConfigurationService, ClinicalEvaluationService],
})
export class DetectionModule {}

