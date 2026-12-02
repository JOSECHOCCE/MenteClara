import { describe, it, expect, vi } from "vitest";
import { MockGeminiOrientationAdapter } from "./adapters/mock-gemini-orientation.adapter.js";
import {
  GeminiOrientationAdapter,
  MissingGeminiApiKeyError,
} from "./adapters/gemini-orientation.adapter.js";
import {
  buildAllowedGeminiPayload,
  ProhibitedPayloadError,
  assertSafeGeminiPayload,
  COPILOT_PROMPTS_CATALOG,
  generateQrToken,
  hashQrToken,
} from "@campusmente/contracts";

describe("CM-LLM-002 — Puerto proveedor Gemini, payload permitido y aislamiento (RF-LLM-07, RNF-LLM-01, DEC-P04)", () => {
  describe("Spy test: Demostración de campos sensibles ausentes en la llamada HTTP (RF-LLM-07/CA-04, RNF-LLM-02/CA-02)", () => {
    it("debe verificar que el payload serializado a Gemini contiene cero PII, cero puntajes y cero datos clínicos", async () => {
      let capturedBody: string | undefined;
      let capturedUrl: string | undefined;

      const spyHttpClient = vi.fn(
        async (url: string | URL | Request, init?: RequestInit) => {
          capturedUrl = String(url);
          capturedBody = init?.body as string;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              candidates: [
                {
                  content: {
                    parts: [
                      { text: "Respuesta orientativa de prueba segura." },
                    ],
                  },
                },
              ],
            }),
          } as Response;
        },
      );

      const adapter = new GeminiOrientationAdapter({
        apiKey: "fake-test-key-for-spy",
        model: "gemini-1.5-flash",
        httpClient: spyHttpClient as unknown as typeof fetch,
      });

      const safePayload = buildAllowedGeminiPayload({
        taskCode: "UNDERSTAND_ORIENTATION",
        systemInstruction:
          COPILOT_PROMPTS_CATALOG.UNDERSTAND_ORIENTATION.template,
        userQuery: "¿Cuáles son las diferencias entre orientación y terapia?",
        model: "gemini-1.5-flash",
        contextChunks: [
          {
            title: "Guía de bienvenida",
            snippet: "Orientación psicoeducativa para estudiantes de pregrado.",
            sourceReference: "GUIA-BIENVENIDA",
          },
        ],
      });

      const result = await adapter.generateOrientation(safePayload);

      // 1. Verificación del resultado
      expect(result.outcome).toBe("SUCCESS");
      expect(result.mode).toBe("GEMINI");
      expect(result.model).toBe("gemini-1.5-flash");
      expect(result.text).toBe("Respuesta orientativa de prueba segura.");
      expect(spyHttpClient).toHaveBeenCalledTimes(1);

      // 2. Verificación de la URL llamada
      expect(capturedUrl).toContain("models/gemini-1.5-flash:generateContent");
      expect(capturedUrl).toContain("key=fake-test-key-for-spy");

      // 3. Inspección forense del cuerpo serializado: CERO datos sensibles
      expect(capturedBody).toBeDefined();
      const parsedBody = JSON.parse(capturedBody!);

      // Verificamos que solo existan system_instruction, contents y generationConfig
      expect(Object.keys(parsedBody).sort()).toEqual(
        ["contents", "generationConfig", "system_instruction"].sort(),
      );

      // Ausencia total de identificadores de usuario o PII
      const serializedText = capturedBody!;
      expect(serializedText).not.toContain("studentId");
      expect(serializedText).not.toContain("userId");
      expect(serializedText).not.toContain("@universidad.edu.pe");
      expect(serializedText).not.toContain("Juan");

      // Ausencia total de evaluaciones clínicas y puntajes
      expect(serializedText).not.toContain("phq9");
      expect(serializedText).not.toContain("gad7");
      expect(serializedText).not.toContain("score");
      expect(serializedText).not.toContain("diagnóstico");
      expect(serializedText).not.toContain("depresión mayor");

      // Ausencia total de fichas de preparación o tokens QR
      expect(serializedText).not.toContain("preparationSheet");
      expect(serializedText).not.toContain("qrToken");
      expect(serializedText).not.toContain("passId");
    });

    it("debe bloquear la llamada antes de tocar el cliente HTTP si se intenta inyectar campos prohibidos", async () => {
      const spyHttpClient = vi.fn();

      const adapter = new GeminiOrientationAdapter({
        apiKey: "fake-test-key",
        httpClient: spyHttpClient as unknown as typeof fetch,
      });

      const maliciousPayload = {
        taskCode: "PREPARE_VISIT" as const,
        systemInstruction: "Instrucción",
        userQuery: "Mi consulta",
        model: "gemini-1.5-flash",
        user: { id: "user-leak", email: "leak@test.com" },
        phq9Score: 19,
      };

      await expect(
        adapter.generateOrientation(maliciousPayload as unknown as any),
      ).rejects.toThrow(ProhibitedPayloadError);

      // Garantía: Cero llamadas realizadas ante violación de seguridad
      expect(spyHttpClient).toHaveBeenCalledTimes(0);
    });
  });

  describe("Fallo seguro por ausencia de API Key (RNF-MOD-04 / CM-LLM-011)", () => {
    it("debe lanzar MissingGeminiApiKeyError cuando no se provee clave de API", async () => {
      const adapter = new GeminiOrientationAdapter({ apiKey: "" });

      const payload = buildAllowedGeminiPayload({
        taskCode: "KNOW_VISIT_PROCESS",
        systemInstruction: "Instrucción de prueba",
        userQuery: "¿Cómo llego?",
      });

      await expect(adapter.generateOrientation(payload)).rejects.toThrow(
        MissingGeminiApiKeyError,
      );
    });
  });

  describe("Adaptador sintético determinista MockGeminiOrientationAdapter (RNF-LLM-01/CA-03)", () => {
    it("debe generar respuestas sintéticas deterministas sin llamadas de red", async () => {
      const mockAdapter = new MockGeminiOrientationAdapter();

      expect(mockAdapter.getMode()).toBe("MOCK");
      expect(mockAdapter.getModel()).toBe("synthetic-gemini-mock");

      const payload = buildAllowedGeminiPayload({
        taskCode: "GUIDED_BASIC_EXERCISE",
        systemInstruction:
          COPILOT_PROMPTS_CATALOG.GUIDED_BASIC_EXERCISE.template,
        userQuery: "¿Cómo respiro adecuadamente?",
      });

      const result = await mockAdapter.generateOrientation(payload);
      expect(result.outcome).toBe("SUCCESS");
      expect(result.mode).toBe("MOCK");
      expect(result.text).toContain("Inhala en 4 tiempos");
      expect(result.sources).toBeDefined();
    });
  });

  describe("Independencia arquitectónica: cambiar adapter no altera Crisis ni QR (RNF-MOD-04, RNF-LLM-01/CA-02)", () => {
    it("debe demostrar que el flujo de pases QR es idéntico e independiente del adaptador de copiloto", () => {
      // 1. Con Mock Adapter configurado
      const mockAdapter = new MockGeminiOrientationAdapter();
      expect(mockAdapter.getMode()).toBe("MOCK");

      const { token: rawToken1, tokenHash: hash1 } = generateQrToken();
      expect(rawToken1.length).toBeGreaterThanOrEqual(43);
      expect(hash1).toHaveLength(64);

      // 2. Con Gemini Adapter configurado
      const geminiAdapter = new GeminiOrientationAdapter({ apiKey: "key-123" });
      expect(geminiAdapter.getMode()).toBe("GEMINI");

      const { token: rawToken2, tokenHash: hash2 } = generateQrToken();
      expect(rawToken2.length).toBeGreaterThanOrEqual(43);
      expect(hash2).toHaveLength(64);

      // Los algoritmos criptográficos del pase QR no dependen ni importan del proveedor de IA
      expect(hashQrToken(rawToken1)).toBe(hash1);
    });

    it("los prompts del copiloto son totalmente inspeccionables en ambiente de prueba (RNF-LLM-02/CA-01)", () => {
      const prompt = COPILOT_PROMPTS_CATALOG.UNDERSTAND_ORIENTATION;
      expect(prompt).toBeDefined();
      expect(prompt.version).toBe("1.0.0");
      expect(prompt.template).toContain("No diagnosticar");
      expect(prompt.responsible).toContain("Comité de Bienestar");
    });
  });
});
