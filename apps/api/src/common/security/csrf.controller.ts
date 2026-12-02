import { Controller, Get, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { Public } from "./decorators/public.decorator.js";
import { CsrfExempt } from "./decorators/csrf-exempt.decorator.js";
import { COOKIE_NAMES } from "@campusmente/contracts";
import { generateCsrfToken, setCsrfCookie } from "./cookies/cookie-security.js";

@Controller(["api/security", "security"])
export class CsrfController {
  @Public()
  @CsrfExempt()
  @Get("csrf")
  getCsrfToken(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): { success: boolean; csrfToken: string } {
    const existingCookie = (
      req.cookies as Record<string, string> | undefined
    )?.[COOKIE_NAMES.CSRF];

    const csrfToken =
      existingCookie && existingCookie.length >= 32
        ? existingCookie
        : generateCsrfToken();

    const isProduction = process.env.NODE_ENV === "production";
    setCsrfCookie(res, csrfToken, isProduction);

    return {
      success: true,
      csrfToken,
    };
  }
}
