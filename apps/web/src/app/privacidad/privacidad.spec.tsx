import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import PrivacyManagementPage from "./page";
import { consentsApi, authApi } from "@/lib/api-client";
import { ConsentCode } from "@campusmente/contracts";

// Mock de next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

// Mock de auth-context
const mockLogout = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: {
      id: "u-student-privacy",
      email: "estudiante.privacidad@unsch.edu.pe",
      fullName: "Estudiante Privacidad UNSCH",
      roles: ["STUDENT"],
    },
    logout: mockLogout,
    refreshUser: vi.fn(),
  }),
}));

// Mock de consentsApi y authApi
vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<any>("@/lib/api-client");
  return {
    ...actual,
    consentsApi: {
      getCurrent: vi.fn(),
      getMe: vi.fn(),
      accept: vi.fn(),
      revoke: vi.fn(),
    },
    authApi: {
      deactivateAccount: vi.fn(),
      requestDeletion: vi.fn(),
    },
  };
});

describe("PrivacyManagementPage Frontend (CM-IDN-013 / RF-AUTH-07, RF-AUTH-08, RNF-USE-04, HU-AUTH-05)", () => {
  const mockCurrentConsents = [
    {
      code: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
      title: "Tratamiento General y Ficha Psicológica",
      description:
        "Autorización para el almacenamiento seguro de tu historial clínico.",
      contentMarkdown:
        "Tus respuestas evaluativas son estrictamente confidenciales.",
      requiredFor: ["EVALUATION"],
      accepted: true,
      acceptedAt: "2024-03-12T10:00:00.000Z",
    },
    {
      code: ConsentCode.LLM_LIMITS,
      version: "1.0",
      title: "Límites Éticos de IA y Copiloto Conversacional",
      description:
        "El asistente conversacional no realiza diagnósticos clínicos.",
      contentMarkdown: "No compartición de conversaciones privadas.",
      requiredFor: ["LLM_ORIENTATION"],
      accepted: true,
      acceptedAt: "2024-03-12T10:00:00.000Z",
    },
    {
      code: ConsentCode.QR_SHARING,
      version: "1.0",
      title: "Compartición Segura mediante Pase QR Clínico",
      description: "Lectura cifrada temporal en triaje médico presencial.",
      contentMarkdown: "El código QR expira en 48 horas.",
      requiredFor: ["QR_GENERATION"],
      accepted: true,
      acceptedAt: "2024-03-12T10:00:00.000Z",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(consentsApi.getCurrent).mockResolvedValue(mockCurrentConsents);
  });

  it("1. Renderiza el Centro de Privacidad con consentimientos vigentes sin contactos de emergencia", async () => {
    render(<PrivacyManagementPage />);

    expect(
      screen.getByRole("heading", {
        name: /Centro de Privacidad y Gestión de Cuenta/i,
      }),
    ).toBeInTheDocument();

    expect(screen.queryByText(/Línea 113/i)).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();

    await waitFor(() => {
      expect(
        screen.getByText(/Tratamiento General y Ficha Psicológica/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Compartición Segura mediante Pase QR Clínico/i),
      ).toBeInTheDocument();
    });
  });

  it("2. Abre modal de revocación para QR_SHARING con advertencias de funciones deshabilitadas y DEC-P03 (RF-AUTH-07, RNF-USE-04)", async () => {
    render(<PrivacyManagementPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Revocar QR/i }),
      ).toBeInTheDocument();
    });

    const revokeQrBtn = screen.getByRole("button", { name: /Revocar QR/i });
    fireEvent.click(revokeQrBtn);

    // Modal de confirmación explícita
    expect(
      screen.getByRole("heading", {
        name: /Confirmar Revocación de Consentimiento/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Pases QR cancelados/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Retención médica \(DEC-P03\)/i),
    ).toBeInTheDocument();
  });

  it("3. Ejecuta revocación de consentimiento e informa del resultado en la UI (RF-AUTH-07/CA-01, CA-02, CA-03)", async () => {
    vi.mocked(consentsApi.revoke).mockResolvedValue({
      consentCode: ConsentCode.QR_SHARING,
      status: "REVOKED",
      revokedAt: new Date().toISOString(),
      disabledFeatures: [
        "Pases QR activos cancelados e inaccesibles",
        "Generación de nuevos pases QR bloqueada",
        "Retención deontológica de atenciones clínicas previas (DEC-P03)",
      ],
      message: "Consentimiento para pase QR revocado exitosamente.",
      affectedQrPassesCount: 1,
    });

    render(<PrivacyManagementPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Revocar QR/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Revocar QR/i }));

    const confirmBtn = screen.getByRole("button", {
      name: /Confirmar Revocación/i,
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(consentsApi.revoke).toHaveBeenCalledWith(
        expect.objectContaining({ consentCode: ConsentCode.QR_SHARING }),
      );
      expect(screen.getByText(/revocado exitosamente/i)).toBeInTheDocument();
    });
  });

  it("4. Exige confirmación explícita 'ELIMINAR' para habilitar solicitud de purga de datos (RF-AUTH-08/CA-01, RNF-PRI-05)", async () => {
    vi.mocked(authApi.requestDeletion).mockResolvedValue({
      requestId: "del-req-test-999",
      userId: "u-student-privacy",
      status: "PENDING",
      requestedAt: new Date().toISOString(),
      message: "Solicitud de purga registrada.",
      dataTreatmentNotice: {
        retainedData: [
          "Las fichas clínicas se conservan bajo secreto profesional según Ley N° 30947.",
        ],
        anonymizedData: ["Estadísticas de bienestar"],
        purgedData: ["Credenciales de acceso"],
      },
    });

    render(<PrivacyManagementPage />);

    const submitBtn = document.getElementById(
      "submit-deletion-btn",
    ) as HTMLButtonElement;
    const input = screen.getByLabelText(/Escribe ELIMINAR para habilitar/i);

    // Botón deshabilitado inicialmente
    expect(submitBtn).toBeDisabled();

    // Texto incompleto no habilita
    fireEvent.change(input, { target: { value: "borrar" } });
    expect(submitBtn).toBeDisabled();

    // Texto exacto 'ELIMINAR' habilita
    fireEvent.change(input, { target: { value: "ELIMINAR" } });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(authApi.requestDeletion).toHaveBeenCalledWith(
        expect.objectContaining({ confirmation: "ELIMINAR" }),
      );
      expect(
        screen.getByText(/Solicitud de purga registrada con identificador:/i),
      ).toBeInTheDocument();
    });
  });
});
