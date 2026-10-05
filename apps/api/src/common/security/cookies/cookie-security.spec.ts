import { describe, it, expect, vi } from "vitest";
import {
  generateCsrfToken,
  setSessionCookie,
  clearSessionCookie,
  setCsrfCookie,
} from "./cookie-security.js";
import { COOKIE_NAMES } from "@campusmente/contracts";
import type { Response } from "express";

describe("Gestión Segura de Cookies (CM-SEC-002)", () => {
  it("genera tokens CSRF criptográficamente aleatorios con longitud suficiente", () => {
    const token1 = generateCsrfToken();
    const token2 = generateCsrfToken();

    expect(typeof token1).toBe("string");
    expect(token1.length).toBeGreaterThanOrEqual(32);
    expect(token1).not.toBe(token2);
  });

  it("asigna la cookie de sesión con flags HttpOnly y SameSite=Strict en desarrollo y producción", () => {
    const mockResDev = { cookie: vi.fn() } as unknown as Response;
    setSessionCookie(mockResDev, "token-sesion-123", false);

    expect(mockResDev.cookie).toHaveBeenCalledWith(
      COOKIE_NAMES.SESSION,
      "token-sesion-123",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "strict",
        secure: false,
        path: "/",
      }),
    );

    const mockResProd = { cookie: vi.fn() } as unknown as Response;
    setSessionCookie(mockResProd, "token-sesion-prod-456", true);

    expect(mockResProd.cookie).toHaveBeenCalledWith(
      COOKIE_NAMES.SESSION,
      "token-sesion-prod-456",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "strict",
        secure: true,
        path: "/",
      }),
    );
  });

  it("elimina la cookie de sesión invalidándola con maxAge 0 o clearCookie", () => {
    const mockRes = { clearCookie: vi.fn() } as unknown as Response;
    clearSessionCookie(mockRes, true);

    expect(mockRes.clearCookie).toHaveBeenCalledWith(
      COOKIE_NAMES.SESSION,
      expect.objectContaining({
        httpOnly: true,
        sameSite: "strict",
        secure: true,
        path: "/",
      }),
    );
  });

  it("asigna la cookie CSRF legible por el frontend con SameSite=Strict", () => {
    const mockResDev = { cookie: vi.fn() } as unknown as Response;
    setCsrfCookie(mockResDev, "csrf-token-123", false);

    expect(mockResDev.cookie).toHaveBeenCalledWith(
      COOKIE_NAMES.CSRF,
      "csrf-token-123",
      expect.objectContaining({
        httpOnly: false,
        sameSite: "strict",
        secure: false,
        path: "/",
      }),
    );

    const mockResProd = { cookie: vi.fn() } as unknown as Response;
    setCsrfCookie(mockResProd, "csrf-token-prod-456", true);

    expect(mockResProd.cookie).toHaveBeenCalledWith(
      COOKIE_NAMES.CSRF,
      "csrf-token-prod-456",
      expect.objectContaining({
        httpOnly: false,
        sameSite: "strict",
        secure: true,
        path: "/",
      }),
    );
  });
});
