import type { AdminOpsOverviewResponse, TriggerBackupResponse } from '@campusmente/contracts';
import {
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
import { CurrentSession, Roles } from '../../identity/presentation/auth.decorators';
import { CsrfGuard } from '../../identity/presentation/guards/csrf.guard';
import { RolesGuard } from '../../identity/presentation/guards/roles.guard';
import { SessionGuard } from '../../identity/presentation/guards/session.guard';
import { resolveClientIp } from '../../identity/presentation/http-context.helper';
import { AdminOpsService } from '../application/admin-ops.service';

@Controller('api/v1/admin/ops')
@UseGuards(SessionGuard, RolesGuard)
@Roles('ADMIN')
export class AdminOpsController {
  constructor(@Inject(AdminOpsService) private readonly adminOpsService: AdminOpsService) {}

  @Get('overview')
  async getOverview(): Promise<AdminOpsOverviewResponse> {
    return this.adminOpsService.getOpsOverview();
  }

  @Post('backups/trigger')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  async triggerBackup(
    @CurrentSession() session: ActiveSessionRecord,
    @Req() req: Request,
  ): Promise<TriggerBackupResponse> {
    return this.adminOpsService.triggerManualBackup(session.userId, resolveClientIp(req));
  }
}
