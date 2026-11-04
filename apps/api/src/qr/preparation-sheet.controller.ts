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
import { PreparationSheetService } from "./preparation-sheet.service.js";
import {
  createPreparationSheetDtoSchema,
  CreatePreparationSheetDto,
  updatePreparationSheetDtoSchema,
  UpdatePreparationSheetDto,
  importPreparationDraftDtoSchema,
  ImportPreparationDraftDto,
} from "./dto/preparation-sheet.dto.js";

/**
 * Controlador de fichas privadas de preparación presencial (CM-FIC-001)
 * RF-QR-01, HU-QR-01, HU-QR-02, RNF-SEC-04.
 */
@Controller("preparation-sheets")
@Roles(UserRole.STUDENT)
export class PreparationSheetController {
  constructor(
    private readonly preparationSheetService: PreparationSheetService,
  ) {}

  /**
   * Crea una nueva ficha privada de preparación presencial.
   * Privada por defecto para el estudiante autenticado.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPreparationSheetDtoSchema))
    body: CreatePreparationSheetDto,
  ) {
    return this.preparationSheetService.create(user.id, body);
  }

  /**
   * Lista todas las fichas de preparación pertenecientes al estudiante autenticado.
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async listMySheets(@CurrentUser() user: AuthenticatedUser) {
    return this.preparationSheetService.listMySheets(user.id);
  }

  /**
   * Genera una plantilla de previsualización local editable de borrador (no persistido).
   * RF-LLM-05/CA-01, Spec S13.
   */
  @Get("draft/preview")
  @HttpCode(HttpStatus.OK)
  async getDraftPreview() {
    return this.preparationSheetService.getDraftPreview();
  }

  /**
   * Aplica o descarta un borrador de preparación con aislamiento estricto.
   * Spec S13: "Cancelar no escribe; editar conserva source correcto; proveedor no ve ficha completada (CM-LLM-009)."
   * HU-QR-02/CA-01, CA-02.
   */
  @Post("draft/action")
  @HttpCode(HttpStatus.OK)
  async handleDraftAction(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(importPreparationDraftDtoSchema))
    body: ImportPreparationDraftDto,
  ) {
    return this.preparationSheetService.importDraft(user.id, body);
  }

  /**
   * Consulta una ficha de preparación específica por identificador.
   * Anti-IDOR: Si no pertenece al estudiante autenticado, arroja 403 Forbidden.
   */
  @Get(":id")
  @HttpCode(HttpStatus.OK)
  async getById(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.preparationSheetService.getById(user.id, id);
  }

  /**
   * Actualiza el contenido de la ficha de preparación con control de concurrencia optimista.
   */
  @Patch(":id")
  @HttpCode(HttpStatus.OK)
  async update(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updatePreparationSheetDtoSchema))
    body: UpdatePreparationSheetDto,
  ) {
    return this.preparationSheetService.update(user.id, id, body);
  }

  /**
   * Elimina una ficha de preparación privada.
   */
  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  async delete(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.preparationSheetService.delete(user.id, id);
  }
}
