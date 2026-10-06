import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Req,
  UseGuards,
  ParseUUIDPipe,
  Inject,
} from "@nestjs/common";
import type { Request } from "express";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import { RolesGuard } from "../common/security/guards/roles.guard.js";
import { Roles } from "../common/security/decorators/roles.decorator.js";
import { CurrentUser } from "../common/security/decorators/current-user.decorator.js";
import { ZodValidationPipe } from "../common/validation/zod-validation.pipe.js";
import { IdentityService } from "./identity.service.js";
import {
  updateUserRoleSchema,
  UpdateUserRoleInput,
  updateUserStatusSchema,
  UpdateUserStatusInput,
} from "./dto/admin-user.dto.js";

/**
 * Controlador administrativo de gestión de usuarios, roles y estados (CM-IDN-005 / RF-AUTH-05 / RF-ADMIN-01)
 * Protegido estrictamente con RolesGuard restringido a UserRole.ADMIN.
 */
@Controller("admin/users")
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminUsersController {
  constructor(
    @Inject(IdentityService)
    private readonly identityService: IdentityService,
  ) {}

  /**
   * Lista usuarios del sistema para administración general (RF-ADMIN-01/CA-01, RNF-SEC-01)
   * Garantiza aislamiento clínico: no expone datos de evaluaciones, notas ni respuestas.
   */
  @Get()
  async listUsers() {
    const users = await this.identityService.listUsersForAdmin();
    return {
      success: true,
      users,
    };
  }

  /**
   * Actualiza el rol institucional de un usuario con trazabilidad append-only (RF-AUTH-05/CA-02, CA-03)
   */
  @Patch(":id/role")
  async updateUserRole(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body(new ZodValidationPipe(updateUserRoleSchema))
    body: UpdateUserRoleInput,
    @CurrentUser() adminUser: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientIp = req.ip || req.socket?.remoteAddress;
    const requestId = (req.headers["x-request-id"] as string) || undefined;

    const user = await this.identityService.updateUserRole({
      adminUser,
      targetUserId: id,
      newRole: body.role,
      clientIp,
      requestId,
    });

    return {
      success: true,
      user,
      message: "Rol institucional actualizado exitosamente.",
    };
  }

  /**
   * Modifica el estado de cuenta y revoca sesiones activas ante suspensión (RF-ADMIN-01/CA-02, RNF-SEC-03, RNF-SEC-05)
   */
  @Patch(":id/status")
  async updateUserStatus(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body(new ZodValidationPipe(updateUserStatusSchema))
    body: UpdateUserStatusInput,
    @CurrentUser() adminUser: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const clientIp = req.ip || req.socket?.remoteAddress;
    const requestId = (req.headers["x-request-id"] as string) || undefined;

    const user = await this.identityService.updateUserStatus({
      adminUser,
      targetUserId: id,
      newStatus: body.status,
      reason: body.reason,
      clientIp,
      requestId,
    });

    return {
      success: true,
      user,
      message: "Estado de cuenta actualizado exitosamente.",
    };
  }
}
