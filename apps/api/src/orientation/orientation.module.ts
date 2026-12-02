import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { RagModule } from "../rag/rag.module.js";
import { OrientationController } from "./orientation.controller.js";
import { OrientationService } from "./orientation.service.js";
import { OrientationAuditService } from "./orientation-audit.service.js";
import { ORIENTATION_ASSISTANT_PORT } from "./orientation-assistant.port.js";
import { MockGeminiOrientationAdapter } from "./adapters/mock-gemini-orientation.adapter.js";

@Module({
  imports: [PrismaModule, RagModule],
  controllers: [OrientationController],
  providers: [
    OrientationService,
    OrientationAuditService,
    {
      provide: ORIENTATION_ASSISTANT_PORT,
      useClass: MockGeminiOrientationAdapter,
    },
  ],
  exports: [
    OrientationService,
    OrientationAuditService,
    ORIENTATION_ASSISTANT_PORT,
  ],
})
export class OrientationModule {}
