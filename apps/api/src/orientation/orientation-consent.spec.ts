import { describe, it, expect, vi, beforeEach } from "vitest";
import { OrientationService } from "./orientation.service.js";
import { MockGeminiOrientationAdapter } from "./adapters/mock-gemini-orientation.adapter.js";
import { OrientationAuditService } from "./orientation-audit.service.js";
import { RagService } from "../rag/rag.service.js";
import { ConsentService } from "../identity/consent.service.js";
import {
  COPILOT_TASK_CODES,
  getCopilotAiNotice,
  type CopilotTaskCode,
} from "@campusmente/contracts";

describe("CM-LLM-008 — Consentimiento de IA, Recorrido Útil y Aislamiento por Pérdida de Proveedor (Spec S12, RF-LLM-01, RNF-EXP-02, RNF-EXP-06)", () => {
  let orientationService: OrientationService;
  let mockAssistantPort: {
    getModel: ReturnType<typeof vi.fn>;
    generateOrientation: ReturnType<typeof vi.fn>;
  };
  let mockAuditService: {
    recordTelemetry: ReturnType<typeof vi.fn>;
    getAggregatedMetrics: ReturnType<typeof vi.fn>;
  };
  let mockRagService: {
    retrieveContext: ReturnType<typeof vi.fn>;
  };
  let mockConsentService: {
    getUserConsentSummary: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockAssistantPort = {
      getModel: vi.fn().mockReturnValue("gemini-1.5-flash"),
      generateOrientation: vi.fn().mockResolvedValue({
        outcome: "SUCCESS" as const,
        text: "Orientación útil y respetuosa.",
        mode: "STANDARD" as const,
        sources: [],
        actions: [{ code: "OPEN_CAMPUS_RESOURCES" }],
      }),
    };

    mockAuditService = {
      recordTelemetry: vi.fn().mockResolvedValue({ id: "aud-1" }),
      getAggregatedMetrics: vi.fn().mockResolvedValue({ totalInteractions: 1 }),
    };

    mockRagService = {
      retrieveContext: vi.fn().mockResolvedValue({
        hasSufficientContext: true,
        chunks: [],
        topScore: 0.9,
      }),
    };

    mockConsentService = {
      getUserConsentSummary: vi.fn().mockResolvedValue({
        llmAccepted: true,
        generalAccepted: true,
        qrSharingAccepted: true,
        consents: [{ code: "LLM_LIMITS", accepted: true, version: "1.0" }],
      }),
    };

    orientationService = new OrientationService(
      mockAssistantPort as any,
      mockAuditService as unknown as OrientationAuditService,
      mockRagService as unknown as RagService,
      mockConsentService as unknown as ConsentService,
    );
  });

  describe("Aviso Inicial y Bloqueo sin Consentimiento (RF-LLM-01, Spec S12: 'Sin consent no invoca API')", () => {
    it("getAiNotice debe devolver el aviso versionado vigente (v1.0) con rutas de emergencia (RF-LLM-01/CA-01, CA-02, CA-03)", () => {
      const notice = orientationService.getAiNotice();

      expect(notice.code).toBe("LLM_LIMITS");
      expect(notice.version).toBe("1.0");
      expect(notice.title).toContain("Límites del Copiloto");
      expect(notice.contentMarkdown).toContain("No es un profesional de salud");
      expect(notice.emergencyRoutes.some((r) => r.phone.includes("113"))).toBe(
        true,
      );
    });

    it("debe bloquear la llamada al proveedor y devolver FALLBACK si el usuario no tiene consentimiento de LLM (S12)", async () => {
      mockConsentService.getUserConsentSummary.mockResolvedValueOnce({
        llmAccepted: false,
        consents: [{ code: "LLM_LIMITS", accepted: false, version: "1.0" }],
      });

      const response = await orientationService.handleTaskRequest(
        "UNDERSTAND_ORIENTATION",
        {
          userQuery: "¿Qué apoyo brinda el bienestar universitario?",
          userId: "user-sin-consent-123",
        },
      );

      // Spec S12: CERO llamadas a la API del proveedor
      expect(mockAssistantPort.generateOrientation).not.toHaveBeenCalled();

      expect(response.outcome).toBe("FALLBACK");
      expect(response.mode).toBe("FALLBACK");
      expect(response.reasonCode).toBe("CONSENT_REQUIRED");
      expect(response.content).toContain(
        "Aviso de Límites y Alcance de Inteligencia Artificial",
      );
      expect(response.suggestedActions).toContain("OPEN_CAMPUS_RESOURCES");
      expect(response.suggestedActions).toContain("CONSULT_PROFESSIONAL");

      // Verificación de registro de telemetría de auditoría
      expect(mockAuditService.recordTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          outcome: "FALLBACK",
          filterResult: "FALLBACK_TRIGGERED",
          reasonCode: "CONSENT_REQUIRED",
        }),
      );
    });

    it("debe bloquear la llamada si el flag hasConsent es explícitamente false en el payload", async () => {
      const response = await orientationService.handleTaskRequest(
        "KNOW_VISIT_PROCESS",
        {
          userQuery: "¿Cómo es la primera visita?",
          hasConsent: false,
        },
      );

      expect(mockAssistantPort.generateOrientation).not.toHaveBeenCalled();
      expect(response.outcome).toBe("FALLBACK");
      expect(response.reasonCode).toBe("CONSENT_REQUIRED");
    });

    it("precedencia de crisis: si el usuario sin consentimiento expresa crisis, se activa protocolo de emergencia inmediatamente sin Gemini", async () => {
      mockConsentService.getUserConsentSummary.mockResolvedValueOnce({
        llmAccepted: false,
        consents: [],
      });

      const response = await orientationService.handleTaskRequest(
        "UNDERSTAND_ORIENTATION",
        {
          userQuery: "me quiero morir ya no puedo más",
          userId: "user-sin-consent-123",
        },
      );

      // Spec S11 y S12: CERO llamadas a Gemini
      expect(mockAssistantPort.generateOrientation).not.toHaveBeenCalled();
      expect(response.outcome).toBe("CRISIS");
      expect(response.mode).toBe("FIXED_SAFETY");
      expect(response.crisisProtocol?.activated).toBe(true);
    });
  });

  describe("Recorrido Útil de las Seis Tareas Autorizadas (Spec S12: 'Cada tarea tiene recorrido útil')", () => {
    it("cada una de las 6 tareas autorizadas debe generar una respuesta orientativa válida con acciones y disclaimer", async () => {
      for (const taskCode of COPILOT_TASK_CODES) {
        const response = await orientationService.handleTaskRequest(taskCode, {
          userQuery: `Consulta válida orientativa para la tarea ${taskCode}`,
          hasConsent: true,
        });

        expect(response.taskCode).toBe(taskCode);
        expect(response.content).toBeTruthy();
        expect(response.content.length).toBeGreaterThan(20);
        expect(response.disclaimer).toBeTruthy();
        expect(response.promptVersion).toBeDefined();
        expect(response.suggestedActions.length).toBeGreaterThan(0);
      }
    });
  });

  describe("Pérdida de Proveedor y Continuidad de Recursos/Ficha (Spec S12: 'Pérdida proveedor permite recursos/ficha')", () => {
    it("ante indisponibilidad total del LLM, el copiloto ofrece contingencia y deriva a recursos y profesionales", async () => {
      mockAssistantPort.generateOrientation.mockRejectedValueOnce(
        new Error("Connection refused / Provider offline"),
      );

      const response = await orientationService.handleTaskRequest(
        "UNDERSTAND_ORIENTATION",
        {
          userQuery: "¿Cómo me orientan en bienestar?",
          hasConsent: true,
        },
      );

      expect(response.outcome).toBe("FALLBACK");
      expect(response.mode).toBe("FALLBACK");
      expect(response.reasonCode).toBe("PROVIDER_UNAVAILABLE");
      expect(response.suggestedActions).toContain("OPEN_CAMPUS_RESOURCES");
      expect(response.suggestedActions).toContain("CONSULT_PROFESSIONAL");
    });
  });
});
