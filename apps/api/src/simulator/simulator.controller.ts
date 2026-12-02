import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  HttpStatus,
  HttpCode,
} from "@nestjs/common";
import {
  Public,
  Roles,
  CurrentUser,
  ZodValidationPipe,
} from "../common/index.js";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import { SimulatorService } from "./simulator.service.js";
import {
  recordSimulatorEventDtoSchema,
  RecordSimulatorEventDto,
} from "./dto/simulator-event.dto.js";

@Controller("simulator")
export class SimulatorController {
  constructor(private readonly simulatorService: SimulatorService) {}

  /**
   * Retorna el recorrido completo del simulador de primera visita.
   * Endpoint público: el simulador es una herramienta psicoeducativa sin autenticación requerida.
   * RF-SIM-01..05, HU-SIM-02/CA-01.
   */
  @Get("stages")
  @Public()
  @HttpCode(HttpStatus.OK)
  async getStages() {
    return this.simulatorService.getStages();
  }

  /**
   * Retorna una etapa específica del simulador por su código.
   * Navegación libre e independiente por cualquier etapa publicada (RF-SIM-03/CA-03, HU-SIM-05/CA-01).
   */
  @Get("stages/:code")
  @Public()
  @HttpCode(HttpStatus.OK)
  async getStageByCode(@Param("code") code: string) {
    return this.simulatorService.getStageByCode(code);
  }

  /**
   * Registra un evento de avance o interacción en el simulador con minimización e idempotencia.
   * CM-SIM-004 / S3 / RF-SIM-07 / RNF-SEC-04.
   * Admite llamadas anónimas o con sesión de estudiante; no guarda texto libre ni datos de salud.
   */
  @Post("events")
  @Public()
  @HttpCode(HttpStatus.CREATED)
  async recordEvent(
    @Body(new ZodValidationPipe(recordSimulatorEventDtoSchema))
    body: RecordSimulatorEventDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.simulatorService.recordEvent(body, user?.id);
  }

  /**
   * Consulta métricas agregadas del simulador para roles administrativos y clínicos autorizados.
   * RF-SIM-07/CA-01: No expone identidades individuales ni datos personales.
   */
  @Get("metrics/aggregate")
  @Roles(UserRole.ADMIN, UserRole.CLINICAL_REVIEWER, UserRole.PSYCHOLOGIST)
  @HttpCode(HttpStatus.OK)
  async getAggregatedMetrics() {
    return this.simulatorService.getAggregatedMetrics();
  }
}
