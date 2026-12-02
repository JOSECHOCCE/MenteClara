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
import { CurrentUser, ZodValidationPipe } from "../common/index.js";
import { type AuthenticatedUser } from "@campusmente/contracts";
import { CrisisEventService } from "./crisis-event.service.js";
import {
  createCrisisEventDtoSchema,
  CreateCrisisEventDto,
  acknowledgeCrisisEventDtoSchema,
  AcknowledgeCrisisEventDto,
} from "./dto/crisis-event.dto.js";

/**
 * Controlador de eventos técnicos de crisis y confirmación de visualización (CM-CRI-004)
 * RF-CRISIS-06, HU-CRISIS-04, RNF-AUD-03, RNF-PRI-04
 */
@Controller("crisis/events")
export class CrisisEventController {
  constructor(
    @Inject(CrisisEventService)
    private readonly crisisEventService: CrisisEventService,
  ) {}

  /**
   * Registra un evento técnico de activación de crisis (mínimo, sin narrativa).
   * Requiere sesión activa de estudiante.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createCrisisEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createCrisisEventDtoSchema))
    dto: CreateCrisisEventDto,
  ) {
    return this.crisisEventService.createCrisisEvent(user.id, dto);
  }

  /**
   * Registra el acknowledgement técnico del estudiante de haber visto la pantalla de auxilio.
   * Valida propiedad Anti-IDOR y no marca resolución clínica (DEC-P02).
   */
  @Post(":id/acknowledge")
  @HttpCode(HttpStatus.OK)
  async acknowledgeCrisisEvent(
    @Param("id") eventId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(acknowledgeCrisisEventDtoSchema))
    dto: AcknowledgeCrisisEventDto,
  ) {
    return this.crisisEventService.acknowledgeCrisisEvent(
      user.id,
      eventId,
      dto,
    );
  }

  /**
   * Consulta los eventos de crisis recientes del estudiante autenticado.
   */
  @Get("my-recent")
  @HttpCode(HttpStatus.OK)
  async getMyRecentEvents(@CurrentUser() user: AuthenticatedUser) {
    return this.crisisEventService.getMyRecentEvents(user.id);
  }
}
