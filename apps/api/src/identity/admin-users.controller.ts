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
import {
  UserRole,
  type AuthenticatedUser,
  getOperationalQrPolicySummary,
} from "@campusmente/contracts";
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
 * Controlador administrativo de gestión de usuarios, roles y estados (CM-IDN-005, CM-ADM-009 / S9 / RF-ADMIN-01)
 * Protegido estrictamente con RolesGuard restringido a UserRole.ADMIN.
 */
@Controller(["admin/users", "administration/users"])
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminUsersController {
  constructor(
    @Inject(IdentityService)
    private readonly identityService: IdentityService,
  ) {}

  /**
   * Consulta el resumen operativo de la política de QR (Spec S9: "TTL vigente claramente siete días")
   */
  @Get("qr-policy/summary")
  getQrPolicySummary() {
    return {
      success: true,
      policy: getOperationalQrPolicySummary(),
    };
  }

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
   * Consulta detalle de usuario para administración garantizando exclusión de secretos y datos clínicos (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02, S9)
   */
  @Get(":id")
  async getUserById(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
  ) {
    const user = await this.identityService.getUserForAdmin(id);
    return {
      success: true,
      user,
    };
  }

  /**
   * Actualiza el rol institucional de un usuario con trazabilidad append-only y revocación inmediata de sesiones (RF-AUTH-05/CA-02, S9)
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
      clinicalAuthorizationEvidence:
        body.clinicalAuthorizationEvidence || body.licenseNumber,
      licenseNumber: body.licenseNumber,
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
   * Modifica el estado de cuenta y revoca sesiones activas inmediatamente (RF-ADMIN-01/CA-02, RNF-SEC-03, S9)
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

