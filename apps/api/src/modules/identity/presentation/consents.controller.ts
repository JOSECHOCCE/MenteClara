import {
  AcceptConsentRequestSchema,
  type CurrentConsentResponse,
  type RevokeConsentResponse,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { ActiveSessionRecord } from '../../../core/ports/session-store.port';
import { ConsentsService } from '../application/consents.service';
import { CurrentSession, Roles } from './auth.decorators';
import { CsrfGuard } from './guards/csrf.guard';
import { RolesGuard } from './guards/roles.guard';
import { SessionGuard } from './guards/session.guard';
import { resolveClientIp } from './http-context.helper';

@Controller('api/v1/consents')
@UseGuards(SessionGuard, CsrfGuard, RolesGuard)
@Roles('STUDENT')
export class ConsentsController {
  constructor(@Inject(ConsentsService) private readonly consentsService: ConsentsService) {}

  @Get('current')
  async getCurrentConsent(
    @CurrentSession() session: ActiveSessionRecord,
  ): Promise<CurrentConsentResponse> {
    return this.consentsService.getCurrentConsent(session.userId);
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  async acceptConsent(
    @CurrentSession() session: ActiveSessionRecord,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<CurrentConsentResponse> {
    const dto = AcceptConsentRequestSchema.parse(body);
    return this.consentsService.acceptConsent(session.userId, dto, resolveClientIp(req));
  }

  @Post('revoke')
  @HttpCode(HttpStatus.OK)
  async revokeConsent(
    @CurrentSession() session: ActiveSessionRecord,
    @Req() req: Request,
  ): Promise<RevokeConsentResponse> {
    return this.consentsService.revokeConsent(session.userId, resolveClientIp(req));
  }
}
