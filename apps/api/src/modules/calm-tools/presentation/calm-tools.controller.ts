import {
  CalmToolHistoryQuerySchema,
  CognitiveReframerRequestSchema,
  CreateCalmToolSessionRequestSchema,
  type CalmToolHistoryResponse,
  type CognitiveReframerResponse,
  type CreateCalmToolSessionResponse,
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
import { CalmToolsService } from '../application/calm-tools.service';

@Controller('api/v1/calm-tools')
@ClinicalResource('CALM_TOOL_SESSION')
@UseGuards(SessionGuard, ClinicalPrivacyGuard, RolesGuard)
@Roles('STUDENT')
export class CalmToolsController {
  constructor(@Inject(CalmToolsService) private readonly calmToolsService: CalmToolsService) {}

  @Post('sessions')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.CREATED)
  async createSession(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<CreateCalmToolSessionResponse> {
    const dto = CreateCalmToolSessionRequestSchema.parse(body);
    return this.calmToolsService.createSession(session.userId, dto, resolveClientIp(req));
  }

  @Post('cognitive-reframer')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.CREATED)
  async runCognitiveReframer(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<CognitiveReframerResponse> {
    const dto = CognitiveReframerRequestSchema.parse(body);
    return this.calmToolsService.runCognitiveReframer(session.userId, dto, resolveClientIp(req));
  }

  @Get('history')
  async getHistory(
    @CurrentSession() session: ActiveSessionRecord,
    @Query() query: Record<string, unknown>,
  ): Promise<CalmToolHistoryResponse> {
    const { limit } = CalmToolHistoryQuerySchema.parse(query);
    return this.calmToolsService.getHistory(session.userId, limit);
  }
}
