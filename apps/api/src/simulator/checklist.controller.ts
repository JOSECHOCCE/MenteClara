import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  HttpStatus,
  HttpCode,
} from "@nestjs/common";
import { Roles, CurrentUser, ZodValidationPipe } from "../common/index.js";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import { ChecklistService } from "./checklist.service.js";
import {
  createSimulatorChecklistDtoSchema,
  CreateSimulatorChecklistDto,
  updateSimulatorChecklistDtoSchema,
  UpdateSimulatorChecklistDto,
} from "./dto/checklist.dto.js";

/**
 * Controlador de checklists personales y privadas de primera visita (CM-CHK-001)
 * RF-SIM-06, HU-SIM-04, RNF-SEC-04.
 */
@Controller("simulator/checklists")
@Roles(UserRole.STUDENT)
export class ChecklistController {
  constructor(private readonly checklistService: ChecklistService) {}

  /**
   * Crea una nueva checklist personal de preparación presencial.
   * Privada por defecto; no requiere LLM.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createChecklist(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createSimulatorChecklistDtoSchema))
    body: CreateSimulatorChecklistDto,
  ) {
    return this.checklistService.createChecklist(user.id, body);
  }

  /**
   * Lista todas las checklists creadas por el estudiante autenticado.
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async listMyChecklists(@CurrentUser() user: AuthenticatedUser) {
    return this.checklistService.listMyChecklists(user.id);
  }

  /**
   * Consulta el detalle de una checklist por identificador.
   * Anti-IDOR: Si no pertenece al estudiante, arroja 403 Forbidden.
   */
  @Get(":id")
  @HttpCode(HttpStatus.OK)
  async getChecklistById(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.checklistService.getChecklistById(user.id, id);
  }

  /**
   * Actualiza el contenido e ítems de la checklist con control de concurrencia optimista.
   */
  @Patch(":id")
  @HttpCode(HttpStatus.OK)
  async updateChecklist(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateSimulatorChecklistDtoSchema))
    body: UpdateSimulatorChecklistDto,
  ) {
    return this.checklistService.updateChecklist(user.id, id, body);
  }

  /**
   * Elimina una checklist privada.
   */
  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  async deleteChecklist(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.checklistService.deleteChecklist(user.id, id);
  }
}
