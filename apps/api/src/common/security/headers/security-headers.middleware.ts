import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import {
  buildSecurityHeaders,
  buildSensitiveCacheHeaders,
} from "@campusmente/contracts";

/**
 * Middleware global de Express/NestJS que aplica encabezados HTTP de seguridad web (RNF-SEC-12)
 * y políticas anti-caché restrictivas para endpoints sensibles/clínicos (RNF-SEC-07, RNF-PRI-01).
 */
@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  use(_req: Request, res: Response, next: NextFunction): void {
    const isProduction = process.env.NODE_ENV === "production";
    const securityHeaders = buildSecurityHeaders({ isProduction });
    const cacheHeaders = buildSensitiveCacheHeaders();

    // 1. Encabezados de seguridad web (CSP, Frame-Options, X-Content-Type-Options, etc.)
    for (const [key, value] of Object.entries(securityHeaders)) {
      res.setHeader(key, value);
    }

    // 2. Encabezados anti-caché para proteger datos clínicos y respuestas sensibles
    for (const [key, value] of Object.entries(cacheHeaders)) {
      res.setHeader(key, value);
    }

    next();
  }
}
