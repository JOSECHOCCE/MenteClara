import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { authApi, consentsApi } from "./api-client";
import { UserRole, AccountStatus, ConsentCode } from "@campusmente/contracts";

describe("Web ApiClient (CM-IDN-004 / RNF-SEC-05)", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("authApi.login envía credenciales con include y retorna usuario", async () => {
    const mockUser = {
      id: "u-123",
      email: "estudiante@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
      fullName: "Estudiante Demo",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ success: true, user: mockUser }),
    } as unknown as Response);

    const result = await authApi.login({
      email: "estudiante@unsch.edu.pe",
      password: "password123",
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (global.fetch as unknown as ReturnType<typeof vi.fn>)
      .mock.calls[0];
    expect(url).toContain("/auth/login");
    expect(options.credentials).toBe("include");
    expect(options.method).toBe("POST");
    expect(result.user.email).toBe("estudiante@unsch.edu.pe");
  });

  it("authApi.login lanza ApiError con mensaje genérico en 401", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        message: "Correo electrónico o contraseña incorrectos",
        code: "INVALID_CREDENTIALS",
      }),
    } as unknown as Response);

    await expect(
      authApi.login({
        email: "noexiste@unsch.edu.pe",
        password: "wrong",
      }),
    ).rejects.toThrow("Correo electrónico o contraseña incorrectos");
  });

  it("authApi.getMe retorna null ante error 401 (sin sesión activa)", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ message: "Sesión no válida o expirada" }),
    } as unknown as Response);

    const user = await authApi.getMe();
    expect(user).toBeNull();
  });

  it("authApi.logout envía petición POST sin lanzar error", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ success: true }),
    } as unknown as Response);

    await expect(authApi.logout()).resolves.toBeUndefined();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (global.fetch as unknown as ReturnType<typeof vi.fn>)
      .mock.calls[0];
    expect(url).toContain("/auth/logout");
    expect(options.credentials).toBe("include");
  });

  it("authApi.forgotPassword envía email y retorna respuesta genérica anti-enumeración (CM-IDN-008 / RF-AUTH-04/CA-01)", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        success: true,
        message: "Si la cuenta existe y está activa, recibirás un correo.",
      }),
    } as unknown as Response);

    const res = await authApi.forgotPassword({
      email: "estudiante@unsch.edu.pe",
    });
    expect(res.success).toBe(true);
    expect(res.message).toContain("Si la cuenta existe");

    const [url, options] = (global.fetch as unknown as ReturnType<typeof vi.fn>)
      .mock.calls[0];
    expect(url).toContain("/auth/forgot-password");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      email: "estudiante@unsch.edu.pe",
    });
  });

  it("authApi.resetPassword envía token y nueva contraseña (CM-IDN-008 / RF-AUTH-04/CA-03)", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        success: true,
        message: "Tu contraseña ha sido restablecida exitosamente.",
      }),
    } as unknown as Response);

    const res = await authApi.resetPassword({
      token: "raw-token-123456",
      newPassword: "NuevaPassword2026#",
    });
    expect(res.success).toBe(true);
    expect(res.message).toContain("restablecida");

    const [url, options] = (global.fetch as unknown as ReturnType<typeof vi.fn>)
      .mock.calls[0];
    expect(url).toContain("/auth/reset-password");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      token: "raw-token-123456",
      newPassword: "NuevaPassword2026#",
    });
  });

  it("authApi.resetPassword captura error canónico EXPIRED_RESET_TOKEN de respuesta JSON anidada", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        error: {
          code: "EXPIRED_RESET_TOKEN",
          message: "El enlace de restablecimiento ha expirado.",
        },
      }),
    } as unknown as Response);

    await expect(
      authApi.resetPassword({
        token: "token-vencido",
        newPassword: "ValidaPassword2026#",
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "EXPIRED_RESET_TOKEN",
      message: "El enlace de restablecimiento ha expirado.",
    });
  });

  it("consentsApi.getCurrent solicita /consents/current y desenvuelve data", async () => {
    const mockData = [
      {
        code: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
        title: "Privacidad General",
        accepted: false,
      },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ data: mockData }),
    } as unknown as Response);

    const result = await consentsApi.getCurrent();
    expect(result).toEqual(mockData);

    const [url, options] = (global.fetch as unknown as ReturnType<typeof vi.fn>)
      .mock.calls[0];
    expect(url).toContain("/consents/current");
    expect(options.method).toBe("GET");
  });

  it("consentsApi.getMe solicita /consents/me y desenvuelve data", async () => {
    const mockSummary = {
      generalAccepted: true,
      llmAccepted: false,
      qrSharingAccepted: false,
      consents: [],
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ data: mockSummary }),
    } as unknown as Response);

    const result = await consentsApi.getMe();
    expect(result).toEqual(mockSummary);
  });

  it("consentsApi.accept envía POST a /consents/accept con payload de consentimiento", async () => {
    const mockResponse = {
      consentCode: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
      status: "ACCEPTED",
      acceptedAt: "2026-10-06T23:00:00.000Z",
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ data: mockResponse }),
    } as unknown as Response);

    const result = await consentsApi.accept({
      consentCode: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
    });
    expect(result).toEqual(mockResponse);

    const [url, options] = (global.fetch as unknown as ReturnType<typeof vi.fn>)
      .mock.calls[0];
    expect(url).toContain("/consents/accept");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      consentCode: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
    });
  });
});
