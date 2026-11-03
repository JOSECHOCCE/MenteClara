import { Injectable } from "@nestjs/common";
import {
  assertSafeGeminiPayload,
  type AllowedGeminiPayload,
  type OrientationProviderResult,
} from "@campusmente/contracts";
import type { OrientationAssistantPort } from "../orientation-assistant.port.js";

export class MissingGeminiApiKeyError extends Error {
  constructor() {
    super(
      "[Seguridad Gemini] GEMINI_API_KEY no está configurada o es vacía. Ejecución en modo real bloqueada (RNF-MOD-04 / CM-LLM-011)."
    );
    this.name = "MissingGeminiApiKeyError";
  }
}

export interface GeminiAdapterOptions {
  apiKey?: string;
  model?: string;
  httpClient?: typeof fetch;
  baseUrl?: string;
}

@Injectable()
export class GeminiOrientationAdapter implements OrientationAssistantPort {
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly httpClient: typeof fetch;
  private readonly baseUrl: string;

  constructor(options: GeminiAdapterOptions = {}) {
    this.apiKey = options.apiKey || process.env.GEMINI_API_KEY;
    this.model = options.model || process.env.GEMINI_MODEL || "gemini-1.5-flash";
    this.httpClient = options.httpClient || fetch;
    this.baseUrl =
      options.baseUrl || "https://generativelanguage.googleapis.com/v1beta";
  }

  getMode(): "MOCK" | "GEMINI" {
    return "GEMINI";
  }

  getModel(): string {
    return this.model;
  }

  async generateOrientation(
    payload: AllowedGeminiPayload
  ): Promise<OrientationProviderResult> {
    // 1. Verificación estricta de whitelist y ausencia de PII/salud
    assertSafeGeminiPayload(payload);

    // 2. Control de credenciales: bloqueo cerrado si falta la API Key
    if (!this.apiKey || this.apiKey.trim() === "" || this.apiKey === "test-missing") {
      throw new MissingGeminiApiKeyError();
    }

    // 3. Ensamblar contenido respetando aislamiento
    let fullUserContent = `Consulta del estudiante: "${payload.userQuery}"`;
    if (payload.contextChunks && payload.contextChunks.length > 0) {
      const contextSummary = payload.contextChunks
        .map((c) => `- [${c.sourceReference}] ${c.title}: ${c.snippet}`)
        .join("\n");
      fullUserContent = `Información institucional de contexto aprobada:\n${contextSummary}\n\n${fullUserContent}`;
    }

    const requestBody = {
      system_instruction: {
        parts: [{ text: payload.systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: fullUserContent }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 800,
      },
    };

    const targetUrl = `${this.baseUrl}/models/${this.model}:generateContent?key=${this.apiKey}`;

    const response = await this.httpClient(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `[Gemini API Error] Código ${response.status}: ${errorText}`
      );
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const candidateText =
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Orientación completada.";

    const sources = (payload.contextChunks || []).map((c, idx) => ({
      resourceId: `res-gemini-${idx + 1}`,
      versionId: `ver-gemini-${idx + 1}`,
      title: c.title,
    }));

    return {
      outcome: "SUCCESS",
      taskCode: payload.taskCode,
      text: candidateText,
      sources,
      actions: [{ code: "OPEN_CAMPUS_RESOURCES" }, { code: "CONSULT_PROFESSIONAL" }],
      mode: "GEMINI",
      model: this.model,
    };
  }
}

