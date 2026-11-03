import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { AuditModule } from "../common/audit/audit.module.js";
import { ProfessionalService } from "./professional.service.js";
import { ProfessionalController } from "./professional.controller.js";

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [ProfessionalController],
  providers: [ProfessionalService],
  exports: [ProfessionalService],
})
export class ProfessionalModule {}
