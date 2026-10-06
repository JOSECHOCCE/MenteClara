import { describe, it, expect } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import { ZodValidationPipe } from "./zod-validation.pipe.js";
import { ApiErrorCode, SECURITY_LIMITS } from "@campusmente/contracts";

describe("ZodValidationPipe (CM-SEC-003 / RNF-SEC-07)", () => {
  const testSchema = z.object({
    name: z.string().min(2).max(50),
    age: z.number().int().min(18).max(100),
    concerns: z.string().max(SECURITY_LIMITS.MAX_FREE_TEXT_LENGTH).optional(),
  });

  const pipe = new ZodValidationPipe(testSchema);

  it("debe aceptar un payload válido que cumple el esquema", () => {
    const validData = {
      name: "Juan Perez",
      age: 22,
      concerns: "Ansiedad ante exámenes",
    };

    const result = pipe.transform(validData, { type: "body" });
    expect(result).toEqual(validData);
  });

  it("debe rechazar terminantemente campos desconocidos no permitidos en lista blanca (forbidNonWhitelisted)", () => {
    const dataWithUnknownField = {
      name: "Juan Perez",
      age: 22,
      injectedField: "hacked",
      isAdmin: true,
    };

    expect(() =>
      pipe.transform(dataWithUnknownField, { type: "body" }),
    ).toThrow(BadRequestException);

    try {
      pipe.transform(dataWithUnknownField, { type: "body" });
    } catch (err: any) {
      const response = err.getResponse();
      expect(response.code).toBe(ApiErrorCode.VALIDATION_ERROR);
      expect(response.fieldErrors).toBeDefined();
      const fields = response.fieldErrors.map((f: any) => f.field);
      expect(fields).toContain("injectedField");
      expect(fields).toContain("isAdmin");
      // Cero fuga de los valores recibidos
      expect(JSON.stringify(response)).not.toContain("hacked");
    }
  });

  it("debe rechazar valores fuera de los rangos permitidos (RNF-SEC-07/CA-01)", () => {
    const outOfRangeData = {
      name: "A", // menor a min(2)
      age: 15, // menor a min(18)
    };

    try {
      pipe.transform(outOfRangeData, { type: "body" });
      expect.fail("Debió lanzar BadRequestException");
    } catch (err: any) {
      expect(err).toBeInstanceOf(BadRequestException);
      const response = err.getResponse();
      expect(response.code).toBe(ApiErrorCode.VALIDATION_ERROR);
      const fields = response.fieldErrors.map((f: any) => f.field);
      expect(fields).toContain("name");
      expect(fields).toContain("age");
    }
  });

  it("debe rechazar textos libres que excedan el límite de caracteres (RNF-PERF-09)", () => {
    const longTextData = {
      name: "Maria",
      age: 20,
      concerns: "x".repeat(SECURITY_LIMITS.MAX_FREE_TEXT_LENGTH + 10),
    };

    try {
      pipe.transform(longTextData, { type: "body" });
      expect.fail("Debió lanzar BadRequestException por longitud");
    } catch (err: any) {
      const response = err.getResponse();
      expect(response.code).toBe(ApiErrorCode.VALIDATION_ERROR);
      const concernError = response.fieldErrors.find(
        (f: any) => f.field === "concerns",
      );
      expect(concernError).toBeDefined();
      expect(concernError.code).toBe("TOO_BIG");
    }
  });

  it("debe sanitizar strings automáticamente neutralizando secuencias peligrosas", () => {
    const pipeWithSanitize = new ZodValidationPipe(testSchema, {
      sanitizeStrings: true,
    });
    const dataWithScript = {
      name: "Carlos",
      age: 21,
      concerns: "<script>alert(1)</script> Preocupación",
    };

    const transformed = pipeWithSanitize.transform(dataWithScript, {
      type: "body",
    });
    expect(transformed.concerns).not.toContain("<script>");
    expect(transformed.concerns).toContain("&lt;script&gt;");
  });
});
