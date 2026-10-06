import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { StructuredLoggerService } from "./structured-logger.service.js";

describe("StructuredLoggerService (CM-SEC-004 / RNF-OBS-01, RNF-OBS-04)", () => {
  let logger: StructuredLoggerService;
  let logSpy: any;

  beforeEach(() => {
    logger = new StructuredLoggerService("TestModule");
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
  });

  it("debe emitir logs estructurados en formato JSON con metadatos requeridos", () => {
    logger.log("Operación completada con éxito", {
      event: "OPERATION_SUCCESS",
      requestId: "trace-xyz-100",
      userId: "usr-student-01",
    });

    expect(logSpy).toHaveBeenCalledTimes(1);
    const loggedOutput = logSpy.mock.calls[0][0];
    const parsed = JSON.parse(loggedOutput);

    expect(parsed.level).toBe("INFO");
    expect(parsed.module).toBe("TestModule");
    expect(parsed.event).toBe("OPERATION_SUCCESS");
    expect(parsed.requestId).toBe("trace-xyz-100");
    expect(parsed.message).toBe("Operación completada con éxito");
    expect(parsed.timestamp).toBeDefined();
    expect(parsed.metadata?.userId).toBe("usr-student-01");
  });

  it("debe redactar de forma garantizada cualquier canario secreto en el mensaje (RNF-OBS-01/CA-01)", () => {
    const canaryPassword = "SuperCanaryPassword2026!";
    const canaryApiKey = "AIzaSyCanaryKey_987654321";

    logger.warn(
      `Intento de login con password: ${canaryPassword} y key ${canaryApiKey}`,
      {
        event: "AUTH_SECURITY_WARN",
        requestId: "corr-audit-01",
      },
    );

    const loggedOutput = logSpy.mock.calls[0][0];
    expect(loggedOutput).not.toContain(canaryPassword);
    expect(loggedOutput).not.toContain(canaryApiKey);
    expect(loggedOutput).toContain("[REDACTED]");
    expect(loggedOutput).toContain("[REDACTED_API_KEY]");
  });

  it("debe redactar secretos en los metadatos y capturar errores sin fugar credenciales", () => {
    const errorWithSecret = new Error(
      "Database error at postgresql://user:myDbPass123@localhost:5433/db",
    );

    logger.error("Fallo de infraestructura", errorWithSecret.stack, {
      event: "INFRA_FAILURE",
      requestId: "corr-audit-02",
      token: "secret-token-xyz",
    });

    const loggedOutput = logSpy.mock.calls[0][0];
    const parsed = JSON.parse(loggedOutput);

    expect(parsed.level).toBe("ERROR");
    expect(loggedOutput).not.toContain("myDbPass123");
    expect(loggedOutput).not.toContain("secret-token-xyz");
    expect(parsed.metadata?.token).toBe("[REDACTED]");
    expect(parsed.error?.message).toContain(
      "postgresql://user:[REDACTED]@localhost:5433/db",
    );
  });
});
