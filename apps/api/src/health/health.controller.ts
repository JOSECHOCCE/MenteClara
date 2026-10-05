import { Controller, Get, Res, HttpStatus, Inject } from "@nestjs/common";
import { Response } from "express";
import { HealthService } from "./health.service.js";

@Controller("health")
export class HealthController {
  constructor(
    @Inject(HealthService) private readonly healthService: HealthService,
  ) {}

  @Get("live")
  getLive() {
    return this.healthService.getLiveness();
  }

  @Get("ready")
  async getReady(@Res() res: Response) {
    const readiness = await this.healthService.getReadiness();
    if (readiness.status === "ok") {
      return res.status(HttpStatus.OK).json(readiness);
    } else {
      return res.status(HttpStatus.SERVICE_UNAVAILABLE).json(readiness);
    }
  }
}
