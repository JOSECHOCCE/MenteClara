import { Injectable } from "@nestjs/common";
import {
  assertSafeGeminiPayload,
  type AllowedGeminiPayload,
  type OrientationProviderResult,
} from "@campusmente/contracts";
import type { OrientationAssistantPort } from "../orientation-assistant.port.js";

@Injectable()
export class MockGeminiOrientationAdapter implements OrientationAssistantPort {
  private readonly model: string;

  constructor(model = "synthetic-gemini-mock") {
    this.model = model;
  }

  getMode(): "MOCK" | "GEMINI" {
    return "MOCK";
  }

  getModel(): string {
    return this.model;
  }

  async generateOrientation(
    payload: AllowedGeminiPayload,
  ): Promise<OrientationProviderResult> {
    // 1. Verificación estricta de whitelist y ausencia de PII/salud
    assertSafeGeminiPayload(payload);

    // 2. Generación determinista sintética sin dependencias de red externas
    const text = this.getDeterministicMockText(payload);

    const sources = (payload.contextChunks || []).map((c, index) => ({
      resourceId: `res-mock-${index + 1}`,
      versionId: `ver-mock-${index + 1}`,
      title: c.title,
    }));

    return {
      outcome: "SUCCESS",
      taskCode: payload.taskCode,
      text,
      sources,
      actions: [
        { code: "OPEN_CAMPUS_RESOURCES" },
        { code: "CONSULT_PROFESSIONAL" },
      ],
      mode: "MOCK",
      model: this.model,
    };
  }

  private getDeterministicMockText(payload: AllowedGeminiPayload): string {
    switch (payload.taskCode) {
      case "UNDERSTAND_ORIENTATION":
        return `[Respuesta Mock Sintética] El servicio de bienestar orienta y acompaña al estudiante. Consulta recibida: "${payload.userQuery}".`;
      case "KNOW_VISIT_PROCESS":
        return `[Respuesta Mock Sintética] La primera consulta presencial dura 45 minutos y garantiza estricta confidencialidad. Consulta: "${payload.userQuery}".`;
      case "PREPARE_VISIT":
        return `[Respuesta Mock Sintética] Organiza tus motivos principales para reflexionar con el psicólogo. Consulta: "${payload.userQuery}".`;
      case "ORGANIZE_QUESTIONS":
        return `[Respuesta Mock Sintética] Preguntas clave sugeridas sobre confidencialidad, frecuencia y objetivos. Consulta: "${payload.userQuery}".`;
      case "EXPLORE_RESOURCE":
        return `[Respuesta Mock Sintética] Información extraída del recurso institucional disponible. Consulta: "${payload.userQuery}".`;
      case "GUIDED_BASIC_EXERCISE":
        return `[Respuesta Mock Sintética] Inhala en 4 tiempos, retén 2 tiempos y exhala en 6 tiempos. Técnica de calma. Consulta: "${payload.userQuery}".`;
    }
  }
}
