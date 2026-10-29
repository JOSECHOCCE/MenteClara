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
  gad7EvaluationDtoSchema,
  type GAD7EvaluationDto,
} from "./dto/evaluation.dto.js";

/**
 * Controlador para evaluaciones psicométricas deterministas locales.
 * RF-RULE-01, RF-RULE-02, RNF-REL-01, HU-EVAL-05.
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

  /**
   * Ejecuta la evaluación determinista del GAD-7.
   * POST /evaluations/gad7
   */
  @Post("gad7")
  @UseGuards(CsrfGuard)
  async evaluateGAD7(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(gad7EvaluationDtoSchema))
    body: GAD7EvaluationDto,
    @Headers("x-request-id") requestId?: string,
  ) {
    return this.evaluationService.evaluateGAD7(user.id, body, requestId);
  }
}

