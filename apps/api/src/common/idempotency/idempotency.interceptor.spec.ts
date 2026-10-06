import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  ExecutionContext,
  CallHandler,
  BadRequestException,
} from "@nestjs/common";
import { of, throwError, firstValueFrom } from "rxjs";
import { Reflector } from "@nestjs/core";
import { IdempotencyInterceptor } from "./idempotency.interceptor.js";
import { IDEMPOTENCY_HEADER_NAME } from "@campusmente/contracts";

describe("IdempotencyInterceptor (CM-SEC-005 / RNF-REL-05, RNF-REL-06)", () => {
  let interceptor: IdempotencyInterceptor;
  let mockReflector: Reflector;
  let mockService: any;
  let mockExecutionContext: ExecutionContext;
  let mockCallHandler: CallHandler;
  let mockRequest: any;
  let mockResponse: any;

  beforeEach(() => {
    mockReflector = new Reflector();
    mockService = {
      acquireLockOrGetRecord: vi.fn(),
      commitSuccess: vi.fn().mockResolvedValue(undefined),
      markFailed: vi.fn().mockResolvedValue(undefined),
      verifyReplayEligibility: vi.fn(),
    };
    interceptor = new IdempotencyInterceptor(mockService, mockReflector);

    mockRequest = {
      headers: {},
      body: { name: "test-assessment" },
      user: { id: "user-123" },
    };

    mockResponse = {
      setHeader: vi.fn(),
      status: vi.fn(),
      statusCode: 200,
    };

    mockExecutionContext = {
      getHandler: vi.fn().mockReturnValue({}),
      switchToHttp: vi.fn().mockReturnValue({
        getRequest: () => mockRequest,
        getResponse: () => mockResponse,
      }),
    } as any;

    mockCallHandler = {
      handle: vi.fn().mockReturnValue(of({ result: "created" })),
    };
  });

  it("debe pasar directamente sin procesar si la ruta no tiene el decorador @Idempotent", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue(undefined);

    const result$ = interceptor.intercept(
      mockExecutionContext,
      mockCallHandler,
    );
    const output = await firstValueFrom(result$);

    expect(output).toEqual({ result: "created" });
    expect(mockService.acquireLockOrGetRecord).not.toHaveBeenCalled();
    expect(mockCallHandler.handle).toHaveBeenCalledTimes(1);
  });

  it("debe rechazar con BadRequestException si la ruta exige Idempotency-Key y no fue enviada", () => {
    vi.spyOn(mockReflector, "get").mockReturnValue({
      operation: "CREATE_ASSESSMENT",
      required: true,
    });

    expect(() => {
      interceptor.intercept(mockExecutionContext, mockCallHandler);
    }).toThrow(BadRequestException);
  });

  it("debe devolver la respuesta almacenada con x-idempotent-replayed=true cuando es replay", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue({
      operation: "CREATE_ASSESSMENT",
      required: true,
    });
    mockRequest.headers[IDEMPOTENCY_HEADER_NAME] =
      "123e4567-e89b-12d3-a456-426614174000";

    mockService.acquireLockOrGetRecord.mockResolvedValue({
      isReplay: true,
      record: {
        statusCode: 201,
        responseBody: { cachedResult: true, id: "res-99" },
      },
    });

    const result$ = interceptor.intercept(
      mockExecutionContext,
      mockCallHandler,
    );
    const output = await firstValueFrom(result$);

    expect(output).toEqual({ cachedResult: true, id: "res-99" });
    expect(mockResponse.setHeader).toHaveBeenCalledWith(
      "x-idempotent-replayed",
      "true",
    );
    expect(mockResponse.status).toHaveBeenCalledWith(201);
    expect(mockCallHandler.handle).not.toHaveBeenCalled(); // No vuelve a ejecutar el controlador
  });

  it("debe ejecutar el handler y hacer commitSuccess al terminar una primera petición", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue({
      operation: "CREATE_ASSESSMENT",
      required: true,
    });
    mockRequest.headers[IDEMPOTENCY_HEADER_NAME] =
      "123e4567-e89b-12d3-a456-426614174000";

    mockService.acquireLockOrGetRecord.mockResolvedValue({
      isReplay: false,
      recordId: "rec-uuid-new",
    });

    const result$ = interceptor.intercept(
      mockExecutionContext,
      mockCallHandler,
    );
    const output = await firstValueFrom(result$);

    expect(output).toEqual({ result: "created" });
    expect(mockCallHandler.handle).toHaveBeenCalledTimes(1);
    expect(mockService.commitSuccess).toHaveBeenCalledWith(
      "rec-uuid-new",
      200,
      { result: "created" },
    );
  });

  it("debe marcar el registro como FAILED si el handler arroja una excepción", async () => {
    vi.spyOn(mockReflector, "get").mockReturnValue({
      operation: "CREATE_ASSESSMENT",
      required: true,
    });
    mockRequest.headers[IDEMPOTENCY_HEADER_NAME] =
      "123e4567-e89b-12d3-a456-426614174000";

    mockService.acquireLockOrGetRecord.mockResolvedValue({
      isReplay: false,
      recordId: "rec-uuid-failed",
    });

    const errorToThrow = new Error("Database transaction rolled back");
    mockCallHandler.handle = vi
      .fn()
      .mockReturnValue(throwError(() => errorToThrow));

    const result$ = interceptor.intercept(
      mockExecutionContext,
      mockCallHandler,
    );

    await expect(firstValueFrom(result$)).rejects.toThrow(
      "Database transaction rolled back",
    );

    expect(mockService.markFailed).toHaveBeenCalledWith("rec-uuid-failed");
  });
});
