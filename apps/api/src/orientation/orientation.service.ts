import { Injectable, BadRequestException } from "@nestjs/common";
import {
  getCopilotTaskMenuForClient,
  validateOrientationRequest,
  sanitizeCopilotResponseForClient,
  COPILOT_PROMPTS_CATALOG,
  type CopilotTaskClientSummary,
  type SafeOrientationResponse,
  type CopilotTaskCode,
} from "@campusmente/contracts";

@Injectable()
export class OrientationService {
  /**
   * Retorna el catálogo seguro de tareas autorizadas del copiloto para la interfaz estudiantil.
   * Excluye expresamente cualquier texto de prompt de sistema, API keys o instrucciones internas.
   * RF-LLM-02/CA-01, HU-LLM-02/CA-01, RNF-LLM-04/CA-03.
   */
  getTasksMenu(): CopilotTaskClientSummary[] {
    return getCopilotTaskMenuForClient();
  }

  /**
   * Procesa y valida una solicitud de orientación guiada para una tarea específica.
   * Aplica validación estricta de código autorizado, longitud máxima y bloqueo de inyección clínica.
   * RF-LLM-02/CA-02, RF-LLM-04, RNF-LLM-04, DEC-P04.
   */
  async handleTaskRequest(
    taskCode: string,
    payload: Record<string, unknown>
  ): Promise<SafeOrientationResponse> {
    const validation = validateOrientationRequest({
      ...payload,
      taskCode,
    });

    if (!validation.valid || !validation.sanitized) {
      throw new BadRequestException(validation.errors.join("; "));
    }

    const sanitizedReq = validation.sanitized;
    const promptMeta = COPILOT_PROMPTS_CATALOG[sanitizedReq.taskCode as CopilotTaskCode];

    // Respuesta segura de orientación determinista / inicial para CM-LLM-001
    const rawResponse: SafeOrientationResponse = {
      taskCode: sanitizedReq.taskCode,
      content: this.getDefaultOrientationContent(sanitizedReq.taskCode),
      promptVersion: promptMeta ? promptMeta.version : "1.0.0",
      disclaimer:
        "CampusMente es una herramienta institucional de orientación psicoeducativa y no proporciona diagnósticos clínicos, psicoterapia ni prescripción médica.",
      suggestedActions: ["OPEN_CAMPUS_RESOURCES", "CONSULT_PROFESSIONAL"],
    };

    return sanitizeCopilotResponseForClient(rawResponse);
  }

  private getDefaultOrientationContent(taskCode: CopilotTaskCode): string {
    switch (taskCode) {
      case "UNDERSTAND_ORIENTATION":
        return "El servicio de orientación de bienestar brinda apoyo psicoeducativo para acompañarte en tu vida universitaria, facilitando herramientas prácticas y canalizando consultas con profesionales colegiados.";
      case "KNOW_VISIT_PROCESS":
        return "La primera consulta presencial dura aproximadamente 45 a 50 minutos. Es un espacio confidencial donde un profesional del bienestar escuchará tus inquietudes y acordará contigo los próximos pasos.";
      case "PREPARE_VISIT":
        return "Para tu primera consulta, es útil identificar qué situación te genera mayor inquietud en este momento y qué esperas lograr con el apoyo profesional.";
      case "ORGANIZE_QUESTIONS":
        return "Puedes formular preguntas sobre la confidencialidad, la frecuencia de las citas y las técnicas recomendadas para tu bienestar cotidiano.";
      case "EXPLORE_RESOURCE":
        return "Este recurso de psicoeducación ofrece pautas y herramientas validadas por los profesionales de bienestar institucional.";
      case "GUIDED_BASIC_EXERCISE":
        return "Iniciaremos con una respiración diafragmática simple: inhala suavemente en 4 tiempos, mantén 2 tiempos y exhala lentamente en 6 tiempos.";
    }
  }
}

