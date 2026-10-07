import {
  Controller,
  Get,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  Inject,
} from "@nestjs/common";
import type { Request } from "express";
import {
  CurrentUser,
  ZodValidationPipe,
} from "../common/index.js";
import { ConsentService } from "./consent.service.js";
import {
  acceptConsentSchema,
  type AcceptConsentInput,
  revokeConsentSchema,
  type RevokeConsentInput,
} from "./dto/consent.dto.js";
import {
  type AuthenticatedUser,
  getUserPrimaryRole,
  hashIpAddress,
} from "@campusmente/contracts";

/**
 * Controlador de Consentimiento Informado Versionado (CM-IDN-009 / RF-AUTH-06, RNF-PRI-02, HU-AUTH-04)
 */
@Controller("consents")
export class ConsentController {
  constructor(
    @Inject(ConsentService)
    private readonly consentService: ConsentService,
  ) {}

  /**
   * Obtiene las versiones vigentes de consentimiento con el estado de aceptación del usuario autenticado.
   * GET /consents/current (DOC-10 sección 8.1 / RNF-PRI-02/CA-03)
   */
  @Get("current")
  async getCurrentConsents(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const data = await this.consentService.getActiveConsents(user.id);
    return {
      data,
      meta: {
        requestId: (req as any).requestId || `req_${Date.now()}`,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Alias de conveniencia para consultar consentimientos activos.
   * GET /consents/active
   */
  @Get("active")
  async getActiveConsents(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.getCurrentConsents(user, req);
  }

  /**
   * Retorna el resumen de consentimientos del usuario autenticado.
   * GET /consents/me
   */
  @Get("me")
  async getMyConsents(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const data = await this.consentService.getUserConsentSummary(user.id);
    return {
      data,
      meta: {
        requestId: (req as any).requestId || `req_${Date.now()}`,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Acepta explícitamente una versión específica de consentimiento.
   * POST /consents/accept (DOC-10 sección 8.2 / RF-AUTH-06/CA-02, HU-AUTH-04/CA-02)
   * Aplica idempotencia: duplicados no alteran la fecha histórica original.
   */
  @Post("accept")
  @HttpCode(HttpStatus.CREATED)
  async acceptConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(acceptConsentSchema))
    body: AcceptConsentInput,
    @Req() req: Request,
  ) {
    const clientIp = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const ipHash = hashIpAddress(clientIp);
    const actorRole = getUserPrimaryRole(user);

    const result = await this.consentService.acceptConsent(
      user.id,
      body,
      ipHash,
      actorRole,
    );

    return {
      data: result,
      meta: {
        requestId: (req as any).requestId || `req_${Date.now()}`,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Revoca explícitamente un consentimiento informado y ejecuta cascadas de acceso.
   * POST /consents/revoke (CM-IDN-011 / RF-AUTH-07, HU-AUTH-05, DEC-P03)
   */
  @Post("revoke")
  @HttpCode(HttpStatus.OK)
  async revokeConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(revokeConsentSchema))
    body: RevokeConsentInput,
    @Req() req: Request,
  ) {
    const clientIp = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const ipHash = hashIpAddress(clientIp);
    const actorRole = getUserPrimaryRole(user);

    const result = await this.consentService.revokeConsent(
      user.id,
      body,
      ipHash,
      actorRole,
    );

    return {
      data: result,
      meta: {
        requestId: (req as any).requestId || `req_${Date.now()}`,
        timestamp: new Date().toISOString(),
      },
    };
  }
}

