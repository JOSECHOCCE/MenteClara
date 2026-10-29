import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  HttpStatus,
  HttpCode,
  Res,
  StreamableFile,
} from "@nestjs/common";
import type { Response } from "express";
import { Roles, CurrentUser, ZodValidationPipe } from "../common/index.js";
import {
  UserRole,
  type AuthenticatedUser,
  NO_STORE_CACHE_HEADERS,
} from "@campusmente/contracts";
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
   * Sirve la imagen PNG del pase QR con cabeceras estrictas de no almacenamiento (CM-QRP-009 / S9).
   * GET /qr-passes/:id/image
   * RNF-SEC-07: Cache-Control: no-store, no-cache, must-revalidate, private; Pragma: no-cache; Expires: 0.
   */
  @Get(":id/image")
  async getPassImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const imageBuffer = await this.qrPassService.getPassQrImage(user.id, id);

    res.setHeader("Content-Type", "image/png");
    res.setHeader(
      "Cache-Control",
      NO_STORE_CACHE_HEADERS["Cache-Control"],
    );
    res.setHeader("Pragma", NO_STORE_CACHE_HEADERS["Pragma"]);
    res.setHeader("Expires", NO_STORE_CACHE_HEADERS["Expires"]);
    res.setHeader("Content-Length", imageBuffer.length.toString());

    return new StreamableFile(imageBuffer);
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
