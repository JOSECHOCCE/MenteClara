import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { AuditModule } from "../common/audit/audit.module.js";
import { CrisisProtocolService } from "./crisis-protocol.service.js";
import { CrisisProtocolController } from "./crisis-protocol.controller.js";
import { CrisisInterceptionService } from "./crisis-interception.service.js";
import { CrisisInterceptionController } from "./crisis-interception.controller.js";

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [CrisisProtocolController, CrisisInterceptionController],
  providers: [CrisisProtocolService, CrisisInterceptionService],
  exports: [CrisisProtocolService, CrisisInterceptionService],
})
export class CrisisModule {}
