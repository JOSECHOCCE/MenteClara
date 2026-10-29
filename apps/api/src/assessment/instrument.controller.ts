import {
  Controller,
  Get,
  Param,
  HttpStatus,
  HttpCode,
  Inject,
} from "@nestjs/common";
import { Public } from "../common/index.js";
import { InstrumentService } from "./instrument.service.js";
import { type ActiveInstrumentDTO } from "@campusmente/contracts";

/**
 * Controlador de catálogo de instrumentos clínicos e ítems estandarizados.
 * Endpoints públicos para consulta de instrumentos activos (PHQ-9, GAD-7, Complementarias).
 * RF-EVAL-02, RF-EVAL-03, RF-EVAL-04.
 */
@Controller("instruments")
export class InstrumentController {
  constructor(
    @Inject(InstrumentService)
    private readonly instrumentService: InstrumentService,
  ) {}

  /**
   * Obtiene la lista de instrumentos clínicos activos con sus versiones vigentes e ítems.
   * Contrato /instruments/active (CM-RUL-001).
   */
  @Get("active")
  @HttpCode(HttpStatus.OK)
  @Public()
  async getActiveInstruments(): Promise<ActiveInstrumentDTO[]> {
    return this.instrumentService.getActiveInstruments();
  }

  /**
   * Obtiene la definición activa de un instrumento por su código (PHQ9, GAD7, COMPLEMENTARY).
   */
  @Get(":code")
  @HttpCode(HttpStatus.OK)
  @Public()
  async getInstrumentByCode(
    @Param("code") code: string,
  ): Promise<ActiveInstrumentDTO> {
    return this.instrumentService.getInstrumentByCode(code);
  }
}
