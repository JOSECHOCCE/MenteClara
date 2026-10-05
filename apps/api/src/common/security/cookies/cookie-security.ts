import { randomBytes } from "node:crypto";
import type { Response } from "express";
import {
  buildSessionCookieOptions,
  buildCsrfCookieOptions,
} from "@campusmente/contracts";

/**
 * Genera un token aleatorio criptográficamente seguro de 32 bytes (64 caracteres hex)
 */
export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Asigna la cookie de sesión institucional en la respuesta HTTP con las directivas de seguridad requeridas
 */
export function setSessionCookie(
  res: Response,
  sessionToken: string,
  isProduction: boolean,
): void {
  const options = buildSessionCookieOptions(isProduction);
  res.cookie(options.name, sessionToken, {
    httpOnly: options.httpOnly,
    secure: options.secure,
    sameSite: options.sameSite,
    path: options.path,
    maxAge: options.maxAge,
  });
}

/**
 * Elimina la cookie de sesión institucional
 */
export function clearSessionCookie(res: Response, isProduction: boolean): void {
  const options = buildSessionCookieOptions(isProduction);
  res.clearCookie(options.name, {
    httpOnly: options.httpOnly,
    secure: options.secure,
    sameSite: options.sameSite,
    path: options.path,
  });
}

/**
 * Asigna la cookie CSRF para validación por doble token
 */
export function setCsrfCookie(
  res: Response,
  csrfToken: string,
  isProduction: boolean,
): void {
  const options = buildCsrfCookieOptions(isProduction);
  res.cookie(options.name, csrfToken, {
    httpOnly: options.httpOnly,
    secure: options.secure,
    sameSite: options.sameSite,
    path: options.path,
    maxAge: options.maxAge,
  });
}
