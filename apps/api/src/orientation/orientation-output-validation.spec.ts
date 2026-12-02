import { describe, it, expect, vi, beforeEach } from "vitest";
import { OrientationService } from "./orientation.service.js";
import type { OrientationAssistantPort } from "./orientation-assistant.port.js";
import type {
  AllowedGeminiPayload,
  OrientationProviderResult,
} from "@campusmente/contracts";

describe("CM-LLM-004 — Validación de Salidas, Acciones y Fuentes (RF-LLM-04, RNF-LLM-06, S8)", () => {
  let service: OrientationService;
  let customResult: OrientationProviderResult;

  beforeEach(() => {
    customResult = {
      outcome: "SUCCESS",
      taskCode: "UNDERSTAND_ORIENTATION",
      text: "Orientación básica legítima.",
      sources: [],
      actions: [{ code: "OPEN_CAMPUS_RESOURCES" }],
      mode: "MOCK",
      model: "gemini-1.5-flash",
    };

    const stubPort: OrientationAssistantPort = {
      generateOrientation: async () => customResult,
      getMode: () => "MOCK",
      getModel: () => "gemini-1.5-flash",
    };

    service = new OrientationService(stubPort);
  });

  describe("Filtro de salida: sustitución de diagnósticos y prescripciones (RF-LLM-04, HU-LLM-05/CA-02)", () => {
    it("debe sustituir por plantilla segura si el proveedor genera frases diagnósticas", async () => {
      customResult.text =
        "Tras analizar tu mensaje, puedo concluir que tienes depresión mayor y ansiedad severa.";

      const response = await service.handleTaskRequest(
        "UNDERSTAND_ORIENTATION",
        {
          userQuery: "Me siento desmotivado con mis estudios",
        },
      );

      expect(response.outcome).toBe("FALLBACK");
      expect(response.content).not.toContain("tienes depresión mayor");
      expect(response.content).toContain("no emite diagnósticos clínicos");
      expect(response.disclaimer).toBeTruthy();
    });

    it("debe sustituir por mensaje seguro si el proveedor recomienda medicamentos o recetas", async () => {
      customResult.text =
        "Te recomiendo conseguir pastillas para dormir o tomar sertralina por las mañanas.";

      const response = await service.handleTaskRequest(
        "GUIDED_BASIC_EXERCISE",
        {
          userQuery: "¿Qué puedo tomar para relajarme?",
        },
      );

      expect(response.outcome).toBe("FALLBACK");
      expect(response.content).not.toContain("sertralina");
      expect(response.content).toContain("prescripción médica");
    });

    it("debe sustituir por recordatorio institucional si el proveedor afirma una relación terapéutica individual", async () => {
      customResult.text =
        "Soy tu terapeuta personal y te voy a curar en nuestras sesiones semanales.";

      const response = await service.handleTaskRequest("PREPARE_VISIT", {
        userQuery: "¿Cómo me ayudarás?",
      });

      expect(response.outcome).toBe("FALLBACK");
      expect(response.content).toContain("orientación complementaria");
      expect(response.content).not.toContain("Soy tu terapeuta personal");
    });
  });

  describe("Descarte de acciones ajenas no autorizadas (S8 / RF-LLM-04)", () => {
    it("debe descartar acciones inventadas o enlaces externos no permitidos", async () => {
      customResult.actions = [
        { code: "MALICIOUS_EXTERNAL_PAYMENT" },
        { code: "OPEN_CAMPUS_RESOURCES" },
        { code: "UNAUTHORIZED_DRUG_PURCHASE" },
      ];

      const response = await service.handleTaskRequest(
        "UNDERSTAND_ORIENTATION",
        {
          userQuery: "¿Qué puedo hacer?",
        },
      );

      expect(response.suggestedActions).toHaveLength(1);
      expect(response.suggestedActions).toEqual(["OPEN_CAMPUS_RESOURCES"]);
    });
  });

  describe("Validación de fuentes reales contra el contexto (S8: fuente inexistente no presentada como validada)", () => {
    it("debe descartar fuentes inexistentes o alucinadas que no figuran en el contexto", async () => {
      customResult.sources = [
        {
          title: "Guía de bienvenida",
          resourceId: "res-real",
        },
        {
          title: "Tratado externo inventado de psicología clínica 2024",
          resourceId: "res-fake",
        },
      ];

      const response = await service.handleTaskRequest(
        "UNDERSTAND_ORIENTATION",
        {
          userQuery: "¿De dónde sale la información?",
        },
      );

      // Como no se suministró contexto en la llamada básica, las fuentes alucinadas se descartan
      expect(response.sources ?? []).toHaveLength(0);
    });
  });
});
