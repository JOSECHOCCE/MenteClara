import { describe, it, expect, vi, beforeEach } from "vitest";
import { Reflector } from "@nestjs/core";
import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { CsrfGuard } from "./csrf.guard.js";
import { COOKIE_NAMES, CSRF_HEADER_NAME } from "@campusmente/contracts";

describe("CsrfGuard - Protección CSRF para Métodos de Mutación (CM-SEC-002)", () => {
  let guard: CsrfGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new CsrfGuard(reflector);
  });

  function createMockContext(
    method: string,
    cookies: Record<string, string> = {},
    headers: Record<string, string> = {},
    isExempt = false,
  ): ExecutionContext {
    vi.spyOn(reflector, "getAllAndOverride").mockReturnValue(isExempt);

    const mockRequest = {
      method,
      cookies,
      headers: { ...headers },
    };

    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    } as unknown as ExecutionContext;
  }

  const validToken = "c1d2e3f4g5h6i7j8k9l0m1n2o3p4q5r6";

  it("permite sin validación métodos HTTP seguros de solo lectura (GET, HEAD, OPTIONS)", () => {
    const ctxGet = createMockContext("GET");
    expect(guard.canActivate(ctxGet)).toBe(true);

    const ctxHead = createMockContext("HEAD");
    expect(guard.canActivate(ctxHead)).toBe(true);

    const ctxOptions = createMockContext("OPTIONS");
    expect(guard.canActivate(ctxOptions)).toBe(true);
  });

  it("permite mutaciones si la ruta está marcada con @CsrfExempt()", () => {
    const ctxExempt = createMockContext("POST", {}, {}, true);
    expect(guard.canActivate(ctxExempt)).toBe(true);
  });

  it("rechaza peticiones POST/PUT/DELETE si no existe la cookie CSRF", () => {
    const ctx = createMockContext(
      "POST",
      {},
      {
        [CSRF_HEADER_NAME]: validToken,
        origin: "http://localhost:3000",
      },
    );

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx)).toThrowError(/MISSING_CSRF_COOKIE/i);
  });

  it("rechaza peticiones POST/PUT/DELETE si no existe la cabecera x-csrf-token", () => {
    const ctx = createMockContext(
      "POST",
      {
        [COOKIE_NAMES.CSRF]: validToken,
      },
      {
        origin: "http://localhost:3000",
      },
    );

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx)).toThrowError(/MISSING_CSRF_HEADER/i);
  });

  it("rechaza mutaciones si los tokens de la cookie y cabecera no coinciden", () => {
    const ctx = createMockContext(
      "PUT",
      {
        [COOKIE_NAMES.CSRF]: validToken,
      },
      {
        [CSRF_HEADER_NAME]: "attacker-different-token-12345678",
        origin: "http://localhost:3000",
      },
    );

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx)).toThrowError(/CSRF_TOKEN_MISMATCH/i);
  });

  it("rechaza mutaciones si el Origin proviene de un sitio no autorizado", () => {
    const ctx = createMockContext(
      "POST",
      {
        [COOKIE_NAMES.CSRF]: validToken,
      },
      {
        [CSRF_HEADER_NAME]: validToken,
        origin: "https://evil-phishing-attacker.com",
      },
    );

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx)).toThrowError(/ORIGIN_NOT_ALLOWED/i);
  });

  it("permite la mutación cuando el token coincide y el Origin es legítimo", () => {
    const ctxPost = createMockContext(
      "POST",
      {
        [COOKIE_NAMES.CSRF]: validToken,
      },
      {
        [CSRF_HEADER_NAME]: validToken,
        origin: "http://localhost:3000",
      },
    );

    expect(guard.canActivate(ctxPost)).toBe(true);

    const ctxDelete = createMockContext(
      "DELETE",
      {
        [COOKIE_NAMES.CSRF]: validToken,
      },
      {
        [CSRF_HEADER_NAME]: validToken,
        referer: "http://localhost:3000/estudiante/perfil",
      },
    );

    expect(guard.canActivate(ctxDelete)).toBe(true);
  });
});
