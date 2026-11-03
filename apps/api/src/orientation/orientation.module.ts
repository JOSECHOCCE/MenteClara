import { Module } from "@nestjs/common";
import { OrientationController } from "./orientation.controller.js";
import { OrientationService } from "./orientation.service.js";

@Module({
  controllers: [OrientationController],
  providers: [OrientationService],
  exports: [OrientationService],
})
export class OrientationModule {}

