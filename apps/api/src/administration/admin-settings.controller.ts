import {
  Controller,
  Get,
  Put,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
} from "@nestjs/common";
import { RolesGuard, Roles, CurrentUser } from "../common/index.js";
import {
  UserRole,
  type AuthenticatedUser,
  type SystemSettingDto,
} from "@campusmente/contracts";
import { AdminSettingsService } from "./admin-settings.service.js";

/**
 * Controlador de configuraciones del sistema para administración (CM-ADM-008 / S8 / RF-ADMIN-02, RF-ADMIN-06, DEC-P01)
 */
@Controller(["administration/settings", "admin/settings"])
@UseGuards(RolesGuard)
export class AdminSettingsController {
  constructor(private readonly settingsService: AdminSettingsService) {}

  /**
   * Consulta una configuración operativa por clave
   */
  @Get(":key")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async getSetting(@Param("key") key: string): Promise<SystemSettingDto> {
    return this.settingsService.getSetting(key);
  }

  /**
   * Actualiza una configuración operativa con control CAS y auditoría.
   * Regla S8: "PUT sin CSRF falla; no reactivar viejos pases; TTL distinto10080 no aplica sin decisión de alcance explícita".
   * Nota: CsrfGuard global protege automáticamente las mutaciones PUT.
   */
  @Put(":key")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async updateSetting(
    @Param("key") key: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SystemSettingDto> {
    return this.settingsService.updateSetting(key, body, { user });
  }
}
