import {
  Controller,
  Get,
  HttpStatus,
  HttpCode,
  UseGuards,
  Query,
} from "@nestjs/common";
import { RolesGuard, Roles, CurrentUser } from "../common/index.js";
import {
  UserRole,
  type AuthenticatedUser,
  type MinimizedQrPassAuditDto,
} from "@campusmente/contracts";
import { ProfessionalService } from "./professional.service.js";

/**
 * Controlador administrativo de auditoría de pases QR (CM-PSY-004 / S3 / RF-PSY-05/CA-02, RNF-AUD-03).
 * Protegido estrictamente con RolesGuard para rol ADMIN.
 */
@Controller("admin/audit/qr-passes")
@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN)
export class ProfessionalAuditController {
  constructor(private readonly professionalService: ProfessionalService) {}

  /**
   * Obtiene la lista de registros de auditoría minimizados de consultas de pases QR.
   * GET /admin/audit/qr-passes
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async getQrPassAuditLogs(
    @CurrentUser() user: AuthenticatedUser,
    @Query("limit") limit?: string,
  ): Promise<MinimizedQrPassAuditDto[]> {
    const parsedLimit = limit ? parseInt(limit, 10) : undefined;
    return this.professionalService.getQrPassAuditLogs(user, {
      limit: parsedLimit,
    });
  }
}
