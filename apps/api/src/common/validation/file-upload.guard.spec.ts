import { describe, it, expect } from "vitest";
import {
  ExecutionContext,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import { BlockFileUploadsGuard } from "./file-upload.guard.js";
import { ApiErrorCode } from "@campusmente/contracts";

describe("BlockFileUploadsGuard (CM-SEC-003 / RNF-SEC-07/CA-04)", () => {
  const guard = new BlockFileUploadsGuard();

  function createMockContext(contentType?: string): ExecutionContext {
    const request = {
      headers: {
        ...(contentType ? { "content-type": contentType } : {}),
      },
    };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => ({}),
      }),
    } as unknown as ExecutionContext;
  }

  it("debe permitir peticiones con content-type application/json", () => {
    const context = createMockContext("application/json");
    expect(guard.canActivate(context)).toBe(true);
  });

  it("debe permitir peticiones sin content-type (ej. GET simples)", () => {
    const context = createMockContext();
    expect(guard.canActivate(context)).toBe(true);
  });

  it("debe bloquear terminantemente peticiones multipart/form-data (RNF-SEC-07/CA-04)", () => {
    const context = createMockContext(
      "multipart/form-data; boundary=---------------------------974767299852498929531610575",
    );

    expect(() => guard.canActivate(context)).toThrow(
      UnsupportedMediaTypeException,
    );

    try {
      guard.canActivate(context);
    } catch (err: any) {
      const response = err.getResponse();
      expect(response.code).toBe(ApiErrorCode.FILE_UPLOAD_BLOCKED);
      expect(response.message).toContain(
        "Las cargas de archivos no están autorizadas",
      );
    }
  });

  it("debe bloquear intentos con application/octet-stream o tipos binarios no autorizados", () => {
    const context = createMockContext("application/octet-stream");
    expect(() => guard.canActivate(context)).toThrow(
      UnsupportedMediaTypeException,
    );
  });
});
