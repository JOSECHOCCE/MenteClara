import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { AuditModule } from "../common/audit/audit.module.js";
import { InstrumentService } from "./instrument.service.js";
import { InstrumentController } from "./instrument.controller.js";
import { AssessmentService } from "./assessment.service.js";
import { AssessmentController } from "./assessment.controller.js";

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [InstrumentController, AssessmentController],
  providers: [InstrumentService, AssessmentService],
  exports: [InstrumentService, AssessmentService],
})
export class AssessmentModule {}

