import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  HttpStatus,
  HttpCode,
} from "@nestjs/common";
import { Roles, CurrentUser, ZodValidationPipe } from "../common/index.js";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import { QrPassService } from "./qr-pass.service.js";
import {
  createQrPassPreviewDtoSchema,
  CreateQrPassPreviewDto,
  confirmQrPassDtoSchema,
  ConfirmQrPassDto,
  revokeQrPassDtoSchema,
  RevokeQrPassDto,
  listQrPassesQuerySchema,
  ListQrPassesQueryDto,
} from "./dto/qr-pass.dto.js";

/**
 * Controlador de Pases QR y Previsualizaciones Voluntarias (CM-QRP-001, CM-QRP-002)
 * RF-QR-02, RF-QR-03, HU-QR-03, DOC-22 §110-125.
 */
@Controller("qr-passes")
@Roles(UserRole.STUDENT)
export class QrPassController {
  constructor(private readonly qrPassService: QrPassService) {}

  /**
   * Genera una previsualización voluntaria con proyección congelada inmutable (CM-QRP-002 / S3).
   * La selección granular resuelve exactamente los campos permitidos y niega campos ajenos.
   */
  @Post("previews")
  @HttpCode(HttpStatus.CREATED)
  async createPreview(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createQrPassPreviewDtoSchema))
    body: CreateQrPassPreviewDto,
  ) {
    return this.qrPassService.generatePreviewFromSources(user.id, body);
  }

  /**
   * Consulta el detalle de una previsualización propia con verificación de integridad y Anti-IDOR.
   */
  @Get("previews/:id")
  async getPreview(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.qrPassService.getPreview(user.id, id);
  }

  /**
   * Confirma la previsualización y emite el pase QR transaccional con expiración y hash (CM-QRP-004 / S5).
   * POST /qr-passes { previewId, confirmed: true }
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async confirmPass(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(confirmQrPassDtoSchema))
    body: ConfirmQrPassDto,
  ) {
    return this.qrPassService.confirmPass(user.id, body);
  }

  /**
   * Lista los pases QR propios del estudiante sin exponer material secreto (CM-QRP-008 / S8).
   * GET /qr-passes/mine
   */
  @Get("mine")
  async listPasses(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listQrPassesQuerySchema))
    query: ListQrPassesQueryDto,
  ) {
    return this.qrPassService.listPasses(user.id, query);
  }

  /**
   * Consulta el detalle de un pase QR propio sin exponer material criptográfico secreto (S8).
   */
  @Get(":id")
  async getPass(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.qrPassService.getPass(user.id, id);
  }

  /**
   * Revoca un pase QR propio en estado ACTIVE o CONSULTED para impedir accesos futuros (CM-QRP-007 / S7).
   * POST /qr-passes/:id/revoke
   */
  @Post(":id/revoke")
  @HttpCode(HttpStatus.OK)
  async revokePass(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(revokeQrPassDtoSchema))
    body?: RevokeQrPassDto,
  ) {
    return this.qrPassService.revokePass(user.id, id, body);
  }
}
