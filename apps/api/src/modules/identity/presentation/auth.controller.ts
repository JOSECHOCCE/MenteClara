import {
  type AuthSessionResponse,
  type AuthenticatedUser,
  type CsrfTokenResponse,
  LoginRequestSchema,
  RegisterStudentRequestSchema,
} from '@campusmente/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ActiveSessionRecord } from '../../../core/ports/session-store.port';
import { AuthService } from '../application/auth.service';
import { SESSION_COOKIE_NAME } from '../domain/session-ttl.policy';
import { CurrentSession, RateLimit } from './auth.decorators';
import { CsrfGuard } from './guards/csrf.guard';
import { RedisRateLimitGuard } from './guards/redis-rate-limit.guard';
import { SessionGuard } from './guards/session.guard';
import {
  buildClientContext,
  clearSessionCookie,
  setPreLoginCsrfCookie,
  setSessionCookie,
} from './http-context.helper';

@Controller('api/v1/auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Get('csrf')
  async getCsrfToken(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CsrfTokenResponse> {
    const rawSession = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const issued = await this.authService.issueCsrfToken(rawSession);
    if (issued.preLoginCookieId) {
      if (rawSession) {
        clearSessionCookie(req, res);
      }
      setPreLoginCsrfCookie(req, res, issued.preLoginCookieId);
    }
    return { csrfToken: issued.csrfToken };
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CsrfGuard, RedisRateLimitGuard)
  @RateLimit({ scope: 'auth_register', limit: 30, windowSeconds: 3600 })
  async registerStudent(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponse> {
    const dto = RegisterStudentRequestSchema.parse(body);
    const issued = await this.authService.registerStudent(dto, buildClientContext(req));
    setSessionCookie(req, res, issued.rawSessionToken, issued.ttlSeconds);
    return issued.response;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponse> {
    const dto = LoginRequestSchema.parse(body);
    const issued = await this.authService.login(dto, buildClientContext(req));
    setSessionCookie(req, res, issued.rawSessionToken, issued.ttlSeconds);
    return issued.response;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard, CsrfGuard)
  async logout(
    @CurrentSession() session: ActiveSessionRecord,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: true }> {
    await this.authService.logout(session);
    clearSessionCookie(req, res);
    return { ok: true };
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard, CsrfGuard)
  async logoutAll(
    @CurrentSession() session: ActiveSessionRecord,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: true; revokedSessions: number }> {
    const revokedSessions = await this.authService.logoutAll(session, buildClientContext(req));
    clearSessionCookie(req, res);
    return { ok: true, revokedSessions };
  }

  @Get('me')
  @UseGuards(SessionGuard)
  async getProfile(@CurrentSession() session: ActiveSessionRecord): Promise<AuthenticatedUser> {
    return this.authService.getMe(session);
  }
}
