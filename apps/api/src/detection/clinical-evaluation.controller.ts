import {
  Controller,
  Post,
  Body,
  UseGuards,
  Inject,
  Headers,
} from "@nestjs/common";
import {
  CurrentUser,
  CsrfGuard,
  ZodValidationPipe,
} from "../common/index.js";
import { type AuthenticatedUser } from "@campusmente/contracts";
import { ClinicalEvaluationService } from "./clinical-evaluation.service.js";
import {
  phq9EvaluationDtoSchema,
  type PHQ9EvaluationDto,
} from "./dto/evaluation.dto.js";

/**
 * Controlador para evaluaciones psicométricas deterministas locales.
 * RF-RULE-01, RNF-REL-01, HU-EVAL-05.
 */
@Controller("evaluations")
export class ClinicalEvaluationController {
  constructor(
    @Inject(ClinicalEvaluationService)
    private readonly evaluationService: ClinicalEvaluationService,
  ) {}

  /**
   * Ejecuta la evaluación determinista del PHQ-9.
   * POST /evaluations/phq9
   */
  @Post("phq9")
  @UseGuards(CsrfGuard)
  async evaluatePHQ9(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(phq9EvaluationDtoSchema))
    body: PHQ9EvaluationDto,
    @Headers("x-request-id") requestId?: string,
  ) {
    return this.evaluationService.evaluatePHQ9(user.id, body, requestId);
  }
}
