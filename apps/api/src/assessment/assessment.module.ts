import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { AuditModule } from "../common/audit/audit.module.js";
import { InstrumentService } from "./instrument.service.js";
import { InstrumentController } from "./instrument.controller.js";

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [InstrumentController],
  providers: [InstrumentService],
  exports: [InstrumentService],
})
export class AssessmentModule {}
