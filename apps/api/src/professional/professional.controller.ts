import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  HttpStatus,
  HttpCode,
  ParseUUIDPipe,
} from "@nestjs/common";
import { Roles, CurrentUser, ZodValidationPipe } from "../common/index.js";
import {
  UserRole,
  type AuthenticatedUser,
  type ProfessionalProfileDto,
  type ProfessionalAccessCheckDto,
  type ProfessionalQrPassConsultResponseDto,
  type MarkPassAttendedResponseDto,
} from "@campusmente/contracts";
import { ProfessionalService } from "./professional.service.js";
import {
  consultQrPassDtoSchema,
  type ConsultQrPassDto,
  markPassAttendedDtoSchema,
  type MarkPassAttendedDto,
} from "./dto/professional.dto.js";

/**
 * Controlador del Panel Profesional y Consulta de Pases QR (CM-PSY-001 / S1)
 * RF-PSY-01, RF-PSY-07, HU-PSY-01.
 * Protegido estrictamente a nivel de controlador para rol PSYCHOLOGIST.
 */
@Controller("professional")
@Roles(UserRole.PSYCHOLOGIST)
export class ProfessionalController {
  constructor(private readonly professionalService: ProfessionalService) {}

  /**
   * Consulta el perfil del profesional autenticado verificando autorización en el servidor.
   * GET /professional/profile
   */
  @Get("profile")
  @HttpCode(HttpStatus.OK)
  async getProfile(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProfessionalProfileDto> {
    return this.professionalService.getProfile(user);
  }

  /**
   * Verifica la validez y estado del acceso profesional del usuario autenticado.
   * GET /professional/status
   */
  @Get("status")
  @HttpCode(HttpStatus.OK)
  async checkAccess(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProfessionalAccessCheckDto> {
    return this.professionalService.checkAccess(user);
  }

  /**
   * Consulta y vincula un pase QR escaneado por el profesional (CM-PSY-003 / S2 / DOC-22 §6, §125).
   * POST /professional/qr-passes/consult
   */
  @Post("qr-passes/consult")
  @HttpCode(HttpStatus.OK)
  async consultQrPass(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(consultQrPassDtoSchema)) body: ConsultQrPassDto,
  ): Promise<ProfessionalQrPassConsultResponseDto> {
    return this.professionalService.consultPass(user.id, body);
  }

  /**
   * Marca la atención operativa del pase QR por el profesional vinculado (CM-PSY-005 / S4 / RF-PSY-06).
   * POST /professional/qr-passes/:id/attend
   * POST /professional/qr-passes/:id/mark-attended
   */
  @Post(["qr-passes/:id/attend", "qr-passes/:id/mark-attended"])
  @HttpCode(HttpStatus.OK)
  async markAttended(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body(new ZodValidationPipe(markPassAttendedDtoSchema))
    body: MarkPassAttendedDto,
  ): Promise<MarkPassAttendedResponseDto> {
    return this.professionalService.markAttended(user.id, id, body);
  }
}

