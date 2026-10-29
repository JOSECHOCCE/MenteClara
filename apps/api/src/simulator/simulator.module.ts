import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { SimulatorService } from "./simulator.service.js";
import { SimulatorController } from "./simulator.controller.js";

@Module({
  imports: [PrismaModule],
  controllers: [SimulatorController],
  providers: [SimulatorService],
  exports: [SimulatorService],
})
export class SimulatorModule {}
