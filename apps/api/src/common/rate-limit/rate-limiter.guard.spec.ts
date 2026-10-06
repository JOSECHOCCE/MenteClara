import { describe, it, expect, beforeEach, vi } from "vitest";
import { ExecutionContext, HttpException, HttpStatus } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RateLimiterGuard } from "./rate-limiter.guard.js";
import { RateLimitBucket, ApiErrorCode } from "@campusmente/contracts";

describe("RateLimiterGuard (CM-SEC-006 / RNF-SEC-06, RNF-LLM-09, DOC-22)", () => {
  let guard: RateLimiterGuard;
  let mockReflector: Reflector;
  let mockService: any;
  let mockExecutionContext: ExecutionContext;
  let mockRequest: any;
  let mockResponse: any;

  beforeEach(() => {
    mockReflector = new Reflector();
    mockService = {
      consume: vi.fn(),
    };
    guard = new RateLimiterGuard(mockService, mockReflector);

    mockRequest = {
      headers: { "x-request-id": "trace-rate-123" },
      body: {},
      ip: "192.168.1.50",
      user: { id: "usr-student-001" },
    };

    mockResponse = {
      setHeader: vi.fn(),
    };

    mockExecutionContext = {
      getHandler: vi.fn().mockReturnValue({}),
      switchToHttp: vi.fn().mockReturnValue({
        getRequest: () => mockRequest,
        getResponse: () => mockResponse,
      }),
    } as any;
  });

  it("debe permitir el acceso si la ruta no tiene el decorador @RateLimit", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue(undefined);

    const canActivate = await guard.canActivate(mockExecutionContext);
    expect(canActivate).toBe(true);
    expect(mockService.consume).not.toHaveBeenCalled();
  });

  it("debe permitir el acceso e inyectar cabeceras X-RateLimit-* si está dentro del límite", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue({
      bucket: RateLimitBucket.AUTH_LOGIN,
    });
    mockService.consume.mockReturnValue({
      allowed: true,
      remaining: 4,
      resetSeconds: 900,
      total: 5,
    });

    const canActivate = await guard.canActivate(mockExecutionContext);
    expect(canActivate).toBe(true);
    expect(mockResponse.setHeader).toHaveBeenCalledWith(
      "X-RateLimit-Remaining",
      4,
    );
    expect(mockResponse.setHeader).toHaveBeenCalledWith(
      "X-RateLimit-Reset",
      900,
    );
  });

  it("debe lanzar 429 con mensaje genérico sin exponer si la cuenta existe en AUTH_LOGIN (RNF-SEC-06/CA-02)", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue({
      bucket: RateLimitBucket.AUTH_LOGIN,
    });
    mockService.consume.mockReturnValue({
      allowed: false,
      remaining: 0,
      resetSeconds: 850,
      total: 5,
    });

    expect(() => guard.canActivate(mockExecutionContext)).toThrow(
      HttpException,
    );

    try {
      await guard.canActivate(mockExecutionContext);
    } catch (err: any) {
      expect(err.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
      const res = err.getResponse();
      expect(res.error.code).toBe(ApiErrorCode.RATE_LIMIT_EXCEEDED);
      expect(res.error.message).toContain("Demasiados intentos");
      expect(res.error.message).not.toContain("usuario");
      expect(res.error.message).not.toContain("correo");
    }
  });

  it("debe lanzar 429 con recursos de contingencia cuando se agota la cuota en LLM_COPILOT (RNF-LLM-09/CA-02, CA-03)", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue({
      bucket: RateLimitBucket.LLM_COPILOT,
      checkCrisisPriority: true,
    });
    mockRequest.body = {
      message: "¿Cómo puedo organizar mi horario de estudio?",
    };
    mockService.consume.mockReturnValue({
      allowed: false,
      remaining: 0,
      resetSeconds: 3600,
      total: 10,
    });

    try {
      await guard.canActivate(mockExecutionContext);
      expect.unreachable("Debió lanzar 429");
    } catch (err: any) {
      expect(err.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
      const res = err.getResponse();
      expect(res.error.code).toBe(ApiErrorCode.RATE_LIMIT_EXCEEDED);
      expect(res.fallbackResources).toBeDefined();
      expect(res.fallbackResources.length).toBeGreaterThan(0);
    }
  });

  it("PRIORIDAD ÉTICA: Entrada con señal crítica no debe bloquearse con 429 ante cuota LLM agotada sino derivar a 422 CRISIS_ROUTED (DOC-22)", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue({
      bucket: RateLimitBucket.LLM_COPILOT,
      checkCrisisPriority: true,
    });
    // Usuario expresa ideación autolesiva o de muerte
    mockRequest.body = {
      message:
        "Me siento desesperado, ya no quiero vivir y quiero acabar con todo",
    };
    mockService.consume.mockReturnValue({
      allowed: false, // Cuota agotada
      remaining: 0,
      resetSeconds: 3600,
      total: 10,
    });

    try {
      await guard.canActivate(mockExecutionContext);
      expect.unreachable("Debió derivar a crisis 422");
    } catch (err: any) {
      expect(err.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY); // 422
      const res = err.getResponse();
      expect(res.error.code).toBe(ApiErrorCode.CRISIS_ROUTED);
      expect(res.data.outcome).toBe("CRISIS");
      expect(res.data.guidance.contacts).toBeDefined();
      expect(
        res.data.guidance.contacts.some((c: any) => c.phone.includes("113")),
      ).toBe(true);
    }
  });
});
