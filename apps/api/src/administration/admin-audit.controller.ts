import {
  Controller,
  Get,
  Put,
  Patch,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  MethodNotAllowedException,
  UseGuards,
} from "@nestjs/common";
import { RolesGuard, Roles, CurrentUser } from "../common/index.js";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import {
  AdminAuditService,
  type PaginatedAdminAuditResult,
} from "./admin-audit.service.js";

/**
 * Controlador de auditoría administrativa con minimización de datos y salida sin secretos (CM-ADM-007 / S7 / RF-ADMIN-04, HU-ADMIN-04)
 */
@Controller([
  "administration/audit-events",
  "admin/audit-events",
  "admin/audit",
])
@UseGuards(RolesGuard)
export class AdminAuditController {
  constructor(private readonly adminAuditService: AdminAuditService) {}

  /**
   * Consulta paginada y filtrada de eventos de auditoría administrativa.
   * Regla S7: "Admin no ve cuerpo de ficha; query ajena no filtra identidad excesiva; salida sin secretos".
   */
  @Get()
  @Roles(UserRole.ADMIN, UserRole.PSYCHOLOGIST)
  @HttpCode(HttpStatus.OK)
  async getAuditEvents(
    @Query() query: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PaginatedAdminAuditResult> {
    return this.adminAuditService.getAuditEvents(query, { user });
  }

  /**
   * Bloqueo estricto de mutación sobre registros de auditoría (HU-ADMIN-04/CA-02, RNF-AUD-02)
   */
  @Put(":id")
  @Roles(UserRole.ADMIN)
  updateAudit(): never {
    throw new MethodNotAllowedException(
      "Los registros de auditoría son inmutables (append-only) y no pueden modificarse (HU-ADMIN-04/CA-02).",
    );
  }

  @Patch(":id")
  @Roles(UserRole.ADMIN)
  patchAudit(): never {
    throw new MethodNotAllowedException(
      "Los registros de auditoría son inmutables (append-only) y no pueden modificarse (HU-ADMIN-04/CA-02).",
    );
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN)
  deleteAudit(): never {
    throw new MethodNotAllowedException(
      "Los registros de auditoría son inmutables (append-only) y no pueden eliminarse (HU-ADMIN-04/CA-02).",
    );
  }
}
