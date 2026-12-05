import {
  ResolveContextPassRequestSchema,
  type AttendContextPassResponse,
  type ResolveContextPassResponse,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import type { ActiveSessionRecord } from '../../../core/ports/session-store.port';
import {
  ClinicalResource,
  CurrentSession,
  RateLimit,
  Roles,
} from '../../identity/presentation/auth.decorators';
import { ClinicalPrivacyGuard } from '../../identity/presentation/guards/clinical-privacy.guard';
import { CsrfGuard } from '../../identity/presentation/guards/csrf.guard';
import { RedisRateLimitGuard } from '../../identity/presentation/guards/redis-rate-limit.guard';
import { RolesGuard } from '../../identity/presentation/guards/roles.guard';
import { SessionGuard } from '../../identity/presentation/guards/session.guard';
import { resolveClientIp } from '../../identity/presentation/http-context.helper';
import { ContextPassesService } from '../application/context-passes.service';

const PassIdParamSchema = z.string().uuid('El identificador del pase debe ser un UUID.');

@Controller('api/v1/psychologist/passes')
@ClinicalResource('CONTEXT_PASS')
@UseGuards(SessionGuard, ClinicalPrivacyGuard, RolesGuard, CsrfGuard)
@Roles('PSYCHOLOGIST')
export class PsychologistPassesController {
  constructor(
    @Inject(ContextPassesService) private readonly contextPassesService: ContextPassesService,
  ) {}

  @Post('resolve')
  @UseGuards(RedisRateLimitGuard)
  @RateLimit({ scope: 'psychologist_pass_resolve', limit: 10, windowSeconds: 60 })
  @HttpCode(HttpStatus.OK)
  async resolvePass(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<ResolveContextPassResponse> {
    const dto = ResolveContextPassRequestSchema.parse(body);
    return this.contextPassesService.resolvePassForPsychologist(
      session.userId,
      dto,
      resolveClientIp(req),
    );
  }

  @Post(':id/attend')
  @HttpCode(HttpStatus.OK)
  async attendPass(
    @CurrentSession() session: ActiveSessionRecord,
    @Param('id') rawId: string,
    @Req() req: Request,
  ): Promise<AttendContextPassResponse> {
    const passId = PassIdParamSchema.parse(rawId);
    return this.contextPassesService.markPassAttended(session.userId, passId, resolveClientIp(req));
  }
}
