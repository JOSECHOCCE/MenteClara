import {
  Controller,
  Get,
  Param,
  HttpStatus,
  HttpCode,
} from "@nestjs/common";
import { Public } from "../common/index.js";
import { SimulatorService } from "./simulator.service.js";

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
}
