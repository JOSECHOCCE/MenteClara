import { describe, it, expect, beforeEach, vi } from "vitest";
import { CapturedEmailAdapter } from "./captured-email.adapter.js";
import { StructuredLoggerService } from "../../common/audit/structured-logger.service.js";

describe("CapturedEmailAdapter (CM-IDN-006 / RF-AUTH-04, HU-AUTH-03)", () => {
  let adapter: CapturedEmailAdapter;
  let mockLogger: any;

  beforeEach(() => {
    mockLogger = {
      log: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    adapter = new CapturedEmailAdapter(
      mockLogger as unknown as StructuredLoggerService,
      {
        maxCapacity: 5,
        defaultFrom: "soporte.bienestar@unsch.edu.pe",
      },
    );
  });

  it("1. Captura mensajes generales de correo en memoria y genera identificador único", async () => {
    const result = await adapter.send({
      to: "estudiante@unsch.edu.pe",
      subject: "Aviso de bienvenida",
      text: "Bienvenido a CampusMente.",
    });

    expect(result.success).toBe(true);
    expect(result.messageId).toMatch(/^msg_[a-f0-9-]+$/);
    expect(result.recipient).toBe("estudiante@unsch.edu.pe");
    expect(result.timestamp).toBeInstanceOf(Date);

    expect(adapter.getCapturedCount()).toBe(1);
    const captured = adapter.getCapturedEmails()[0];
    expect(captured.to).toBe("estudiante@unsch.edu.pe");
    expect(captured.subject).toBe("Aviso de bienvenida");
    expect(captured.from).toBe("soporte.bienestar@unsch.edu.pe");
  });

  it("2. Captura correos de restablecimiento de contraseña usando plantilla segura (RF-AUTH-04/CA-02)", async () => {
    const rawToken = "secret-reset-token-998877665544332211";
    const resetUrl = `http://localhost:3000/auth/reset-password?token=${rawToken}`;

    const result = await adapter.sendPasswordReset({
      to: "alumno.ayacucho@unsch.edu.pe",
      recipientName: "Pedro Prado",
      resetToken: rawToken,
      resetUrl,
      expiresInMinutes: 15,
    });

    expect(result.success).toBe(true);
    expect(adapter.getCapturedCount()).toBe(1);

    const latest = adapter.findLatestResetEmail("alumno.ayacucho@unsch.edu.pe");
    expect(latest).toBeDefined();
    expect(latest?.subject).toContain("Restablecimiento de contraseña");
    expect(latest?.text).toContain("Pedro Prado");
    expect(latest?.text).toContain("15 minutos");
    expect(latest?.text).toContain(resetUrl);
    expect(latest?.resetTokenPreview).toBe("***2211"); // Solo los últimos 4 caracteres
  });

  it("3. Garantía RNF-SEC-04: NUNCA imprime el token de restablecimiento completo en los logs", async () => {
    const sensitiveRawToken = "SUPER_SECRET_TOKEN_DO_NOT_LEAK";
    const resetUrl = `http://localhost:3000/auth/reset-password?token=${sensitiveRawToken}`;

    await adapter.sendPasswordReset({
      to: "seguridad@unsch.edu.pe",
      recipientName: "Usuario Prueba",
      resetToken: sensitiveRawToken,
      resetUrl,
      expiresInMinutes: 15,
    });

    expect(mockLogger.log).toHaveBeenCalled();
    const loggedCalls = mockLogger.log.mock.calls;

    for (const [loggedArg] of loggedCalls) {
      const loggedJson = JSON.stringify(loggedArg);
      expect(loggedJson).not.toContain(sensitiveRawToken);
    }
  });

  it("4. Garantiza aislamiento clínico: el correo capturado no contiene datos médicos o diagnósticos (RNF-SEC-01)", async () => {
    await adapter.sendPasswordReset({
      to: "estudiante@unsch.edu.pe",
      recipientName: "Elena Quispe",
      resetToken: "tok-1234",
      resetUrl: "http://localhost:3000/auth/reset?tok=1234",
      expiresInMinutes: 15,
    });

    const email = adapter.findLatestResetEmail("estudiante@unsch.edu.pe");
    expect(email).toBeDefined();
    const content =
      `${email?.subject} ${email?.text} ${email?.html}`.toLowerCase();

    const forbiddenWords = [
      /\bdepresi[oó]n\b/,
      /\bansiedad\b/,
      /\bphq(-9)?\b/,
      /\bgad(-7)?\b/,
      /\bdiagn[oó]stico\b/,
      /\bsalud mental\b/,
      /\bpsiquiatr[ií]a\b/,
    ];

    for (const word of forbiddenWords) {
      expect(content).not.toMatch(word);
    }
  });

  it("5. Respeta el límite de capacidad tipo ring buffer (FIFO) y permite limpiar el almacén", async () => {
    // Capacidad configurada = 5
    for (let i = 1; i <= 7; i++) {
      await adapter.send({
        to: `usuario${i}@unsch.edu.pe`,
        subject: `Mensaje ${i}`,
        text: `Contenido ${i}`,
      });
    }

    expect(adapter.getCapturedCount()).toBe(5);
    const captured = adapter.getCapturedEmails();
    // Los primeros 2 (usuario1 y usuario2) debieron ser descartados
    expect(captured[0].to).toBe("usuario3@unsch.edu.pe");
    expect(captured[4].to).toBe("usuario7@unsch.edu.pe");

    adapter.clear();
    expect(adapter.getCapturedCount()).toBe(0);
  });
});
