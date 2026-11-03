import { Module } from "@nestjs/common";
import { OrientationController } from "./orientation.controller.js";
import { OrientationService } from "./orientation.service.js";
import { ORIENTATION_ASSISTANT_PORT } from "./orientation-assistant.port.js";
import { MockGeminiOrientationAdapter } from "./adapters/mock-gemini-orientation.adapter.js";

@Module({
  controllers: [OrientationController],
  providers: [
    OrientationService,
    {
      provide: ORIENTATION_ASSISTANT_PORT,
      useClass: MockGeminiOrientationAdapter,
    },
  ],
  exports: [OrientationService, ORIENTATION_ASSISTANT_PORT],
})
export class OrientationModule {}


