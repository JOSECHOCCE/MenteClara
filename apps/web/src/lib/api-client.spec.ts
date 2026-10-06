import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { authApi } from "./api-client";
import { UserRole, AccountStatus } from "@campusmente/contracts";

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
    const [url, options] = (global.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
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
      json: async () => ({ message: "Correo electrónico o contraseña incorrectos", code: "INVALID_CREDENTIALS" }),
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
    const [url, options] = (global.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toContain("/auth/logout");
    expect(options.credentials).toBe("include");
  });
});
