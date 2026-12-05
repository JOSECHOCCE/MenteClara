import {
  IssueContextPassRequestSchema,
  type ActiveContextPassResponse,
  type IssueContextPassResponse,
  type RevokeContextPassResponse,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  Get,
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
  Roles,
} from '../../identity/presentation/auth.decorators';
import { ClinicalPrivacyGuard } from '../../identity/presentation/guards/clinical-privacy.guard';
import { CsrfGuard } from '../../identity/presentation/guards/csrf.guard';
import { RequireActiveConsentGuard } from '../../identity/presentation/guards/require-active-consent.guard';
import { RolesGuard } from '../../identity/presentation/guards/roles.guard';
import { SessionGuard } from '../../identity/presentation/guards/session.guard';
import { resolveClientIp } from '../../identity/presentation/http-context.helper';
import { ContextPassesService } from '../application/context-passes.service';

const PassIdParamSchema = z.string().uuid('El identificador del pase debe ser un UUID.');

@Controller('api/v1/context-passes')
@ClinicalResource('CONTEXT_PASS')
@UseGuards(SessionGuard, ClinicalPrivacyGuard, RolesGuard)
@Roles('STUDENT')
export class ContextPassesController {
  constructor(
    @Inject(ContextPassesService) private readonly contextPassesService: ContextPassesService,
  ) {}

  @Post()
  @UseGuards(CsrfGuard, RequireActiveConsentGuard)
  @HttpCode(HttpStatus.CREATED)
  async issuePass(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<IssueContextPassResponse> {
    const dto = IssueContextPassRequestSchema.parse(body);
    return this.contextPassesService.issuePass(
      session.userId,
      dto.screeningId,
      resolveClientIp(req),
    );
  }

  @Get('active')
  async getActivePass(
    @CurrentSession() session: ActiveSessionRecord,
  ): Promise<ActiveContextPassResponse> {
    return this.contextPassesService.getActivePassMetadata(session.userId);
  }

  @Post(':id/revoke')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  async revokePass(
    @CurrentSession() session: ActiveSessionRecord,
    @Param('id') rawId: string,
    @Req() req: Request,
  ): Promise<RevokeContextPassResponse> {
    const passId = PassIdParamSchema.parse(rawId);
    return this.contextPassesService.revokePass(session.userId, passId, resolveClientIp(req));
  }
}
