import {
  PublicCalmBreathingRequestSchema,
  type PublicCalmBreathingResponse,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { PublicCalmService } from '../application/public-calm.service';
import { SESSION_COOKIE_NAME } from '../domain/session-ttl.policy';
import { RateLimit } from './auth.decorators';
import { RedisRateLimitGuard } from './guards/redis-rate-limit.guard';

@Controller('api/v1/public/calm')
export class PublicCalmController {
  constructor(@Inject(PublicCalmService) private readonly publicCalmService: PublicCalmService) {}

  @Post('breathing')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RedisRateLimitGuard)
  @RateLimit({ scope: 'public_calm_breathing', limit: 30, windowSeconds: 3600 })
  async recordBreathing(
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<PublicCalmBreathingResponse> {
    const dto = PublicCalmBreathingRequestSchema.parse(body ?? {});
    const rawSessionToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    return this.publicCalmService.recordBreathingCompletion(dto, rawSessionToken);
  }
}
