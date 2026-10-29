import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  HttpStatus,
  HttpCode,
  Inject,
} from "@nestjs/common";
import {
  CurrentUser,
  ZodValidationPipe,
} from "../common/index.js";
import { type AuthenticatedUser } from "@campusmente/contracts";
import { AssessmentService } from "./assessment.service.js";
import {
  createAssessmentDraftDtoSchema,
  CreateAssessmentDraftDto,
} from "./dto/assessment.dto.js";

/**
 * Controlador para la gestión de evaluaciones y borradores psicométricos (CM-EVA-001)
 * RF-EVAL-01, RF-EVAL-06, RF-RULE-07, HU-EVAL-01, HU-EVAL-02
 */
@Controller("assessments")
export class AssessmentController {
  constructor(
    @Inject(AssessmentService)
    private readonly assessmentService: AssessmentService,
  ) {}

  /**
   * Inicia un nuevo borrador de evaluación fijando las versiones vigentes de instrumentos y reglas (HU-EVAL-01)
   * Requiere sesión activa de estudiante y consentimiento vigente (422 si falta consentimiento).
   */
  @Post("drafts")
  @HttpCode(HttpStatus.CREATED)
  async createDraft(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createAssessmentDraftDtoSchema))
    dto: CreateAssessmentDraftDto,
  ) {
    return this.assessmentService.createDraft(user.id, dto.instrumentCodes);
  }

  /**
   * Consulta el estado de un borrador de evaluación activo (Anti-IDOR)
   */
  @Get("drafts/:id")
  @HttpCode(HttpStatus.OK)
  async getDraftById(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assessmentService.getDraftById(user.id, id);
  }
}
