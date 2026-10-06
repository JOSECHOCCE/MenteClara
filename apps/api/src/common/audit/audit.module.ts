import { Module, Global } from "@nestjs/common";
import { AuditService } from "./audit.service.js";
import { StructuredLoggerService } from "./structured-logger.service.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";

@Global()
@Module({
  imports: [PrismaModule],
  providers: [AuditService, StructuredLoggerService],
  exports: [AuditService, StructuredLoggerService],
})
export class AuditModule {}
