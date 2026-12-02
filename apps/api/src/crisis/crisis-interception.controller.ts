import {
  Controller,
  Post,
  Body,
  HttpStatus,
  HttpCode,
  Inject,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { CurrentUser, ZodValidationPipe } from "../common/index.js";
import { type AuthenticatedUser } from "@campusmente/contracts";
import { CrisisInterceptionService } from "./crisis-interception.service.js";
import {
  evaluateStructuredAnswersDtoSchema,
  EvaluateStructuredAnswersDto,
  evaluateFreeTextDtoSchema,
  EvaluateFreeTextDto,
} from "./dto/interception.dto.js";

/**
 * Controlador de evaluación e intercepción independiente de señales críticas.
 * DEC-P02, RF-CRISIS-01, RF-CRISIS-02, RF-RULE-04, RNF-REL-02, HU-EVAL-05, HU-CRISIS-01
 */
@Controller("crisis/evaluate")
export class CrisisInterceptionController {
  constructor(
    @Inject(CrisisInterceptionService)
    private readonly interceptionService: CrisisInterceptionService,
  ) {}

  /**
   * Evalúa respuestas psicométricas estructuradas en guardado parcial de borrador o envío.
   */
  @Post("answers")
  @HttpCode(HttpStatus.OK)
  async evaluateAnswers(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(evaluateStructuredAnswersDtoSchema))
    dto: EvaluateStructuredAnswersDto,
    @Req() req: Request,
  ) {
    const requestId =
      (req.headers["x-request-id"] as string) || "eval-answers-req";
    return this.interceptionService.evaluateStructuredAnswers(
      user.id,
      dto,
      requestId,
    );
  }

  /**
   * Evalúa texto libre antes de su envío a Copiloto / Gemini.
   */
  @Post("text")
  @HttpCode(HttpStatus.OK)
  async evaluateText(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(evaluateFreeTextDtoSchema))
    dto: EvaluateFreeTextDto,
    @Req() req: Request,
  ) {
    const requestId =
      (req.headers["x-request-id"] as string) || "eval-text-req";
    return this.interceptionService.evaluateFreeText(user.id, dto, requestId);
  }
}
