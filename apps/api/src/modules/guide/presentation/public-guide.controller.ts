import type { PublicGuideStatusResponse, PublicGuideStepsResponse } from '@campusmente/contracts';
import { Controller, Get, Inject } from '@nestjs/common';
import { GuideService } from '../application/guide.service';

@Controller('api/v1/public/guide')
export class PublicGuideController {
  constructor(@Inject(GuideService) private readonly guideService: GuideService) {}

  @Get('steps')
  async getPublicSteps(): Promise<PublicGuideStepsResponse> {
    return this.guideService.getPublicSteps();
  }

  @Get('status')
  async getPublicStatus(): Promise<PublicGuideStatusResponse> {
    return this.guideService.getPublicStatus();
  }
}
