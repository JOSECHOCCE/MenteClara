import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import ConsentPage from "./page";
import { consentsApi } from "@/lib/api-client";
import { ConsentCode } from "@campusmente/contracts";

// Mock de next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

// Mock de auth-context
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: {
      id: "u-student-01",
      email: "estudiante@unsch.edu.pe",
      fullName: "Estudiante Consentimiento UNSCH",
      roles: ["STUDENT"],
    },
  }),
}));

// Mock de consentsApi
vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<any>("@/lib/api-client");
  return {
    ...actual,
    consentsApi: {
      getCurrent: vi.fn(),
      getMe: vi.fn(),
      accept: vi.fn(),
    },
  };
});

describe("ConsentPage Frontend (CM-IDN-010 / RF-AUTH-06, RF-LLM-01, RNF-PRI-10, HU-AUTH-04)", () => {
  const mockInitialConsents = [
    {
      code: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
      title: "Privacidad General y Tratamiento de Datos de Salud",
      description: "Almacenamiento seguro de evaluaciones PHQ-9 y GAD-7.",
      contentMarkdown: "Tus respuestas son estrictamente confidenciales.",
      requiredFor: ["EVALUATION"],
      accepted: false,
      acceptedAt: null,
    },
    {
      code: ConsentCode.LLM_LIMITS,
      version: "1.0",
      title: "Límites del Asistente Virtual / Copiloto de Orientación",
      description: "El asistente no prescribe medicamentos ni diagnostica.",
      contentMarkdown: "Tus conversaciones no se comparten con terceros por defecto.",
      requiredFor: ["LLM_ORIENTATION"],
      accepted: false,
      acceptedAt: null,
    },
    {
      code: ConsentCode.QR_SHARING,
      version: "1.0",
      title: "Ficha Resumen y Pase QR de Derivación Voluntaria",
      description: "Generación de ficha cifrada para atención presencial.",
      contentMarkdown: "Tú decides si muestras el QR al profesional.",
      requiredFor: ["QR_GENERATION"],
      accepted: false,
      acceptedAt: null,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(consentsApi.getCurrent).mockResolvedValue(mockInitialConsents);
  });

  it("renderiza encabezado institucional, aviso de crisis con Línea 113 y las 3 tarjetas de consentimiento", async () => {
    render(<ConsentPage />);

    expect(
      screen.getByRole("heading", {
        name: /consentimiento informado y límites del sistema/i,
      }),
    ).toBeInTheDocument();

    // Banner ético de crisis (RNF-EXP-03 / RF-LLM-01)
    expect(screen.getByText(/línea 113 opción 5/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /llamar a la línea 113/i }),
    ).toHaveAttribute("href", "tel:113");

    // Tarjetas presentes
    expect(
      await screen.findByText(/privacidad general y tratamiento de datos de salud/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/límites del asistente virtual \/ copiloto de orientación/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/ficha resumen y pase qr de derivación voluntaria/i),
    ).toBeInTheDocument();
  });

  it("garantiza que las casillas de consentimiento inician deseleccionadas por defecto (RNF-PRI-10/CA-01)", async () => {
    render(<ConsentPage />);

    const checkboxes = (await screen.findAllByRole("checkbox")) as HTMLInputElement[];
    expect(checkboxes).toHaveLength(3);

    for (const checkbox of checkboxes) {
      expect(checkbox.checked).toBe(false);
    }
  });

  it("muestra aviso explicativo si el usuario intenta enviar sin seleccionar ninguna casilla", async () => {
    render(<ConsentPage />);

    const submitBtn = await screen.findByRole("button", {
      name: /aceptar y habilitar seleccionados/i,
    });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/no has seleccionado ninguna casilla/i),
    ).toBeInTheDocument();
    expect(consentsApi.accept).not.toHaveBeenCalled();
  });

  it("permite seleccionar una casilla específica y registra la aceptación llamando a consentsApi.accept", async () => {
    vi.mocked(consentsApi.accept).mockResolvedValue({
      consentCode: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
      status: "ACCEPTED",
      acceptedAt: new Date(),
    });

    render(<ConsentPage />);

    const privacyCheckbox = await screen.findByRole("checkbox", {
      name: /privacidad general y tratamiento de datos de salud/i,
    });
    fireEvent.click(privacyCheckbox);
    expect(privacyCheckbox).toBeChecked();

    const submitBtn = screen.getByRole("button", {
      name: /aceptar y habilitar seleccionados/i,
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(consentsApi.accept).toHaveBeenCalledWith({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
      });
    });

    expect(
      await screen.findByText(/tus consentimientos han sido registrados exitosamente/i),
    ).toBeInTheDocument();
  });

  it("permite usar 'Marcar todos los pendientes' para seleccionar todas las casillas", async () => {
    render(<ConsentPage />);

    const markAllBtn = await screen.findByRole("button", {
      name: /marcar todos los pendientes/i,
    });
    fireEvent.click(markAllBtn);

    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    for (const checkbox of checkboxes) {
      expect(checkbox.checked).toBe(true);
    }
  });

  it("ofrece enlace visible para continuar a recursos abiertos sin aceptar consentimientos sensibles", async () => {
    render(<ConsentPage />);

    const openResourcesLink = await screen.findByRole("link", {
      name: /continuar a recursos abiertos sin aceptar/i,
    });
    expect(openResourcesLink).toBeInTheDocument();
    expect(openResourcesLink).toHaveAttribute("href", "/dashboard/student");
  });

  it("muestra el badge '✓ Aceptado' y deshabilita la casilla cuando el consentimiento ya fue otorgado", async () => {
    vi.mocked(consentsApi.getCurrent).mockResolvedValue([
      {
        ...mockInitialConsents[0],
        accepted: true,
        acceptedAt: new Date(),
      },
      mockInitialConsents[1],
      mockInitialConsents[2],
    ]);

    render(<ConsentPage />);

    expect(await screen.findByText("✓ Aceptado")).toBeInTheDocument();

    const privacyCheckbox = screen.getByRole("checkbox", {
      name: /privacidad general y tratamiento de datos de salud/i,
    }) as HTMLInputElement;

    expect(privacyCheckbox.disabled).toBe(true);
    expect(privacyCheckbox.checked).toBe(true);
  });
});
