import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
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
  saveAssessmentDraftDtoSchema,
  SaveAssessmentDraftDto,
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

  /**
   * Guarda o actualiza respuestas progresivamente en un borrador con concurrencia optimista (CM-EVA-002)
   * PATCH /assessments/drafts/:id (RF-EVAL-05, HU-EVAL-03, S2)
   */
  @Patch("drafts/:id")
  @HttpCode(HttpStatus.OK)
  async saveDraft(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(saveAssessmentDraftDtoSchema))
    dto: SaveAssessmentDraftDto,
  ) {
    return this.assessmentService.saveDraft(user.id, id, dto);
  }

  /**
   * Descarta un borrador de evaluación en progreso (CM-EVA-003)
   * DELETE /assessments/drafts/:id (RF-EVAL-08, HU-EVAL-04, S3)
   */
  @Delete("drafts/:id")
  @HttpCode(HttpStatus.OK)
  async discardDraft(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assessmentService.discardDraft(user.id, id);
  }

  /**
   * Consulta la validación de integridad y completitud de un borrador (CM-EVA-005)
   * GET /assessments/drafts/:id/validation (RF-EVAL-06, HU-EVAL-02, S4)
   */
  @Get("drafts/:id/validation")
  @HttpCode(HttpStatus.OK)
  async validateDraftIntegrity(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assessmentService.validateDraftIntegrity(user.id, id);
  }

  /**
   * Procesa el envío completo de una evaluación con prioridad de crisis (CM-EVA-006)
   * POST /assessments/drafts/:id/submit (RF-EVAL-07, RF-RULE-04, RF-CRISIS-05, HU-EVAL-05, S5)
   */
  @Post("drafts/:id/submit")
  @HttpCode(HttpStatus.CREATED)
  async submitDraft(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assessmentService.submitDraft(user.id, id);
  }

  /**
   * Consulta el historial de evaluaciones del estudiante autenticado (CM-EVA-008)
   * GET /assessments/my-history (RF-EVAL-09, HU-EVAL-06, S6)
   */
  @Get("my-history")
  @HttpCode(HttpStatus.OK)
  async getMyHistory(@CurrentUser() user: AuthenticatedUser) {
    return this.assessmentService.getMyHistory(user.id);
  }

  /**
   * Consulta el detalle auditado de resultados de una evaluación (CM-EVA-008)
   * GET /assessments/:id/results (RF-EVAL-09, RNF-SEC-03, RNF-SEC-04, HU-EVAL-06, S6)
   */
  @Get(":id/results")
  @HttpCode(HttpStatus.OK)
  async getAssessmentResults(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assessmentService.getAssessmentResults(user, id);
  }
}
