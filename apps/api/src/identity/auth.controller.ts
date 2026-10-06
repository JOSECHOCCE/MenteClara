import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  Inject,
} from "@nestjs/common";
import type { Request } from "express";
import { Public, CsrfExempt, ZodValidationPipe } from "../common/index.js";
import { IdentityService } from "./identity.service.js";
import { registerStudentSchema, RegisterStudentInput } from "./dto/register.dto.js";
import { UserProfileDto } from "@campusmente/contracts";

/**
 * Controlador de Autenticación e Identidad Pública (CM-IDN-002 / RF-AUTH-01, RF-AUTH-02)
 */
@Controller("auth")
export class AuthController {
  constructor(
    @Inject(IdentityService)
    private readonly identityService: IdentityService,
  ) {}

  /**
   * Endpoint público de registro de nuevos estudiantes (RF-AUTH-01 / POST /auth/register)
   * Aplica validación estricta Zod, hashing criptográfico de contraseñas y rol inmutable STUDENT.
   */
  @Public()
  @CsrfExempt()
  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(registerStudentSchema, { sanitizeStrings: true }))
    body: RegisterStudentInput,
    @Req() req: Request,
  ): Promise<UserProfileDto> {
    const clientIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "127.0.0.1";
    const requestId = req.headers["x-request-id"] as string | undefined;

    return this.identityService.registerStudent({
      email: body.email,
      password: body.password,
      fullName: body.fullName,
      clientIp,
      requestId,
    });
  }
}
