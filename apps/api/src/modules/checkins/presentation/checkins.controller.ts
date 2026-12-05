import {
  CheckinTrendsQuerySchema,
  UpsertDailyCheckinRequestSchema,
  type CheckinTrendsResponse,
  type UpsertDailyCheckinResponse,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { ActiveSessionRecord } from '../../../core/ports/session-store.port';
import {
  ClinicalResource,
  CurrentSession,
  Roles,
} from '../../identity/presentation/auth.decorators';
import { ClinicalPrivacyGuard } from '../../identity/presentation/guards/clinical-privacy.guard';
import { CsrfGuard } from '../../identity/presentation/guards/csrf.guard';
import { RolesGuard } from '../../identity/presentation/guards/roles.guard';
import { SessionGuard } from '../../identity/presentation/guards/session.guard';
import { resolveClientIp } from '../../identity/presentation/http-context.helper';
import { CheckinsService } from '../application/checkins.service';

@Controller('api/v1/checkins')
@ClinicalResource('DAILY_CHECKIN')
@UseGuards(SessionGuard, ClinicalPrivacyGuard, RolesGuard)
@Roles('STUDENT')
export class CheckinsController {
  constructor(@Inject(CheckinsService) private readonly checkinsService: CheckinsService) {}

  @Post()
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async upsertCheckin(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<UpsertDailyCheckinResponse> {
    const dto = UpsertDailyCheckinRequestSchema.parse(body);
    return this.checkinsService.upsertTodayCheckin(session.userId, dto, resolveClientIp(req));
  }

  @Get('trends')
  async getTrends(
    @CurrentSession() session: ActiveSessionRecord,
    @Query() query: Record<string, unknown>,
  ): Promise<CheckinTrendsResponse> {
    const { window } = CheckinTrendsQuerySchema.parse(query);
    return this.checkinsService.getTrends(session.userId, window);
  }
}
