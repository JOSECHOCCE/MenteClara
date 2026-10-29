import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { AuditModule } from "../common/audit/audit.module.js";
import { CrisisProtocolService } from "./crisis-protocol.service.js";
import { CrisisProtocolController } from "./crisis-protocol.controller.js";

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [CrisisProtocolController],
  providers: [CrisisProtocolService],
  exports: [CrisisProtocolService],
})
export class CrisisModule {}
