import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  HttpStatus,
  HttpCode,
} from "@nestjs/common";
import { Public } from "../common/index.js";
import { OrientationService } from "./orientation.service.js";
import type {
  CopilotTaskClientSummary,
  SafeOrientationResponse,
  CopilotAggregatedMetricsDto,
  CopilotAiNoticeDto,
} from "@campusmente/contracts";

@Controller("orientation")
export class OrientationController {
  constructor(private readonly orientationService: OrientationService) {}

  /**
   * Retorna el menú de las 6 tareas autorizadas del copiloto con límites de alcance.
   * RF-LLM-02/CA-01, HU-LLM-02/CA-01.
   */
  @Get("tasks")
  @Public()
  @HttpCode(HttpStatus.OK)
  async getTasks(): Promise<CopilotTaskClientSummary[]> {
    return this.orientationService.getTasksMenu();
  }

  /**
   * Retorna el aviso ético y legal versionado vigente de uso del copiloto IA con rutas de emergencia.
   * RF-LLM-01/CA-01, CA-02, CA-03, HU-LLM-01/CA-01.
   */
  @Get("notice")
  @Public()
  @HttpCode(HttpStatus.OK)
  async getNotice(): Promise<CopilotAiNoticeDto> {
    return this.orientationService.getAiNotice();
  }

  /**
   * Retorna métricas técnicas consolidadas de uso del copiloto para administradores (RF-LLM-09/CA-02, RNF-LLM-10).
   * Solo entrega totales, tasas de fallos/bloqueos y latencia promedio; jamás conversaciones privadas ni PII.
   */
  @Get("metrics")
  @HttpCode(HttpStatus.OK)
  async getMetrics(): Promise<CopilotAggregatedMetricsDto> {
    return this.orientationService.getAggregatedMetrics();
  }

  /**
   * Recibe una solicitud de orientación para una tarea autorizada y valida los DTOs.
   * RF-LLM-02/CA-02, RF-LLM-04, HU-LLM-02/CA-02, DEC-P04.
   */
  @Post("tasks/:taskCode")
  @Public()
  @HttpCode(HttpStatus.OK)
  async handleTask(
    @Param("taskCode") taskCode: string,
    @Body() body: Record<string, unknown>
  ): Promise<SafeOrientationResponse> {
    return this.orientationService.handleTaskRequest(taskCode, body ?? {});
  }
}

