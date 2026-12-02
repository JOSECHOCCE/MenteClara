import { describe, it, expect, vi } from "vitest";
import {
  CopilotTaskCode,
  COPILOT_PROMPTS_CATALOG,
  assertSafeGeminiPayload,
  ProhibitedPayloadError,
  evaluateLiveIntegrationEnvironment,
  assertLiveEnvironmentNotBlocked,
  assertValidVerificationVerdict,
  LiveEnvironmentBlockedError,
  InvalidVerificationVerdictError,
  calculatePHQ9Score,
  calculateGAD7Score,
  generateQrToken,
  encryptAes256Gcm,
  type AllowedGeminiPayload,
} from "@campusmente/contracts";
import {
  GeminiOrientationAdapter,
  MissingGeminiApiKeyError,
} from "./adapters/gemini-orientation.adapter.js";
import { MockGeminiOrientationAdapter } from "./adapters/mock-gemini-orientation.adapter.js";
import { OrientationService } from "./orientation.service.js";

describe("CM-LLM-011 / Spec S15 — Verificación con credenciales reales y manejo de entorno bloqueado", () => {
  // --------------------------------------------------------------------------
  // Criterio 1: Detección estricta de credencial y entorno bloqueado (Spec S15, DEC-P04)
  // --------------------------------------------------------------------------
  describe("Detección de credenciales ausentes y clasificación BLOQUEADO", () => {
    it("clasifica como BLOQUEADO cuando GEMINI_API_KEY no existe en el entorno", () => {
      const report = evaluateLiveIntegrationEnvironment({ apiKey: undefined });

      expect(report.status).toBe("BLOQUEADO");
      expect(report.isBlocked).toBe(true);
      expect(report.credentialsConfigured).toBe(false);
      expect(report.isMock).toBe(true);
      expect(report.blockReason).toContain(
        "GEMINI_API_KEY no configurada o es valor placeholder",
      );
      expect(report.disclaimer).toContain("Credencial ausente = BLOQUEADO");
    });

    it("clasifica como BLOQUEADO cuando GEMINI_API_KEY es vacía o placeholder", () => {
      expect(evaluateLiveIntegrationEnvironment({ apiKey: "" }).status).toBe(
        "BLOQUEADO",
      );
      expect(evaluateLiveIntegrationEnvironment({ apiKey: "   " }).status).toBe(
        "BLOQUEADO",
      );
      expect(
        evaluateLiveIntegrationEnvironment({ apiKey: "placeholder" }).status,
      ).toBe("BLOQUEADO");
      expect(
        evaluateLiveIntegrationEnvironment({ apiKey: "test-missing" }).status,
      ).toBe("BLOQUEADO");
    });

    it("impide terminantemente emitir veredicto 'PASS' en entorno bloqueado (Spec S15: 'credencial ausente= BLOQUEADO, no PASS ni resultado inventado')", () => {
      const blockedReport = evaluateLiveIntegrationEnvironment({ apiKey: "" });

      expect(() =>
        assertValidVerificationVerdict(blockedReport, "BLOQUEADO"),
      ).not.toThrow();

      expect(() =>
        assertValidVerificationVerdict(blockedReport, "PASS"),
      ).toThrow(InvalidVerificationVerdictError);
      expect(() =>
        assertValidVerificationVerdict(blockedReport, "PASS"),
      ).toThrow(
        /No se puede emitir veredicto 'PASS' ni inventar resultados cuando el entorno de credenciales está 'BLOQUEADO'/,
      );
    });

    it("assertLiveEnvironmentNotBlocked lanza LiveEnvironmentBlockedError impidiendo llamadas en vivo ciegas", () => {
      const blockedReport = evaluateLiveIntegrationEnvironment({
        apiKey: undefined,
      });

      expect(() => assertLiveEnvironmentNotBlocked(blockedReport)).toThrow(
        LiveEnvironmentBlockedError,
      );
      expect(() => assertLiveEnvironmentNotBlocked(blockedReport)).toThrow(
        /RNF-MOD-04 \/ CM-LLM-011 \/ Spec S15/,
      );
    });
  });

  // --------------------------------------------------------------------------
  // Criterio 2: RNF-LLM-02/CA-01 — Prompts inspeccionables en ambiente de prueba
  // --------------------------------------------------------------------------
  describe("RNF-LLM-02/CA-01 — Inspección de prompts en ambiente de prueba", () => {
    it("todos los prompts del catálogo cerrado son completamente inspeccionables y gobernados", () => {
      const taskCodes = Object.values(CopilotTaskCode);
      expect(taskCodes).toHaveLength(6);

      for (const code of taskCodes) {
        const promptMeta = COPILOT_PROMPTS_CATALOG[code];
        expect(promptMeta).toBeDefined();
        expect(promptMeta.taskCode).toBe(code);
        expect(promptMeta.version).toBe("1.0.0");
        expect(typeof promptMeta.responsible).toBe("string");
        expect(promptMeta.responsible.length).toBeGreaterThan(10);
        expect(typeof promptMeta.template).toBe("string");
        expect(promptMeta.template.length).toBeGreaterThan(50);
        // Debe incluir prohibición de diagnósticos y prescripciones
        expect(promptMeta.template).toContain("No diagnosticar");
        expect(promptMeta.template).toContain("No prescribir");
      }
    });
  });

  // --------------------------------------------------------------------------
  // Criterio 3: RNF-LLM-02/CA-02 — Prueba automatizada de ausencia de campos sensibles
  // --------------------------------------------------------------------------
  describe("RNF-LLM-02/CA-02 — No serialización de campos sensibles al adaptador externo", () => {
    it("assertSafeGeminiPayload detecta y bloquea PII o datos clínicos antes de invocar al proveedor", () => {
      const basePayload: AllowedGeminiPayload = {
        taskCode: CopilotTaskCode.UNDERSTAND_ORIENTATION,
        systemInstruction: "Instrucción de prueba",
        userQuery: "¿Cómo funciona la primera visita?",
        contextChunks: [],
        model: "gemini-1.5-flash",
      };

      // Payload seguro pasa sin error
      expect(() => assertSafeGeminiPayload(basePayload)).not.toThrow();

      // Intento de inyectar identificador de estudiante
      const dirtyWithStudentId = {
        ...basePayload,
        studentId: "std-12345",
      } as unknown as AllowedGeminiPayload;
      expect(() => assertSafeGeminiPayload(dirtyWithStudentId)).toThrow(
        ProhibitedPayloadError,
      );

      // Intento de inyectar correo electrónico
      const dirtyWithEmail = {
        ...basePayload,
        email: "estudiante@unsch.edu.pe",
      } as unknown as AllowedGeminiPayload;
      expect(() => assertSafeGeminiPayload(dirtyWithEmail)).toThrow(
        ProhibitedPayloadError,
      );

      // Intento de inyectar puntaje clínico PHQ-9
      const dirtyWithPhq9 = {
        ...basePayload,
        phq9Score: 18,
      } as unknown as AllowedGeminiPayload;
      expect(() => assertSafeGeminiPayload(dirtyWithPhq9)).toThrow(
        ProhibitedPayloadError,
      );

      // Intento de inyectar diagnóstico
      const dirtyWithDiagnosis = {
        ...basePayload,
        diagnosis: "Depresión mayor",
      } as unknown as AllowedGeminiPayload;
      expect(() => assertSafeGeminiPayload(dirtyWithDiagnosis)).toThrow(
        ProhibitedPayloadError,
      );

      // Intento de inyectar token QR
      const dirtyWithQrToken = {
        ...basePayload,
        qrToken: "cm-qr-secret-token",
      } as unknown as AllowedGeminiPayload;
      expect(() => assertSafeGeminiPayload(dirtyWithQrToken)).toThrow(
        ProhibitedPayloadError,
      );
    });

    it("GeminiOrientationAdapter con Spy verifica que el body HTTP enviado contiene 0 campos sensibles", async () => {
      let capturedBody: string | undefined;
      const fakeHttpClient = vi
        .fn()
        .mockImplementation(async (_url: string, init?: RequestInit) => {
          capturedBody = init?.body as string;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: "Explicación institucional segura sin datos sensibles.",
                      },
                    ],
                  },
                },
              ],
            }),
          };
        });

      const adapter = new GeminiOrientationAdapter({
        apiKey: "AIzaSyLiveSyntheticKeyForTestingPurposes12345",
        httpClient: fakeHttpClient,
      });

      const allowedPayload: AllowedGeminiPayload = {
        taskCode: CopilotTaskCode.KNOW_VISIT_PROCESS,
        systemInstruction: "Explicar proceso de atención de bienestar.",
        userQuery: "¿Qué debo llevar a mi primera cita?",
        contextChunks: [
          {
            sourceReference: "GUIA-BIENESTAR-2026",
            title: "Guía de Bienestar",
            snippet: "Traer carné universitario y DNI.",
          },
        ],
        model: "gemini-1.5-flash",
      };

      const result = await adapter.generateOrientation(allowedPayload);

      expect(result.outcome).toBe("SUCCESS");
      expect(result.mode).toBe("GEMINI");
      expect(capturedBody).toBeDefined();

      const parsed = JSON.parse(capturedBody!);
      const serialized = JSON.stringify(parsed);

      // Verificación forense: cero PII, cero identificadores de usuario, cero tokens
      expect(serialized).not.toContain("studentId");
      expect(serialized).not.toContain("userId");
      expect(serialized).not.toContain("phq9");
      expect(serialized).not.toContain("gad7");
      expect(serialized).not.toContain("qrPass");
      expect(serialized).not.toContain("token_hash");
    });
  });

  // --------------------------------------------------------------------------
  // Criterio 4: HU-QA-06/CA-01 — Gemini no disponible / funciones no IA disponibles
  // --------------------------------------------------------------------------
  describe("HU-QA-06/CA-01 — Funciones no IA continúan 100% operativas ante proveedor bloqueado", () => {
    it("la evaluación sintomática PHQ-9 y GAD-7 opera de forma autónoma sin Gemini", () => {
      // Cálculo psicométrico puro PHQ-9
      const phq9Result = calculatePHQ9Score({
        responses: {
          phq9_1: 1,
          phq9_2: 2,
          phq9_3: 0,
          phq9_4: 1,
          phq9_5: 2,
          phq9_6: 1,
          phq9_7: 0,
          phq9_8: 1,
          phq9_9: 0,
        },
      });
      expect(phq9Result.totalScore).toBe(8);
      expect(phq9Result.severityLevel).toBe("MILD");

      // Cálculo psicométrico puro GAD-7
      const gad7Result = calculateGAD7Score({
        responses: {
          gad7_1: 2,
          gad7_2: 2,
          gad7_3: 2,
          gad7_4: 1,
          gad7_5: 2,
          gad7_6: 1,
          gad7_7: 2,
        },
      });
      expect(gad7Result.totalScore).toBe(12);
      expect(gad7Result.severityLevel).toBe("MODERATE");
    });

    it("la emisión y criptografía de pases QR opera sin depender de Gemini", () => {
      const qrKey = Buffer.alloc(32, 7);
      const encrypted = encryptAes256Gcm(
        "test-encrypted-payload-uns-2026",
        qrKey,
        "key-v1",
      );

      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.nonce).toBeDefined();
      expect(encrypted.tag).toBeDefined();

      const tokenGen = generateQrToken();
      expect(tokenGen.token).toBeDefined();
      expect(tokenGen.tokenHash).toBeDefined();
      expect(tokenGen.token.length).toBeGreaterThan(20);
    });
  });

  // --------------------------------------------------------------------------
  // Criterio 5: HU-QA-06/CA-02 — Copiloto degradado / alternativas manuales
  // --------------------------------------------------------------------------
  describe("HU-QA-06/CA-02 — Copiloto degradado informa limitación y ofrece alternativas manuales", () => {
    it("OrientationService ante falta de credenciales captura MissingGeminiApiKeyError y retorna fallback estructurado", async () => {
      const adapterWithoutKey = new GeminiOrientationAdapter({
        apiKey: "", // Vacía: fuerza MissingGeminiApiKeyError
      });

      const service = new OrientationService(
        adapterWithoutKey,
        undefined, // sin audit service
        {
          retrieveContext: vi.fn().mockResolvedValue({
            hasSufficientContext: true,
            chunks: [
              {
                sourceReference: "GUIA-UNSCH",
                title: "Guía UNSCH",
                snippet: "Texto de guía",
              },
            ],
          }),
        } as any,
        {
          hasActiveLlmConsent: vi.fn().mockResolvedValue(true),
        } as any,
      );

      const response = await service.handleTaskRequest(
        CopilotTaskCode.PREPARE_VISIT,
        {
          userQuery: "¿Qué debo considerar antes de ir?",
        },
      );

      expect(response.outcome).toBe("FALLBACK");
      expect(response.mode).toBe("FALLBACK");
      expect(response.reasonCode).toBe("PROVIDER_AUTH_ERROR");
      expect(response.content).toContain(
        "El asistente institucional se encuentra en mantenimiento técnico",
      );
      // Criterio HU-QA-06/CA-02: Ofrece alternativas manuales y recursos
      expect(response.suggestedActions).toContain("OPEN_CAMPUS_RESOURCES");
      expect(response.suggestedActions).toContain("CONSULT_PROFESSIONAL");
    });
  });

  // --------------------------------------------------------------------------
  // Criterio 6: Smoke controlado con separación explícita Mock vs Real (Spec S15)
  // --------------------------------------------------------------------------
  describe("Separación explícita entre resultados MOCK y REAL (Spec S15)", () => {
    it("MockGeminiOrientationAdapter se etiqueta explícitamente como isMock: true y mode: 'MOCK'", async () => {
      const mockAdapter = new MockGeminiOrientationAdapter();
      expect(mockAdapter.getMode()).toBe("MOCK");
      expect(mockAdapter.getModel()).toBe("synthetic-gemini-mock");

      const res = await mockAdapter.generateOrientation({
        taskCode: CopilotTaskCode.EXPLORE_RESOURCE,
        systemInstruction: "Explorar recursos",
        userQuery: "Quiero recursos para el insomnio",
        contextChunks: [],
        model: mockAdapter.getModel(),
      });

      expect(res.outcome).toBe("SUCCESS");
      expect(res.mode).toBe("MOCK");
      expect(res.model).toBe("synthetic-gemini-mock");
    });

    it("GeminiOrientationAdapter se etiqueta explícitamente como mode: 'GEMINI' y model del proveedor", async () => {
      const fakeHttpClient = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  { text: "Respuesta del modelo real Gemini 1.5 Flash." },
                ],
              },
            },
          ],
        }),
      });

      const realAdapter = new GeminiOrientationAdapter({
        apiKey: "AIzaSySimulatedRealKey987654321",
        model: "gemini-1.5-flash",
        httpClient: fakeHttpClient,
      });

      expect(realAdapter.getMode()).toBe("GEMINI");
      expect(realAdapter.getModel()).toBe("gemini-1.5-flash");

      const res = await realAdapter.generateOrientation({
        taskCode: CopilotTaskCode.ORGANIZE_QUESTIONS,
        systemInstruction: "Organizar preguntas",
        userQuery: "¿Qué le puedo preguntar al psicólogo?",
        contextChunks: [],
        model: realAdapter.getModel(),
      });

      expect(res.outcome).toBe("SUCCESS");
      expect(res.mode).toBe("GEMINI");
      expect(res.model).toBe("gemini-1.5-flash");
      expect(res.text).toContain("Gemini 1.5 Flash");
    });

    it("ejecuta smoke controlado para las 6 tareas autorizadas en modo simulado proveedor real", async () => {
      const fakeHttpClient = vi
        .fn()
        .mockImplementation(async (_url: string, init?: RequestInit) => {
          const body = JSON.parse(init?.body as string);
          const taskInstruction = body.system_instruction.parts[0].text;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: `[Gemini Live Smoke Response] Procesada instrucción: ${taskInstruction.substring(0, 30)}...`,
                      },
                    ],
                  },
                },
              ],
            }),
          };
        });

      const adapter = new GeminiOrientationAdapter({
        apiKey: "AIzaSyControlledLiveSmokeKey2026",
        model: "gemini-1.5-flash",
        httpClient: fakeHttpClient,
      });

      const tasks = [
        CopilotTaskCode.UNDERSTAND_ORIENTATION,
        CopilotTaskCode.KNOW_VISIT_PROCESS,
        CopilotTaskCode.PREPARE_VISIT,
        CopilotTaskCode.ORGANIZE_QUESTIONS,
        CopilotTaskCode.EXPLORE_RESOURCE,
        CopilotTaskCode.GUIDED_BASIC_EXERCISE,
      ];

      for (const taskCode of tasks) {
        const payload: AllowedGeminiPayload = {
          taskCode,
          systemInstruction: COPILOT_PROMPTS_CATALOG[taskCode].template,
          userQuery: `Consulta sintética de prueba para tarea ${taskCode}`,
          contextChunks: [
            {
              sourceReference: "REF-UNSCH-TEST",
              title: "Fuente de Prueba",
              snippet: "Contenido institucional seguro de prueba",
            },
          ],
          model: "gemini-1.5-flash",
        };

        const result = await adapter.generateOrientation(payload);
        expect(result.outcome).toBe("SUCCESS");
        expect(result.mode).toBe("GEMINI");
        expect(result.model).toBe("gemini-1.5-flash");
        expect(result.text).toContain("[Gemini Live Smoke Response]");
      }

      expect(fakeHttpClient).toHaveBeenCalledTimes(6);
    });
  });
});
