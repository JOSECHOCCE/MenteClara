import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import {
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  isSafeHttpMethod,
  validateCsrfTokens,
  validateOriginOrReferer,
  buildCorsConfig,
} from "@campusmente/contracts";
import { CSRF_EXEMPT_KEY } from "../decorators/csrf-exempt.decorator.js";

@Injectable()
export class CsrfGuard implements CanActivate {
  private allowedOrigins: string[];

  constructor(@Inject(Reflector) private readonly reflector: Reflector) {
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const isProd = process.env.NODE_ENV === "production";
    this.allowedOrigins = buildCorsConfig(frontendUrl, isProd).allowedOrigins;
  }

  canActivate(context: ExecutionContext): boolean {
    const isExempt = this.reflector.getAllAndOverride<boolean>(
      CSRF_EXEMPT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isExempt) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method || "GET";

    // 1. Métodos seguros no mutan estado (GET, HEAD, OPTIONS)
    if (isSafeHttpMethod(method)) {
      return true;
    }

    // 2. Validación de origen o referer para prevenir peticiones cruzadas
    const origin = request.headers["origin"] as string | undefined;
    const referer = request.headers["referer"] as string | undefined;

    if (origin || referer) {
      const originResult = validateOriginOrReferer(
        origin,
        referer,
        this.allowedOrigins,
      );
      if (!originResult.valid) {
        throw new ForbiddenException(
          originResult.reason ?? "ORIGIN_NOT_ALLOWED",
        );
      }
    }

    // 3. Verificación de tokens CSRF por patrón de doble submit
    const cookieToken = (
      request.cookies as Record<string, string> | undefined
    )?.[COOKIE_NAMES.CSRF];
    const headerToken = request.headers[CSRF_HEADER_NAME] as string | undefined;

    const csrfResult = validateCsrfTokens(cookieToken, headerToken);
    if (!csrfResult.valid) {
      throw new ForbiddenException(csrfResult.reason ?? "INVALID_CSRF_TOKEN");
    }

    return true;
  }
}
