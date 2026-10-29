import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { SimulatorService } from "./simulator.service.js";
import { SimulatorController } from "./simulator.controller.js";
import { ChecklistService } from "./checklist.service.js";
import { ChecklistController } from "./checklist.controller.js";

@Module({
  imports: [PrismaModule],
  controllers: [SimulatorController, ChecklistController],
  providers: [SimulatorService, ChecklistService],
  exports: [SimulatorService, ChecklistService],
})
export class SimulatorModule {}
