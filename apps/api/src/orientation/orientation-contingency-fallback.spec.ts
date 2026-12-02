import { describe, it, expect, vi } from "vitest";
import { OrientationService } from "./orientation.service.js";
import { GeminiOrientationAdapter } from "./adapters/gemini-orientation.adapter.js";
import {
  generateQrToken,
  hashQrToken,
  detectTextualCriticalSignal,
  detectStructuredCriticalSignal,
  CRITICAL_PHQ9_ITEM_CODE,
} from "@campusmente/contracts";

describe("CM-LLM-005 — Gestión de Fallos, Timeout y Respuestas de Contingencia (RF-LLM-08, RNF-DISP-02, S9)", () => {
  describe("Manejo de fallos en GeminiOrientationAdapter y respuestas de contingencia", () => {
    it("debe retornar estado FALLBACK ante Rate Limit 429 del proveedor", async () => {
      const mock429Fetch = vi.fn(async () => {
        return {
          ok: false,
          status: 429,
          text: async () => "Rate limit exceeded: quota exhausted",
        } as Response;
      });

      const adapter = new GeminiOrientationAdapter({
        apiKey: "valid-key-429",
        httpClient: mock429Fetch as unknown as typeof fetch,
      });

      const service = new OrientationService(adapter);

      const response = await service.handleTaskRequest(
        "UNDERSTAND_ORIENTATION",
        {
          userQuery: "¿Qué servicios ofrece bienestar?",
        },
      );

      expect(response.outcome).toBe("FALLBACK");
      expect(response.mode).toBe("FALLBACK"); // Nunca atribuido falsamente a GEMINI (S9)
      expect(response.reasonCode).toBe("PROVIDER_RATE_LIMIT");
      expect(response.content).toContain("límite temporal de consultas");
      expect(response.suggestedActions).toContain("OPEN_CAMPUS_RESOURCES");
      expect(response.suggestedActions).toContain("CONSULT_PROFESSIONAL");
      expect(response.suggestedActions).toContain("PREPARE_VISIT_CHECKLIST");

      // Cero filtración de URLs o detalles técnicos internos
      expect(response.content).not.toContain("429");
      expect(response.content).not.toContain("quota");
    });

    it("debe retornar estado FALLBACK ante timeout o cancelación de llamada (RNF-PERF-07)", async () => {
      const mockTimeoutFetch = vi.fn(async () => {
        const error = new Error("The operation was aborted");
        error.name = "AbortError";
        throw error;
      });

      const adapter = new GeminiOrientationAdapter({
        apiKey: "valid-key-timeout",
        httpClient: mockTimeoutFetch as unknown as typeof fetch,
        timeoutMs: 100,
      });

      const service = new OrientationService(adapter);

      const response = await service.handleTaskRequest("KNOW_VISIT_PROCESS", {
        userQuery: "¿Cómo es la primera visita?",
      });

      expect(response.outcome).toBe("FALLBACK");
      expect(response.mode).toBe("FALLBACK");
      expect(response.reasonCode).toBe("PROVIDER_TIMEOUT");
      expect(response.content).toContain("excedió el tiempo límite");
      expect(response.suggestedActions).toContain("OPEN_CAMPUS_RESOURCES");
    });

    it("debe retornar estado FALLBACK ante error 500/503 del proveedor", async () => {
      const mock500Fetch = vi.fn(async () => {
        return {
          ok: false,
          status: 503,
          text: async () => "Backend service unavailable",
        } as Response;
      });

      const adapter = new GeminiOrientationAdapter({
        apiKey: "valid-key-503",
        httpClient: mock500Fetch as unknown as typeof fetch,
      });

      const service = new OrientationService(adapter);

      const response = await service.handleTaskRequest("PREPARE_VISIT", {
        userQuery: "Quiero preparar mi visita",
      });

      expect(response.outcome).toBe("FALLBACK");
      expect(response.mode).toBe("FALLBACK");
      expect(response.reasonCode).toBe("PROVIDER_UNAVAILABLE");
      expect(response.content).toContain(
        "no se encuentra disponible temporalmente",
      );
    });

    it("debe retornar estado FALLBACK con PROVIDER_AUTH_ERROR si falta la API key", async () => {
      const adapter = new GeminiOrientationAdapter({ apiKey: "" });
      const service = new OrientationService(adapter);

      const response = await service.handleTaskRequest("ORGANIZE_QUESTIONS", {
        userQuery: "Preguntas para el psicólogo",
      });

      expect(response.outcome).toBe("FALLBACK");
      expect(response.mode).toBe("FALLBACK");
      expect(response.reasonCode).toBe("PROVIDER_AUTH_ERROR");
      expect(response.content).toContain("mantenimiento técnico");
    });
  });

  describe("Independencia de flujos no IA durante caídas de Gemini (RNF-DISP-02, HU-LLM-06/CA-02, S9)", () => {
    it("debe certificar que evaluación, crisis y QR permanecen 100% funcionales ante caída total del LLM", () => {
      // Simulamos adaptador totalmente caído
      const failingAdapter = new GeminiOrientationAdapter({
        apiKey: "broken-key",
        httpClient: (async () => {
          throw new Error("TOTAL_PROVIDER_OUTAGE");
        }) as unknown as typeof fetch,
      });

      expect(failingAdapter.getMode()).toBe("GEMINI");

      // 1. Verificación del módulo de Crisis no IA: funciona incondicionalmente
      const crisisTextResult = detectTextualCriticalSignal("me quiero morir");
      expect(crisisTextResult.detected).toBe(true);
      expect(crisisTextResult.blockLLMExecution).toBe(true);

      const crisisStructuredResult = detectStructuredCriticalSignal([
        { itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 2 },
      ]);
      expect(crisisStructuredResult.detected).toBe(true);
      expect(crisisStructuredResult.requiresImmediateCrisisGuiding).toBe(true);

      // 2. Verificación del módulo QR no IA: criptografía funciona independientemente
      const { token, tokenHash } = generateQrToken();
      expect(token).toBeDefined();
      expect(tokenHash).toBe(hashQrToken(token));
      expect(tokenHash).toHaveLength(64);

      // Los módulos troncales de negocio siguen vivos y no dependen de la disponibilidad de Gemini
    });
  });
});
