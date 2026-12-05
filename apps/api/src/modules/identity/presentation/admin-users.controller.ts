import {
  AdminCreateUserRequestSchema,
  AdminUpdateUserStatusRequestSchema,
  type AdminUserItem,
  type AdminUsersListResponse,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import type { ActiveSessionRecord } from '../../../core/ports/session-store.port';
import { AdminUsersService } from '../application/admin-users.service';
import { CurrentSession, Roles } from './auth.decorators';
import { CsrfGuard } from './guards/csrf.guard';
import { RolesGuard } from './guards/roles.guard';
import { SessionGuard } from './guards/session.guard';
import { resolveClientIp } from './http-context.helper';

const UuidParamSchema = z.string().uuid();

@Controller('api/v1/admin/users')
@UseGuards(SessionGuard, CsrfGuard, RolesGuard)
@Roles('ADMIN')
export class AdminUsersController {
  constructor(@Inject(AdminUsersService) private readonly adminUsersService: AdminUsersService) {}

  @Get()
  async listUsers(): Promise<AdminUsersListResponse> {
    return this.adminUsersService.listUsers();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createStaffUser(
    @Body() body: unknown,
    @CurrentSession() actor: ActiveSessionRecord,
    @Req() req: Request,
  ): Promise<AdminUserItem> {
    const dto = AdminCreateUserRequestSchema.parse(body);
    return this.adminUsersService.createStaffUser(dto, actor, resolveClientIp(req));
  }

  @Patch(':id')
  async updateUserStatus(
    @Param('id') rawId: string,
    @Body() body: unknown,
    @CurrentSession() actor: ActiveSessionRecord,
    @Req() req: Request,
  ): Promise<AdminUserItem> {
    const targetId = UuidParamSchema.parse(rawId);
    const dto = AdminUpdateUserStatusRequestSchema.parse(body);
    return this.adminUsersService.updateUserStatus(targetId, dto, actor, resolveClientIp(req));
  }
}
