import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
} from "@nestjs/common";
import { RolesGuard, Roles, CurrentUser } from "../common/index.js";
import {
  UserRole,
  type AuthenticatedUser,
  type IncidentDto,
  type IncidentFilterQuery,
} from "@campusmente/contracts";
import { AdminIncidentsService } from "./admin-incidents.service.js";

/**
 * Controlador de incidentes técnicos y observabilidad para administración (CM-ADM-010 / S10 / RF-ADMIN-07, RNF-OBS-03, HU-ADMIN-05)
 */
@Controller(["administration/incidents", "admin/incidents"])
@UseGuards(RolesGuard)
export class AdminIncidentsController {
  constructor(private readonly incidentsService: AdminIncidentsService) {}

  /**
   * Lista incidentes técnicos con filtros opcionales de estado, categoría y severidad (GET /admin/incidents)
   */
  @Get()
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async listIncidents(
    @Query() query: IncidentFilterQuery,
  ): Promise<IncidentDto[]> {
    return this.incidentsService.listIncidents(query);
  }

  /**
   * Consulta detalle de un incidente técnico por su ID (GET /admin/incidents/:id)
   */
  @Get(":id")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async getIncidentById(@Param("id") id: string): Promise<IncidentDto> {
    return this.incidentsService.getIncidentById(id);
  }

  /**
   * Crea un nuevo incidente técnico o deduplica alerta operativa (POST /admin/incidents)
   */
  @Post()
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  async createIncident(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<IncidentDto> {
    return this.incidentsService.createIncident(body, { user });
  }

  /**
   * Actualiza el estado, responsable o resolución técnica de un incidente (PATCH /admin/incidents/:id)
   */
  @Patch(":id")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async updateIncident(
    @Param("id") id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<IncidentDto> {
    return this.incidentsService.updateIncident(id, body, { user });
  }
}
