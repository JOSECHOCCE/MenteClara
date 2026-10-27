import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import RegisterPage from "./page";
import { authApi, ApiError } from "@/lib/api-client";
import { UserRole, AccountStatus } from "@campusmente/contracts";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe("RegisterPage (CampusMente UNSCH — Acceso Institucional Editorial)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authApi, "googleCapability").mockResolvedValue({
      available: true,
    });
  });

  it("renderiza encabezado institucional, campos de registro, botón y acceso con Google", async () => {
    render(<RegisterPage />);

    expect(
      screen.getByRole("heading", { name: /^crear cuenta$/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/nombre completo/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/correo electrónico/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^contraseña/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirmar contraseña/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /crear cuenta/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /inicia sesión/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /registrarse con google/i }),
      ).toBeEnabled();
      expect(
        screen.getByText(/solo con tu correo institucional @unsch\.edu\.pe/i),
      ).toBeInTheDocument();
    });
  });

  it("invoca Google sin enviar el formulario de contraseña", async () => {
    const startGoogleSpy = vi
      .spyOn(authApi, "startGoogle")
      .mockImplementation(() => {});
    const registerSpy = vi.spyOn(authApi, "register");

    render(<RegisterPage />);

    const googleBtn = screen.getByRole("button", {
      name: /registrarse con google/i,
    });
    await waitFor(() => expect(googleBtn).toBeEnabled());
    fireEvent.click(googleBtn);

    expect(startGoogleSpy).toHaveBeenCalledTimes(1);
    expect(registerSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("deshabilita el botón de Google cuando la capacidad no está disponible", async () => {
    vi.spyOn(authApi, "googleCapability").mockResolvedValue({
      available: false,
    });

    render(<RegisterPage />);

    const googleBtn = screen.getByRole("button", {
      name: /registrarse con google/i,
    });
    expect(googleBtn).toBeDisabled();
    expect(
      await screen.findByText(/el acceso con google no está disponible/i),
    ).toBeInTheDocument();
  });

  it("mantiene el diseño aprobado y un solo Google debajo y fuera del formulario", async () => {
    const { container } = render(<RegisterPage />);
    const panel = screen.getByRole("region", {
      name: "Registro institucional CampusMente",
    });
    expect(panel).toHaveClass("lg:max-w-[480px]", "px-10", "py-8");
    expect(panel.firstElementChild).toHaveClass("my-auto", "w-full", "py-2");
    expect(panel.firstElementChild).not.toHaveClass("max-w-[370px]");
    expect(screen.getByRole("main")).toHaveClass("h-dvh", "w-full");
    expect(
      screen.getByRole("region", { name: "Vida universitaria conectada" }),
    ).toHaveClass("flex-1", "min-w-0");
    const submit = screen.getByRole("button", { name: /^crear cuenta$/i });
    const googleButtons = screen.getAllByRole("button", {
      name: /^registrarse con google$/i,
    });
    expect(googleButtons).toHaveLength(1);
    const google = googleButtons[0];
    expect(google).toHaveAttribute("type", "button");
    expect(google.closest("form")).toBeNull();
    expect(
      submit.compareDocumentPosition(google) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const divider = screen.getByText("o regístrate con Google");
    expect(
      submit.compareDocumentPosition(divider) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      divider.compareDocumentPosition(google) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      Array.from(container.querySelectorAll("form input")).map(
        (input) => input.id,
      ),
    ).toEqual(["fullName", "email", "password", "confirmPassword"]);
    expect(
      screen.getByText("Da el primer paso y únete a CampusMente."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Un nuevo comienzo, acompañado." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Un espacio para cuidar de ti y vivir tu etapa universitaria con confianza.",
      ),
    ).toBeInTheDocument();
    const hero = screen.getByAltText(
      "Estudiantes universitarios conversando en el sendero ajardinado del campus al atardecer",
    );
    expect(hero.getAttribute("src")).toContain("register-campus.jpg");
    expect(container.querySelector("footer")).toBeNull();
    await waitFor(() => expect(google).toBeEnabled());
  });

  it("mantiene Google cerrado cuando falla la consulta de capacidad", async () => {
    vi.spyOn(authApi, "googleCapability").mockRejectedValue(
      new Error("Unavailable"),
    );
    const startGoogleSpy = vi
      .spyOn(authApi, "startGoogle")
      .mockImplementation(() => {});
    render(<RegisterPage />);
    const google = screen.getByRole("button", {
      name: /registrarse con google/i,
    });
    expect(google).toBeDisabled();
    await screen.findByText(/el acceso con google no está disponible/i);
    fireEvent.click(google);
    expect(startGoogleSpy).not.toHaveBeenCalled();
  });

  it("bloquea Google mientras el registro está en curso", async () => {
    let rejectRegistration!: (error: Error) => void;
    vi.spyOn(authApi, "register").mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectRegistration = reject;
        }),
    );
    const startGoogleSpy = vi
      .spyOn(authApi, "startGoogle")
      .mockImplementation(() => {});
    render(<RegisterPage />);
    const google = screen.getByRole("button", {
      name: /registrarse con google/i,
    });
    await waitFor(() => expect(google).toBeEnabled());
    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Nuevo Alumno" },
    });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: "nuevo@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^crear cuenta$/i }));
    expect(google).toBeDisabled();
    fireEvent.click(google);
    expect(startGoogleSpy).not.toHaveBeenCalled();
    rejectRegistration(new Error("Registro no completado"));
    await screen.findByRole("alert");
    await waitFor(() => expect(google).toBeEnabled());
  });

  it("valida nombre con menos de 3 caracteres", async () => {
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Al" },
    });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: "valido@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

    expect(
      await screen.findByText(
        /el nombre completo debe tener al menos 3 caracteres/i,
      ),
    ).toBeInTheDocument();
  });

  it("valida contraseña con menos de 8 caracteres", async () => {
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Estudiante Valido" },
    });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: "valido@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "corta" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "corta" },
    });

    fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

    expect(
      await screen.findByText(
        /la contraseña debe tener al menos 8 caracteres/i,
      ),
    ).toBeInTheDocument();
  });

  it("valida discrepancia entre contraseña y confirmación", async () => {
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Estudiante Valido" },
    });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: "valido@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "PasswordDiferente!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

    expect(
      await screen.findByText(/las contraseñas no coinciden/i),
    ).toBeInTheDocument();
  });

  it("muestra error accesible ante duplicado de correo HTTP 409", async () => {
    vi.spyOn(authApi, "register").mockRejectedValue(
      new ApiError(
        "El correo electrónico ya se encuentra registrado.",
        409,
        "USER_ALREADY_EXISTS",
      ),
    );

    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Carlos Morales" },
    });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: "ya.existe@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

    expect(
      await screen.findByText(
        /el correo electrónico ya se encuentra registrado\. intenta iniciar sesión/i,
      ),
    ).toBeInTheDocument();
  });

  it("muestra alerta de éxito ante registro completado", async () => {
    vi.spyOn(authApi, "register").mockResolvedValue({
      success: true,
      user: {
        id: "u-99",
        email: "nuevo@example.com",
        roles: [UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
        fullName: "Nuevo Alumno",
      },
      message: "Usuario registrado con éxito",
    });

    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Nuevo Alumno" },
    });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: "nuevo@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /crear cuenta/i }));

    expect(
      await screen.findByText(
        /¡cuenta creada exitosamente! redirigiendo al inicio de sesión\.\.\./i,
      ),
    ).toBeInTheDocument();
    expect(authApi.register).toHaveBeenCalledWith({
      fullName: "Nuevo Alumno",
      email: "nuevo@example.com",
      password: "Password123!",
    });
  });
});
