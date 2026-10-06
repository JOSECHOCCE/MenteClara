import { describe, it, expect, vi } from "vitest";
import {
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
  HttpStatus,
  ArgumentsHost,
} from "@nestjs/common";
import { GlobalExceptionFilter } from "./global-exception.filter.js";
import { ApiErrorCode } from "@campusmente/contracts";

describe("GlobalExceptionFilter (CM-SEC-003 / RNF-SEC-10, RNF-PERF-09)", () => {
  const filter = new GlobalExceptionFilter();

  function createMockHost(headers: Record<string, string> = {}) {
    let capturedStatus: number = 0;
    let capturedJson: any = null;
    const responseHeaders: Record<string, string> = {};

    const res = {
      status: vi.fn((s: number) => {
        capturedStatus = s;
        return res;
      }),
      setHeader: vi.fn((name: string, value: string) => {
        responseHeaders[name.toLowerCase()] = value;
        return res;
      }),
      json: vi.fn((body: any) => {
        capturedJson = body;
        return res;
      }),
    };

    const req = {
      headers,
      method: "POST",
      url: "/api/test",
    };

    const host = {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => res,
      }),
    } as unknown as ArgumentsHost;

    return {
      host,
      res,
      getStatus: () => capturedStatus,
      getJson: () => capturedJson,
      getResponseHeaders: () => responseHeaders,
    };
  }

  it("debe formatear BadRequestException en la estructura canónica ApiErrorPayload", () => {
    const mock = createMockHost();
    const exception = new BadRequestException({
      code: ApiErrorCode.VALIDATION_ERROR,
      message: "Campos no válidos",
      fieldErrors: [{ field: "name", code: "TOO_SHORT" }],
    });

    filter.catch(exception, mock.host);

    expect(mock.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    const body = mock.getJson();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
    expect(body.error.message).toBe("Campos no válidos");
    expect(body.error.requestId).toBeDefined();
    expect(body.error.fieldErrors).toEqual([
      { field: "name", code: "TOO_SHORT" },
    ]);
    expect(mock.getResponseHeaders()["x-request-id"]).toBe(
      body.error.requestId,
    );
  });

  it("debe preservar el X-Request-Id enviado en los encabezados del cliente", () => {
    const customRequestId = "client-trace-abc-123";
    const mock = createMockHost({ "x-request-id": customRequestId });
    const exception = new NotFoundException("Recurso no encontrado");

    filter.catch(exception, mock.host);

    expect(mock.getStatus()).toBe(HttpStatus.NOT_FOUND);
    const body = mock.getJson();
    expect(body.error.code).toBe(ApiErrorCode.NOT_FOUND);
    expect(body.error.requestId).toBe(customRequestId);
    expect(mock.getResponseHeaders()["x-request-id"]).toBe(customRequestId);
  });

  it("debe mapear PayloadTooLarge (413) al código canónico PAYLOAD_TOO_LARGE (RNF-PERF-09)", () => {
    const mock = createMockHost();
    const exception = new PayloadTooLargeException("Request entity too large");

    filter.catch(exception, mock.host);

    expect(mock.getStatus()).toBe(HttpStatus.PAYLOAD_TOO_LARGE);
    const body = mock.getJson();
    expect(body.error.code).toBe(ApiErrorCode.PAYLOAD_TOO_LARGE);
    expect(body.error.message).toContain("límite permitido");
  });

  it("debe redactar completamente errores de base de datos sin exponer SQL ni credenciales (RNF-SEC-10/CA-01)", () => {
    const mock = createMockHost();
    // Simular error de violación única P2002 de Prisma
    const prismaError = new Error(
      "Unique constraint failed on the fields: (`email`) in table `users`. SQL: INSERT INTO users ...",
    ) as any;
    prismaError.code = "P2002";
    prismaError.clientVersion = "6.19.3";

    filter.catch(prismaError, mock.host);

    expect(mock.getStatus()).toBe(HttpStatus.CONFLICT);
    const body = mock.getJson();
    expect(body.error.code).toBe(ApiErrorCode.CONFLICT);
    expect(body.error.message).not.toContain("SQL");
    expect(body.error.message).not.toContain("INSERT INTO");
    expect(body.error.message).not.toContain("table `users`");
    // NUNCA incluir stack trace en la respuesta
    expect(body.stack).toBeUndefined();
    expect(body.error.stack).toBeUndefined();
  });

  it("debe redactar completamente fallos de proveedores LLM (Gemini) sin exponer prompts ni API keys (RNF-SEC-10/CA-02)", () => {
    const mock = createMockHost();
    const geminiError = new Error(
      "GoogleGenerativeAIError: Failed calling https://generativelanguage.googleapis.com/v1beta/models/gemini-pro with key AIzaSyAbc123_456 and system prompt 'Eres un copiloto clínico...'",
    );

    filter.catch(geminiError, mock.host);

    expect(mock.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    const body = mock.getJson();
    expect(body.error.code).toBe(ApiErrorCode.SERVICE_UNAVAILABLE);
    expect(body.error.message).toContain("servicio de orientación");
    expect(body.error.message).not.toContain("AIzaSyAbc123_456");
    expect(body.error.message).not.toContain("copiloto clínico");
    expect(body.error.message).not.toContain(
      "generativelanguage.googleapis.com",
    );
    expect(body.stack).toBeUndefined();
  });

  it("debe manejar errores no controlados (500) con mensaje genérico y cero stack traces", () => {
    const mock = createMockHost();
    const unhandledError = new TypeError(
      "Cannot read property 'undefined' of null at SecretService.doInternalThings",
    );

    filter.catch(unhandledError, mock.host);

    expect(mock.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    const body = mock.getJson();
    expect(body.error.code).toBe(ApiErrorCode.INTERNAL_ERROR);
    expect(body.error.message).toBe(
      "Ha ocurrido un error interno en el servidor.",
    );
    expect(JSON.stringify(body)).not.toContain("SecretService");
    expect(body.stack).toBeUndefined();
  });
});
