import { Injectable, NestMiddleware, Inject } from "@nestjs/common";
import type { Request, Response, NextFunction } from "express";
import { COOKIE_NAMES } from "@campusmente/contracts";
import { SessionService } from "./session.service.js";

/**
 * Middleware para resolución de identidad a partir de la cookie de sesión HttpOnly (CM-IDN-003 / RNF-SEC-05)
 * Lee 'cm_session', valida el hash en la base de datos y adjunta req.user para los guards de autorización.
 */
@Injectable()
export class SessionAuthMiddleware implements NestMiddleware {
  constructor(
    @Inject(SessionService)
    private readonly sessionService: SessionService,
  ) {}

  async use(req: Request, _res: Response, next: NextFunction): Promise<void> {
    const sessionToken = req.cookies?.[COOKIE_NAMES.SESSION];

    if (sessionToken && typeof sessionToken === "string") {
      try {
        const user = await this.sessionService.validateSession(sessionToken);
        if (user) {
          (req as any).user = user;
        }
      } catch {
        // En caso de error inesperado de lectura de sesión, req.user permanece indefinido
      }
    }

    next();
  }
}
