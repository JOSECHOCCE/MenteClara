import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  HttpStatus,
  HttpCode,
  Inject,
} from "@nestjs/common";
import {
  Roles,
  Public,
  CurrentUser,
  ZodValidationPipe,
} from "../common/index.js";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import { RuleConfigurationService } from "./rule-configuration.service.js";
import {
  createRuleConfigurationDtoSchema,
  CreateRuleConfigurationDto,
  updateRuleConfigurationDtoSchema,
  UpdateRuleConfigurationDto,
  approveRuleConfigurationDtoSchema,
  ApproveRuleConfigurationDto,
} from "./dto/rule-configuration.dto.js";

/**
 * Controlador para la gestión y flujo editorial de configuraciones de reglas clínicas.
 * RF-RULE-06 / RNF-MOD-03.
 */
@Controller("rule-configurations")
export class RuleConfigurationController {
  constructor(
    @Inject(RuleConfigurationService)
    private readonly ruleService: RuleConfigurationService,
  ) {}

  /**
   * Obtiene la configuración de reglas activa para un instrumento clínico.
   */
  @Get("active/:instrumentCode")
  @HttpCode(HttpStatus.OK)
  @Public()
  async getActiveByInstrument(
    @Param("instrumentCode") instrumentCode: string,
  ) {
    return this.ruleService.getActiveByInstrument(instrumentCode);
  }

  /**
   * Lista configuraciones de reglas (filtrable por instrumentCode).
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async getConfigurations(@Query("instrumentCode") instrumentCode?: string) {
    return this.ruleService.getConfigurations(instrumentCode);
  }

  /**
   * Obtiene una configuración por su identificador UUID.
   */
  @Get(":id")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async getConfigurationById(@Param("id") id: string) {
    return this.ruleService.getConfigurationById(id);
  }

  /**
   * Crea un nuevo borrador de configuración de reglas.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async createDraft(
    @Body(new ZodValidationPipe(createRuleConfigurationDtoSchema))
    body: CreateRuleConfigurationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ruleService.createDraft(body, user.id);
  }

  /**
   * Edita un borrador existente de configuración de reglas (DRAFT).
   */
  @Patch(":id")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async updateDraft(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateRuleConfigurationDtoSchema))
    body: UpdateRuleConfigurationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ruleService.updateDraft(id, body, user.id);
  }

  /**
   * Envía un borrador a revisión clínica (DRAFT -> IN_REVIEW).
   */
  @Post(":id/submit-review")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async submitReview(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ruleService.submitReview(id, user.id);
  }

  /**
   * Aprueba una configuración de reglas en revisión (IN_REVIEW -> APPROVED).
   * RF-RULE-06/CA-03: Solo CLINICAL_REVIEWER o ADMIN pueden aprobar.
   */
  @Post(":id/approve")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async approve(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(approveRuleConfigurationDtoSchema))
    body: ApproveRuleConfigurationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ruleService.approve(id, user.id, body.reviewReference);
  }

  /**
   * Publica una configuración aprobada (APPROVED -> PUBLISHED).
   * RNF-MOD-03: Archiva atómicamente la versión vigente previa.
   */
  @Post(":id/publish")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async publish(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ruleService.publish(id, user.id);
  }

  /**
   * Archiva una configuración de reglas (PUBLISHED -> ARCHIVED).
   */
  @Post(":id/archive")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async archive(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ruleService.archive(id, user.id);
  }
}
