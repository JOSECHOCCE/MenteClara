import { describe, it, expect, vi } from "vitest";
import { SecurityHeadersMiddleware } from "./security-headers.middleware.js";
import { Request, Response, NextFunction } from "express";

describe("SecurityHeadersMiddleware (CM-SEC-007 / RNF-SEC-12, RNF-SEC-07)", () => {
  it("debe aplicar encabezados web de seguridad obligatorios y llamar a next()", () => {
    const middleware = new SecurityHeadersMiddleware();
    const req = {} as Request;
    const headersSet: Record<string, string> = {};
    const res = {
      setHeader: vi.fn((key: string, value: string) => {
        headersSet[key] = value;
      }),
    } as unknown as Response;
    const next: NextFunction = vi.fn();

    middleware.use(req, res, next);

    // 1. Anti-framing (Clickjacking)
    expect(res.setHeader).toHaveBeenCalledWith("X-Frame-Options", "DENY");
    expect(headersSet["X-Frame-Options"]).toBe("DENY");

    // 2. Content-Security-Policy con frame-ancestors 'none'
    expect(headersSet["Content-Security-Policy"]).toBeDefined();
    expect(headersSet["Content-Security-Policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(headersSet["Content-Security-Policy"]).toContain(
      "default-src 'self'",
    );
    expect(headersSet["Content-Security-Policy"]).toContain(
      "object-src 'none'",
    );

    // 3. MIME Sniffing y Referrer
    expect(res.setHeader).toHaveBeenCalledWith(
      "X-Content-Type-Options",
      "nosniff",
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      "Referrer-Policy",
      "strict-origin-when-cross-origin",
    );

    // 4. Anti-caché para datos sensibles de API
    expect(headersSet["Cache-Control"]).toBe(
      "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
    );
    expect(headersSet["Pragma"]).toBe("no-cache");
    expect(headersSet["Expires"]).toBe("0");

    // 5. Debe invocar a next()
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("debe inyectar HSTS cuando NODE_ENV es production", () => {
    const originalEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "production";
      const middleware = new SecurityHeadersMiddleware();
      const headersSet: Record<string, string> = {};
      const res = {
        setHeader: vi.fn((key: string, value: string) => {
          headersSet[key] = value;
        }),
      } as unknown as Response;
      const next: NextFunction = vi.fn();

      middleware.use({} as Request, res, next);

      expect(headersSet["Strict-Transport-Security"]).toBe(
        "max-age=31536000; includeSubDomains; preload",
      );
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });

  it("no debe inyectar HSTS en entorno de desarrollo por defecto", () => {
    const originalEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "development";
      const middleware = new SecurityHeadersMiddleware();
      const headersSet: Record<string, string> = {};
      const res = {
        setHeader: vi.fn((key: string, value: string) => {
          headersSet[key] = value;
        }),
      } as unknown as Response;
      const next: NextFunction = vi.fn();

      middleware.use({} as Request, res, next);

      expect(headersSet["Strict-Transport-Security"]).toBeUndefined();
    } finally {
      process.env.NODE_ENV = originalEnv;
    }
  });
});
