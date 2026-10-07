import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  Res,
  Inject,
} from "@nestjs/common";
import type { Request, Response } from "express";
import {
  Public,
  CsrfExempt,
  RateLimit,
  ZodValidationPipe,
  CurrentUser,
  setSessionCookie,
  clearSessionCookie,
} from "../common/index.js";
import { IdentityService } from "./identity.service.js";
import { registerStudentSchema, RegisterStudentInput } from "./dto/register.dto.js";
import { loginSchema, LoginInput } from "./dto/login.dto.js";
import {
  forgotPasswordSchema,
  ForgotPasswordInput,
  resetPasswordSchema,
  ResetPasswordInput,
} from "./dto/password-reset.dto.js";
import {
  deactivateAccountSchema,
  type DeactivateAccountInput,
  deletionRequestSchema,
  type DeletionRequestInput,
} from "./dto/account-lifecycle.dto.js";
import {
  UserProfileDto,
  COOKIE_NAMES,
  RateLimitBucket,
  type PasswordResetResponseDto,
  type AuthenticatedUser,
  type DeactivateAccountResponseDto,
  type DeletionRequestResponseDto,
} from "@campusmente/contracts";

/**
 * Controlador de Autenticación, Sesiones e Identidad (CM-IDN-002, CM-IDN-003 / RF-AUTH-01, RF-AUTH-03)
 */
@Controller("auth")
export class AuthController {
  private readonly isProduction = process.env.NODE_ENV === "production";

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

  /**
   * Inicio de sesión con emisión de cookie HttpOnly segura (RF-AUTH-03 / POST /auth/login)
   * Devuelve error genérico 401 si las credenciales fallan, previniendo enumeración de cuentas.
   */
  @Public()
  @CsrfExempt()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema, { sanitizeStrings: true }))
    body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: UserProfileDto }> {
    const clientIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "127.0.0.1";
    const userAgent = req.headers["user-agent"] as string | undefined;
    const requestId = req.headers["x-request-id"] as string | undefined;

    const { sessionToken, user } = await this.identityService.login({
      email: body.email,
      password: body.password,
      clientIp,
      userAgent,
      requestId,
    });

    // Emisión de cookie institucional HttpOnly, SameSite=Strict (RNF-SEC-05/CA-03)
    setSessionCookie(res, sessionToken, this.isProduction);

    return { user };
  }

  /**
   * Cierre de sesión e invalidación determinista en base de datos (RNF-SEC-05/CA-01 / POST /auth/logout)
   */
  @Public()
  @CsrfExempt()
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean; message: string }> {
    const sessionToken = req.cookies?.[COOKIE_NAMES.SESSION] as string | undefined;
    const clientIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "127.0.0.1";
    const requestId = req.headers["x-request-id"] as string | undefined;
    const currentUserId = (req as any).user?.id as string | undefined;

    await this.identityService.logout({
      sessionToken,
      userId: currentUserId,
      clientIp,
      requestId,
    });

    // Limpieza de cookie de sesión institucional
    clearSessionCookie(res, this.isProduction);

    return {
      success: true,
      message: "Sesión cerrada correctamente",
    };
  }

  /**
   * Perfil del usuario actualmente autenticado (Ruta protegida por sesión y RolesGuard)
   */
  @Get("me")
  @HttpCode(HttpStatus.OK)
  getMe(@CurrentUser() user: AuthenticatedUser): { user: AuthenticatedUser } {
    return { user };
  }

  /**
   * Solicitud de desactivación voluntaria de cuenta (RF-AUTH-08, HU-AUTH-05 / CM-IDN-012)
   * Requiere confirmación explícita, invalida sesiones activas y limpia cookie.
   */
  @Post("me/deactivation")
  @HttpCode(HttpStatus.OK)
  async deactivateAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(deactivateAccountSchema, { sanitizeStrings: true }))
    body: DeactivateAccountInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DeactivateAccountResponseDto> {
    const clientIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "127.0.0.1";
    const requestId = req.headers["x-request-id"] as string | undefined;

    const result = await this.identityService.deactivateOwnAccount(user.id, body, {
      clientIp,
      requestId,
    });

    clearSessionCookie(res, this.isProduction);

    return result;
  }

  /**
   * Registro de solicitud de eliminación / purga demo (RF-AUTH-08, RNF-PRI-05 / CM-IDN-012)
   */
  @Post("me/deletion-requests")
  @HttpCode(HttpStatus.ACCEPTED)
  async requestAccountDeletion(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(deletionRequestSchema, { sanitizeStrings: true }))
    body: DeletionRequestInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DeletionRequestResponseDto> {
    const clientIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "127.0.0.1";
    const requestId = req.headers["x-request-id"] as string | undefined;

    const result = await this.identityService.createDeletionRequest(user.id, body, {
      clientIp,
      requestId,
    });

    clearSessionCookie(res, this.isProduction);

    return result;
  }

  /**
   * Solicitud de restablecimiento de contraseña (RF-AUTH-04, HU-AUTH-03)
   * Aplica Rate Limiting específico (3 peticiones / 15 min) y respuesta genérica anti-enumeración.
   */
  @Public()
  @CsrfExempt()
  @RateLimit({ bucket: RateLimitBucket.PASSWORD_RESET })
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema, { sanitizeStrings: true }))
    body: ForgotPasswordInput,
    @Req() req: Request,
  ): Promise<PasswordResetResponseDto> {
    const clientIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "127.0.0.1";
    const requestId = req.headers["x-request-id"] as string | undefined;

    return await this.identityService.requestPasswordReset({
      email: body.email,
      clientIp,
      requestId,
    });
  }

  /**
   * Confirmación y aplicación del restablecimiento de contraseña (RF-AUTH-04, HU-AUTH-03)
   * Consume el token de un solo uso e invalida de inmediato todas las sesiones activas de la cuenta.
   */
  @Public()
  @CsrfExempt()
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema, { sanitizeStrings: true }))
    body: ResetPasswordInput,
    @Req() req: Request,
  ): Promise<PasswordResetResponseDto> {
    const clientIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "127.0.0.1";
    const requestId = req.headers["x-request-id"] as string | undefined;

    return await this.identityService.resetPassword({
      token: body.token,
      newPassword: body.newPassword,
      clientIp,
      requestId,
    });
  }
}

