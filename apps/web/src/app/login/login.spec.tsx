import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import React from "react";
import LoginPage from "./page";
import * as authContext from "@/lib/auth-context";
import { UserRole, AccountStatus } from "@campusmente/contracts";
import type { AuthenticatedUser } from "@campusmente/contracts";
import { ApiError, authApi } from "@/lib/api-client";

const noPending = { available: false, needsLogin: false, ready: false };
const needsLogin = { available: true, needsLogin: true, ready: false };
const readyToLink = { available: true, needsLogin: false, ready: true };
const testUser: AuthenticatedUser = {
  id: "u-1",
  email: "alumno@unsch.edu.pe",
  roles: [UserRole.STUDENT],
  status: AccountStatus.ACTIVE,
  fullName: "Usuario de prueba",
};
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

describe("LoginPage (CM-IDN-004 / RF-AUTH-03 / RNF-SEC-05)", () => {
  const mockLogin = vi.fn();
  const mockRefresh = vi.fn();
  const mockFetch = vi.fn<typeof fetch>();
  let capability: boolean;
  let pending: typeof noPending;
  let confirmResponse: Response;

  afterEach(() => vi.unstubAllGlobals());

  const enterCredentials = (email = "alumno@unsch.edu.pe") => {
    fireEvent.change(screen.getByLabelText(/^correo electrónico$/i), {
      target: { value: email },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña$/i), {
      target: { value: "Password123!" },
    });
  };

  beforeEach(() => {
    mockLogin.mockReset();
    mockRefresh.mockReset().mockResolvedValue(testUser);
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/login");
    capability = false;
    pending = noPending;
    confirmResponse = jsonResponse({ success: true });
    mockFetch.mockReset().mockImplementation(async (url) => {
      if (url === "/api/auth/google/capability")
        return jsonResponse({ available: capability });
      if (url === "/api/auth/google/link/status") return jsonResponse(pending);
      if (url === "/api/security/csrf")
        return jsonResponse({ success: true, csrfToken: "c".repeat(64) });
      if (url === "/api/auth/google/link/confirm") return confirmResponse;
      throw new Error("Unexpected request");
    });
    vi.stubGlobal("fetch", mockFetch);
    vi.spyOn(authContext, "useAuth").mockReturnValue({
      user: null,
      isLoading: false,
      error: null,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: mockRefresh,
    });
  });

  it("renderiza el acceso institucional, assets locales y enlaces existentes", async () => {
    render(<LoginPage />);

    expect(
      screen.getByRole("heading", { name: "Acceso institucional" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ingresa con tu correo y contraseña."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Tu vida universitaria, conectada.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "CampusMente · Universidad Nacional de San Cristóbal de Huamanga",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^correo electrónico$/i)).toHaveAttribute(
      "autocomplete",
      "username",
    );
    expect(screen.getByLabelText(/^contraseña$/i)).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
    expect(screen.getByRole("button", { name: "Ingresar" })).toBeEnabled();
    expect(
      screen.getByRole("link", { name: /¿olvidaste tu contraseña\?/i }),
    ).toHaveAttribute("href", "/forgot-password");
    expect(screen.getByRole("link", { name: "Crear cuenta" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(
      screen.queryByRole("link", { name: "Línea 113, opción 5" }),
    ).not.toBeInTheDocument();

    const panel = screen.getByRole("region", { name: "Acceso al portal" });
    expect(panel).toHaveClass("lg:max-w-[480px]", "px-10", "py-8");
    expect(panel.firstElementChild).not.toHaveClass("max-w-[370px]");
    expect(screen.getByRole("main")).toHaveClass("h-dvh", "w-full");
    expect(
      screen.getByRole("region", { name: "Vida universitaria conectada" }),
    ).toHaveClass("flex-1", "min-w-0");

    const crest = screen.getByRole("img", {
      name: /^escudo de la universidad/i,
    });
    expect(crest.getAttribute("src")).toContain(
      encodeURIComponent("/unsch-escudo.png"),
    );
    expect(crest).toHaveAttribute("width", "58");
    expect(crest).toHaveAttribute("height", "78");
    const campus = screen.getByRole("img", {
      name: /^estudiantes en el claustro/i,
    });
    expect(campus.getAttribute("src")).toContain(
      encodeURIComponent("/login-campus.jpg"),
    );
    expect(campus).toHaveAttribute("sizes", "68vw");
    await screen.findByText(/El acceso con Google no está disponible/);
  });

  it("mantiene Google deshabilitado mientras carga y cuando no está disponible", async () => {
    const start = vi.spyOn(authApi, "startGoogle").mockImplementation(() => {});
    render(<LoginPage />);
    const google = screen.getByRole("button", { name: "Continuar con Google" });
    expect(google).toBeDisabled();
    expect(google).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(google);
    await screen.findByText(/El acceso con Google no está disponible/);
    expect(google).toBeDisabled();
    fireEvent.click(google);
    expect(start).not.toHaveBeenCalled();
    expect(screen.queryByText(/Próximamente/)).not.toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    start.mockRestore();
  });

  it("habilita Google solo después de capability y usa navegación completa al endpoint fijo", async () => {
    capability = true;
    window.history.replaceState(
      {},
      "",
      "/login?returnTo=https://untrusted.test",
    );
    const start = vi.spyOn(authApi, "startGoogle").mockImplementation(() => {});
    render(<LoginPage />);
    const google = screen.getByRole("button", { name: "Continuar con Google" });
    expect(google).toBeDisabled();
    await waitFor(() => expect(google).toBeEnabled());
    fireEvent.click(google);
    expect(start).toHaveBeenCalledOnce();
    expect(mockFetch).not.toHaveBeenCalledWith(
      "/api/auth/google/start",
      expect.anything(),
    );
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockLogin).not.toHaveBeenCalled();
    start.mockRestore();
  });

  it("startGoogle utiliza location.assign a la ruta fija sin fetch", () => {
    const assign = vi.fn();
    vi.stubGlobal("window", {
      location: { assign, search: "?returnTo=https://untrusted.test" },
    });
    authApi.startGoogle();
    expect(assign).toHaveBeenCalledWith("/api/auth/google/start");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("falla cerrado ante error de red", async () => {
    mockFetch.mockRejectedValue(new Error("private provider detail"));
    render(<LoginPage />);
    await screen.findByText(/El acceso con Google no está disponible/);
    expect(
      screen.getByRole("button", { name: "Continuar con Google" }),
    ).toBeDisabled();
    expect(
      screen.queryByText("private provider detail"),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ingresar" })).toBeEnabled();
  });

  it("rechaza capability no booleana sin habilitar Google", async () => {
    const defaultFetch = mockFetch.getMockImplementation()!;
    mockFetch.mockImplementation(async (url, options) =>
      url === "/api/auth/google/capability"
        ? jsonResponse({ available: "true" })
        : defaultFetch(url, options),
    );
    render(<LoginPage />);
    await screen.findByText(/El acceso con Google no está disponible/);
    expect(
      screen.getByRole("button", { name: "Continuar con Google" }),
    ).toBeDisabled();
  });

  it("mantiene Google cerrado mientras capability sigue pendiente", async () => {
    let resolveCapability!: (response: Response) => void;
    const defaultFetch = mockFetch.getMockImplementation()!;
    mockFetch.mockImplementation(async (url, options) =>
      url === "/api/auth/google/capability"
        ? new Promise<Response>((resolve) => {
            resolveCapability = resolve;
          })
        : defaultFetch(url, options),
    );
    render(<LoginPage />);
    await act(async () => {});
    expect(
      screen.getByRole("button", { name: "Continuar con Google" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Verificando disponibilidad de Google…"),
    ).toBeInTheDocument();
    await act(async () => resolveCapability(jsonResponse({ available: true })));
    expect(
      screen.getByRole("button", { name: "Continuar con Google" }),
    ).toBeEnabled();
  });

  it("aborta consultas al desmontarse y no navega por resultados tardíos", async () => {
    let resolve!: (response: Response) => void;
    mockFetch.mockImplementation(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    );
    const { unmount } = render(<LoginPage />);
    const signals = mockFetch.mock.calls.map(([, options]) => options?.signal);
    unmount();
    expect(signals.every((signal) => signal?.aborted)).toBe(true);
    await act(async () => resolve(jsonResponse(readyToLink)));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("muestra error genérico del callback sin códigos, tokens ni returnTo", async () => {
    window.history.replaceState(
      {},
      "",
      "/login?google=error&code=private-code&returnTo=https://untrusted.test",
    );
    render(<LoginPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo completar el acceso con Google",
    );
    expect(
      screen.queryByText(/private-code|untrusted/),
    ).not.toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("retiene login pendiente, reconsulta estado y exige contraseña fresca sin vincular en silencio", async () => {
    window.history.replaceState({}, "", "/login?google=link-required");
    pending = needsLogin;
    mockLogin.mockImplementation(async () => {
      pending = readyToLink;
      return testUser;
    });
    render(<LoginPage />);
    await screen.findByText(/Ingresa con tu cuenta existente/);
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    const confirmation = await screen.findByLabelText("Confirma tu contraseña");
    expect(confirmation).toHaveValue("");
    await waitFor(() => {
      expect(confirmation).toBeEnabled();
      expect(confirmation).toHaveFocus();
    });
    expect(screen.getByLabelText(/^contraseña$/i)).toHaveValue("");
    expect(mockPush).not.toHaveBeenCalled();
    expect(
      mockFetch.mock.calls.filter(
        ([url]) => url === "/api/auth/google/link/status",
      ),
    ).toHaveLength(2);
    expect(
      mockFetch.mock.calls.some(
        ([url]) =>
          url === "/api/security/csrf" ||
          url === "/api/auth/google/link/confirm",
      ),
    ).toBe(false);
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar vinculación con Google" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ingresa nuevamente tu contraseña",
    );
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Continuar sin vincular Google" }),
    );
    expect(mockPush).toHaveBeenCalledWith("/dashboard/student");
  });

  it("enfoca la confirmación cuando termina el login si ready llegó mientras el campo estaba deshabilitado", async () => {
    let resolveStatus!: (response: Response) => void;
    let resolveLogin!: (user: AuthenticatedUser) => void;
    const defaultFetch = mockFetch.getMockImplementation()!;
    mockFetch.mockImplementation(async (url, options) =>
      url === "/api/auth/google/link/status"
        ? new Promise<Response>((resolve) => {
            resolveStatus = resolve;
          })
        : defaultFetch(url, options),
    );
    mockLogin.mockReturnValue(
      new Promise<AuthenticatedUser>((resolve) => {
        resolveLogin = resolve;
      }),
    );
    render(<LoginPage />);
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    await act(async () => resolveStatus(jsonResponse(readyToLink)));
    const confirmation = screen.getByLabelText("Confirma tu contraseña");
    expect(confirmation).toBeDisabled();
    expect(confirmation).not.toHaveFocus();
    pending = readyToLink;
    mockFetch.mockImplementation(defaultFetch);
    await act(async () => resolveLogin(testUser));
    await waitFor(() => {
      expect(confirmation).toBeEnabled();
      expect(confirmation).toHaveFocus();
    });
    expect(confirmation).toHaveValue("");
    expect(mockPush).not.toHaveBeenCalled();
    expect(
      mockFetch.mock.calls.some(
        ([url]) => url === "/api/auth/google/link/confirm",
      ),
    ).toBe(false);
  });

  it.each([
    [UserRole.STUDENT, "/dashboard/student"],
    [UserRole.PSYCHOLOGIST, "/dashboard/psychologist"],
    [UserRole.ADMIN, "/dashboard/admin"],
  ])(
    "confirma explícitamente con CSRF y sesión actual para %s",
    async (role, destination) => {
      pending = readyToLink;
      mockRefresh.mockResolvedValue({ ...testUser, roles: [role] });
      render(<LoginPage />);
      const password = await screen.findByLabelText("Confirma tu contraseña");
      await waitFor(() => {
        expect(password).toBeEnabled();
        expect(password).toHaveFocus();
      });
      expect(
        mockFetch.mock.calls.some(([url]) => url === "/api/security/csrf"),
      ).toBe(false);
      fireEvent.change(password, { target: { value: "FreshPassword456!" } });
      fireEvent.click(
        screen.getByRole("button", {
          name: "Confirmar vinculación con Google",
        }),
      );
      expect(
        screen.getByRole("button", { name: "Vinculando…" }),
      ).toBeDisabled();
      expect(password).toBeDisabled();
      expect(screen.getByRole("button", { name: "Ingresar" })).toBeDisabled();
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith(destination));
      expect(mockRefresh).toHaveBeenCalledOnce();
      expect(mockLogin).not.toHaveBeenCalled();
      const bootstrap = mockFetch.mock.calls.find(
        ([url]) => url === "/api/security/csrf",
      )!;
      expect(bootstrap[1]).toMatchObject({
        credentials: "include",
        cache: "no-store",
      });
      const confirm = mockFetch.mock.calls.find(
        ([url]) => url === "/api/auth/google/link/confirm",
      )!;
      expect(confirm[1]).toMatchObject({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ password: "FreshPassword456!" }),
      });
      expect(new Headers(confirm[1]?.headers).get("x-csrf-token")).toBe(
        "c".repeat(64),
      );
      expect(mockFetch.mock.calls.indexOf(bootstrap)).toBeLessThan(
        mockFetch.mock.calls.indexOf(confirm),
      );
      expect(
        screen.queryByLabelText("Confirma tu contraseña"),
      ).not.toBeInTheDocument();
    },
  );

  it.each(["wrong-password", "expired"])(
    "sanitiza %s sin impedir acceso por contraseña",
    async (failure) => {
      pending = readyToLink;
      confirmResponse = jsonResponse(
        { message: "private identity details" },
        401,
      );
      render(<LoginPage />);
      const password = await screen.findByLabelText("Confirma tu contraseña");
      if (failure === "expired") pending = noPending;
      fireEvent.change(password, { target: { value: "WrongPassword!" } });
      fireEvent.click(
        screen.getByRole("button", {
          name: "Confirmar vinculación con Google",
        }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudo vincular Google",
      );
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Ingresar" })).toBeEnabled(),
      );
      expect(
        screen.queryByText("private identity details"),
      ).not.toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();
      if (failure === "wrong-password") expect(password).toHaveValue("");
      else
        expect(
          screen.queryByLabelText("Confirma tu contraseña"),
        ).not.toBeInTheDocument();
    },
  );

  it.each(["network", "malformed"])(
    "no envía confirmación cuando bootstrap CSRF falla: %s",
    async (failure) => {
      pending = readyToLink;
      const defaultFetch = mockFetch.getMockImplementation()!;
      mockFetch.mockImplementation(async (url, options) => {
        if (url === "/api/security/csrf") {
          if (failure === "network") throw new Error("private CSRF error");
          return jsonResponse({ success: true });
        }
        return defaultFetch(url, options);
      });
      render(<LoginPage />);
      fireEvent.change(await screen.findByLabelText("Confirma tu contraseña"), {
        target: { value: "FreshPassword!" },
      });
      fireEvent.click(
        screen.getByRole("button", {
          name: "Confirmar vinculación con Google",
        }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudo vincular Google",
      );
      expect(
        mockFetch.mock.calls.some(
          ([url]) => url === "/api/auth/google/link/confirm",
        ),
      ).toBe(false);
      expect(mockPush).not.toHaveBeenCalled();
    },
  );

  it("no confirma ni navega cuando CSRF resuelve después de desmontarse", async () => {
    pending = readyToLink;
    let resolveCsrf!: (response: Response) => void;
    const defaultFetch = mockFetch.getMockImplementation()!;
    mockFetch.mockImplementation(async (url, options) =>
      url === "/api/security/csrf"
        ? new Promise<Response>((resolve) => {
            resolveCsrf = resolve;
          })
        : defaultFetch(url, options),
    );
    const { unmount } = render(<LoginPage />);
    fireEvent.change(await screen.findByLabelText("Confirma tu contraseña"), {
      target: { value: "FreshPassword!" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar vinculación con Google" }),
    );
    unmount();
    await act(async () =>
      resolveCsrf(jsonResponse({ success: true, csrfToken: "c".repeat(64) })),
    );
    expect(
      mockFetch.mock.calls.some(
        ([url]) => url === "/api/auth/google/link/confirm",
      ),
    ).toBe(false);
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("no usa una sesión inexistente después de confirmar", async () => {
    pending = readyToLink;
    mockRefresh.mockResolvedValue(null);
    render(<LoginPage />);
    fireEvent.change(await screen.findByLabelText("Confirma tu contraseña"), {
      target: { value: "FreshPassword!" },
    });
    pending = noPending;
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar vinculación con Google" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo vincular Google",
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it.each(["expired", "network", "malformed"])(
    "falla cerrado en consulta inicial pendiente: %s",
    async (failure) => {
      window.history.replaceState({}, "", "/login?google=link-required");
      const defaultFetch = mockFetch.getMockImplementation()!;
      mockFetch.mockImplementation(async (url, options) => {
        if (url === "/api/auth/google/link/status") {
          if (failure === "network") throw new Error("private status error");
          return jsonResponse(
            failure === "expired"
              ? noPending
              : { available: true, ready: true },
          );
        }
        return defaultFetch(url, options);
      });
      mockLogin.mockResolvedValue(testUser);
      render(<LoginPage />);
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No se pudo vincular Google",
      );
      expect(
        screen.queryByLabelText("Confirma tu contraseña"),
      ).not.toBeInTheDocument();
      enterCredentials();
      fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Continuar sin vincular Google" }),
        ).toBeEnabled(),
      );
      expect(mockPush).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Ingresar" })).toBeEnabled();
    },
  );

  it("no redirige prematuramente si la reconsulta pendiente falla después de login", async () => {
    window.history.replaceState({}, "", "/login?google=link-required");
    pending = needsLogin;
    mockLogin.mockImplementation(async () => {
      mockFetch.mockRejectedValue(new Error("private status detail"));
      return testUser;
    });
    render(<LoginPage />);
    await screen.findByText(/Ingresa con tu cuenta existente/);
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo vincular Google",
    );
    expect(mockPush).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Continuar sin vincular Google" }),
    ).toBeEnabled();
  });

  it("muestra y oculta la contraseña sin alterar su valor", async () => {
    render(<LoginPage />);
    enterCredentials();
    const password = screen.getByLabelText(/^contraseña$/i);

    expect(password).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(password).toHaveAttribute("type", "text");
    expect(password).toHaveValue("Password123!");
    expect(
      screen.getByRole("button", { name: "Ocultar contraseña" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveValue("Password123!");
    expect(mockLogin).not.toHaveBeenCalled();
    await screen.findByText(/El acceso con Google no está disponible/);
  });

  it("valida campos vacíos y anuncia el error sin enviar credenciales", async () => {
    render(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Por favor, ingresa tu correo electrónico y contraseña.",
    );
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it("muestra mensaje genérico anti-enumeración ante HTTP 401", async () => {
    mockLogin.mockRejectedValue(
      new ApiError("Account does not exist", 401, "INVALID_CREDENTIALS"),
    );
    render(<LoginPage />);
    enterCredentials("inexistente@unsch.edu.pe");
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Correo electrónico o contraseña incorrectos",
    );
    expect(
      screen.queryByText("Account does not exist"),
    ).not.toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("muestra alerta de cuenta suspendida ante HTTP 403", async () => {
    mockLogin.mockRejectedValue(
      new ApiError(
        "Tu cuenta se encuentra suspendida.",
        403,
        "ACCOUNT_SUSPENDED",
      ),
    );
    render(<LoginPage />);
    enterCredentials("suspendido@unsch.edu.pe");
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tu cuenta se encuentra suspendida. Contacta a la Dirección de Bienestar Universitario.",
    );
    expect(screen.getByText("Acceso Restringido")).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("bloquea los controles mientras espera el login real y los restaura al fallar", async () => {
    let rejectLogin!: (reason: Error) => void;
    mockLogin.mockReturnValue(
      new Promise<AuthenticatedUser>((_, reject) => {
        rejectLogin = reject;
      }),
    );
    render(<LoginPage />);
    enterCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(screen.getByRole("form")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Ingresando…" })).toBeDisabled();
    expect(screen.getByLabelText(/^correo electrónico$/i)).toBeDisabled();
    expect(screen.getByLabelText(/^contraseña$/i)).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Mostrar contraseña" }),
    ).toBeDisabled();
    expect(mockPush).not.toHaveBeenCalled();

    rejectLogin(new Error("Error de conexión"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error de conexión",
    );
    expect(screen.getByRole("button", { name: "Ingresar" })).toBeEnabled();
    expect(screen.getByRole("form")).toHaveAttribute("aria-busy", "false");
  });

  it.each([
    [UserRole.STUDENT, "/dashboard/student"],
    [UserRole.PSYCHOLOGIST, "/dashboard/psychologist"],
    [UserRole.ADMIN, "/dashboard/admin"],
  ])(
    "redirige el rol %s a %s conservando credenciales normalizadas",
    async (role, destination) => {
      mockLogin.mockResolvedValue({
        id: "u-1",
        email: "alumno@unsch.edu.pe",
        roles: [role],
        status: AccountStatus.ACTIVE,
        fullName: "Usuario de prueba",
      });
      render(<LoginPage />);
      enterCredentials("  alumno@unsch.edu.pe  ");
      fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));

      await waitFor(() => expect(mockPush).toHaveBeenCalledWith(destination));
      expect(mockLogin).toHaveBeenCalledWith({
        email: "alumno@unsch.edu.pe",
        password: "Password123!",
      });
    },
  );
});
