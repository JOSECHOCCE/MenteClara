import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, act } from "@testing-library/react";
import { ProvenanceBadge, Alert, Card, SafeMarkdown } from "@campusmente/ui";
import {
  CLINICAL_EVALUATION_DISCLAIMER,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  getCopilotAiNotice,
} from "@campusmente/contracts";

// Páginas de la aplicación web
import HomePage from "./page";
import PrivacyManagementPage from "./privacidad/page";

// Mocks de navegación y autenticación
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => ({
    get: vi.fn().mockReturnValue(null),
  }),
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: {
      id: "test-user-id",
      email: "estudiante@unsch.edu.pe",
      roles: ["STUDENT"],
    },
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock("@/lib/api-client", () => ({
  consentsApi: {
    getCurrent: vi.fn().mockResolvedValue([]),
    accept: vi.fn(),
  },
  authApi: {
    getMe: vi.fn().mockResolvedValue({
      id: "test-user-id",
      email: "estudiante@unsch.edu.pe",
      roles: ["STUDENT"],
      consents: [],
    }),
    revoke: vi.fn(),
  },
}));

describe("Transparencia y Lenguaje Editorial del Producto (CM-QAL-007 / Spec S7)", () => {
  // ----------------------------------------------------------------------------------------
  // 1. Distinción Clara entre Local, Mock y Gemini Real (Spec S7 / RNF-EXP-02)
  // ----------------------------------------------------------------------------------------
  describe("1. Distinción de Procedencia del Contenido (Spec S7 / RNF-EXP-02)", () => {
    it("debe mostrar badge de 'Reglas Locales Deterministas' cuando el cálculo es determinista", () => {
      render(<ProvenanceBadge mode="LOCAL" />);

      expect(
        screen.getByText("Reglas Locales Deterministas"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/sin intervención de modelos generativos/i),
      ).toBeInTheDocument();
    });

    it("debe mostrar badge de 'Entorno de Prueba (Mock Sintético)' cuando se usa mock", () => {
      render(<ProvenanceBadge mode="MOCK" />);

      expect(
        screen.getByText("Entorno de Prueba (Mock Sintético)"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /generada exclusivamente para verificación y pruebas/i,
        ),
      ).toBeInTheDocument();
    });

    it("debe mostrar badge de 'Asistido por IA (Google Gemini)' cuando interviene el modelo generativo", () => {
      render(<ProvenanceBadge mode="GEMINI" modelName="Gemini 2.0 Flash" />);

      expect(
        screen.getByText("Asistido por IA (Gemini 2.0 Flash)"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /No sustituye la atención especializada de un profesional/i,
        ),
      ).toBeInTheDocument();
    });

    it("debe mostrar badge de 'Respuesta Segura de Contingencia' ante caída de proveedor", () => {
      render(<ProvenanceBadge mode="FALLBACK" />);

      expect(
        screen.getByText("Respuesta Segura de Contingencia"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /Mensaje institucional predefinido ante indisponibilidad temporal/i,
        ),
      ).toBeInTheDocument();
    });
  });

  // ----------------------------------------------------------------------------------------
  // 2. Prohibición de Diagnósticos Categóricos y Etiquetas Estigmatizantes (RNF-USE-01, RNF-USE-02)
  // ----------------------------------------------------------------------------------------
  describe("2. Prohibición de Diagnóstico Clínico Categórico (RNF-USE-02)", () => {
    it("el disclaimer clínico institucional prohíbe explícitamente emitir diagnóstico definitivo (Ley N° 30947)", () => {
      expect(CLINICAL_EVALUATION_DISCLAIMER).toContain(
        "No constituye un diagnóstico médico, psiquiátrico ni psicológico definitivo",
      );
      expect(CLINICAL_EVALUATION_DISCLAIMER).toContain("Ley N° 30947");
      expect(CLINICAL_EVALUATION_DISCLAIMER).toContain(
        "estrictamente orientativa",
      );
    });

    it("el descargo de métricas poblacionales prohíbe diagnósticos epidemiológicos", () => {
      expect(NON_CLINICAL_POPULATION_DISCLAIMER).toContain(
        "no constituyen diagnóstico epidemiológico ni poblacional de salud mental",
      );
      expect(NON_CLINICAL_POPULATION_DISCLAIMER).toContain("Ley N° 30947");
    });

    it("la pantalla de inicio (HomePage) explicita que el sistema no emite diagnósticos", () => {
      render(<HomePage />);

      expect(
        screen.getAllByText(/no realiza diagnósticos clínicos/i).length,
      ).toBeGreaterThanOrEqual(1);
      expect(
        screen.getByText(
          /no prescribe tratamientos ni reemplaza la consulta con un profesional/i,
        ),
      ).toBeInTheDocument();
    });

    it("la pantalla de privacidad explicita los límites orientativos del asistente", async () => {
      await act(async () => {
        render(<PrivacyManagementPage />);
      });

      expect(
        screen.getByText(
          /no realiza diagnósticos clínicos definitivos ni sustituye la atención especializada/i,
        ),
      ).toBeInTheDocument();
    });

    it("las frases categóricas estigmatizantes están estrictamente prohibidas en el producto", () => {
      const prohibitedPhrases = [
        "estás diagnosticado con",
        "tienes depresión mayor",
        "padeces de trastorno",
        "te curaremos",
        "garantizamos curar tu ansiedad",
        "reemplaza a tu psicólogo",
      ];

      // Verificar que los disclaimers oficiales no contienen ninguna de estas frases
      for (const phrase of prohibitedPhrases) {
        expect(CLINICAL_EVALUATION_DISCLAIMER.toLowerCase()).not.toContain(
          phrase,
        );
        expect(NON_CLINICAL_POPULATION_DISCLAIMER.toLowerCase()).not.toContain(
          phrase,
        );
      }
    });
  });

  // ----------------------------------------------------------------------------------------
  // 3. Aviso Legal del Copiloto y Canales de Emergencia (RNF-EXP-03, RF-LLM-01)
  // ----------------------------------------------------------------------------------------
  describe("3. Aviso de Límites de IA y Rutas de Emergencia (RNF-EXP-03)", () => {
    it("el aviso de límites de IA incluye la advertencia de no ser un profesional de salud", () => {
      const notice = getCopilotAiNotice();

      expect(notice.title).toContain("Aviso de Límites del Copiloto");
      expect(notice.contentMarkdown).toContain(
        "NO es un psicólogo, psiquiatra ni terapeuta humano",
      );
      expect(notice.contentMarkdown).toContain(
        "no emitirá recetas, diagnósticos ni terapias clínicas",
      );
    });

    it("el aviso de límites de IA comunica las líneas de emergencia oficiales (Línea 113)", () => {
      const notice = getCopilotAiNotice();

      expect(notice.contentMarkdown).toContain("Línea 113 opción 5");
      expect(notice.emergencyRoutes.length).toBeGreaterThan(0);

      const minsaLine = notice.emergencyRoutes.find((r) =>
        r.phone.includes("113"),
      );
      expect(minsaLine).toBeDefined();
      expect(minsaLine?.available24h).toBe(true);
    });

    it("renderiza texto de aviso en formato accesible mediante SafeMarkdown", () => {
      const notice = getCopilotAiNotice();
      render(<SafeMarkdown content={notice.contentMarkdown} />);

      expect(
        screen.getByText(
          /Aviso de Alcance y Límites del Copiloto Inteligente/i,
        ),
      ).toBeInTheDocument();
      expect(screen.getByText(/Línea 113 opción 5/i)).toBeInTheDocument();
    });
  });
});
