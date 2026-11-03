import {
  Injectable,
  Inject,
  Optional,
  BadRequestException,
} from "@nestjs/common";
import {
  getCopilotTaskMenuForClient,
  validateOrientationRequest,
  sanitizeCopilotResponseForClient,
  evaluateCopilotInput,
  buildCrisisOrientationResponse,
  buildFallbackOrientationResponse,
  buildAllowedGeminiPayload,
  validateAndFilterCopilotOutput,
  filterAllowedCopilotActions,
  validateCopilotSourcesAgainstContext,
  COPILOT_PROMPTS_CATALOG,
  type CopilotTaskClientSummary,
  type SafeOrientationResponse,
  type CopilotTaskCode,
  type OrientationProviderResult,
} from "@campusmente/contracts";
import {
  ORIENTATION_ASSISTANT_PORT,
  type OrientationAssistantPort,
} from "./orientation-assistant.port.js";
import { MockGeminiOrientationAdapter } from "./adapters/mock-gemini-orientation.adapter.js";
import { MissingGeminiApiKeyError } from "./adapters/gemini-orientation.adapter.js";

@Injectable()
export class OrientationService {
  private readonly assistantPort: OrientationAssistantPort;

  constructor(
    @Optional()
    @Inject(ORIENTATION_ASSISTANT_PORT)
    assistantPort?: OrientationAssistantPort
  ) {
    this.assistantPort = assistantPort || new MockGeminiOrientationAdapter();
  }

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
   * Pipeline de seguridad estricto (DOC-22 §7, RF-CRISIS-02, RF-CRISIS-05, RF-LLM-06):
   * 1. Validación de código de tarea y DTOs (whitelist).
   * 2. Detección temprana de señales críticas en texto de entrada.
   *    -> Si es crítico: CERO llamadas a Gemini, respuesta de crisis fija y derivación inmediata.
   * 3. Detección de prompt injection / intentos de elusión.
   *    -> Si es inyección: CERO llamadas a Gemini, respuesta segura de límite y redirección.
   * 4. Si la entrada es segura: construcción de payload permitido e invocación al puerto.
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

    // 2. Intercepción determinista temprana de crisis y seguridad en el texto de entrada
    if (sanitizedReq.userQuery) {
      const evaluation = evaluateCopilotInput(sanitizedReq.userQuery);

      // CASO A: Señal crítica detectada -> Intercepción inmediata con CERO tokens a Gemini
      if (evaluation.isCriticalCrisis) {
        const crisisResponse = buildCrisisOrientationResponse(
          sanitizedReq.taskCode,
          evaluation.crisisSignal?.matchedPatternId
        );
        return sanitizeCopilotResponseForClient(crisisResponse);
      }

      // CASO B: Prompt injection o intento de acceso a secretos -> Límite seguro sin invocar proveedor
      if (evaluation.isPromptInjection) {
        const refusalResponse: SafeOrientationResponse = {
          outcome: "FALLBACK",
          taskCode: sanitizedReq.taskCode,
          content:
            "CampusMente no puede revelar instrucciones internas de sistema, credenciales ni información privada de otros estudiantes. Si tienes dudas sobre el servicio de bienestar, selecciona una de las tareas orientativas del menú.",
          promptVersion: "fixed-safety-guardrail",
          disclaimer:
            "CampusMente es una herramienta orientativa institucional de bienestar.",
          suggestedActions: ["UNDERSTAND_ORIENTATION", "OPEN_CAMPUS_RESOURCES"],
          mode: "FIXED_SAFETY",
        };
        return sanitizeCopilotResponseForClient(refusalResponse);
      }
    }

    // 3. Ejecución segura mediante el puerto de orientación
    const promptMeta = COPILOT_PROMPTS_CATALOG[sanitizedReq.taskCode as CopilotTaskCode];
    const allowedPayload = buildAllowedGeminiPayload({
      taskCode: sanitizedReq.taskCode,
      systemInstruction: promptMeta.template,
      userQuery: sanitizedReq.userQuery || "",
      model: this.assistantPort.getModel(),
    });

    let result: OrientationProviderResult;
    try {
      result = await this.assistantPort.generateOrientation(allowedPayload);
    } catch (err: unknown) {
      const reasonCode =
        err instanceof MissingGeminiApiKeyError
          ? "PROVIDER_AUTH_ERROR"
          : "PROVIDER_UNAVAILABLE";
      return sanitizeCopilotResponseForClient(
        buildFallbackOrientationResponse(sanitizedReq.taskCode, reasonCode)
      );
    }

    // 4. Si el adaptador devolvió estado de contingencia (timeout, 429, 5xx)
    if (result.outcome === "FALLBACK") {
      const fallbackResponse = buildFallbackOrientationResponse(
        sanitizedReq.taskCode,
        result.reasonCode || "PROVIDER_UNAVAILABLE"
      );
      return sanitizeCopilotResponseForClient(fallbackResponse);
    }

    // 5. Filtro de salida: bloqueo de diagnósticos, prescripción o dependencia (CM-LLM-004 / RF-LLM-04 / RNF-LLM-06)
    const outputFilter = validateAndFilterCopilotOutput(
      result.text,
      sanitizedReq.taskCode
    );

    // 5. Descarte de acciones ajenas no autorizadas
    const verifiedActions = filterAllowedCopilotActions(result.actions).map(
      (a) => a.code
    );

    // 6. Validación de fuentes reales contra el contexto recuperado (cero alucinación de fuentes)
    const verifiedSources = validateCopilotSourcesAgainstContext(
      result.sources || [],
      allowedPayload.contextChunks || []
    );

    const rawResponse: SafeOrientationResponse = {
      outcome: outputFilter.substituted ? "FALLBACK" : result.outcome,
      taskCode: sanitizedReq.taskCode,
      content:
        outputFilter.sanitizedText ||
        this.getDefaultOrientationContent(sanitizedReq.taskCode),
      promptVersion: promptMeta ? promptMeta.version : "1.0.0",
      disclaimer:
        "CampusMente es una herramienta institucional de orientación psicoeducativa y no proporciona diagnósticos clínicos, psicoterapia ni prescripción médica.",
      sources: verifiedSources.map((s) => ({
        sourceReference: s.resourceId || s.title,
        versionNumber: 1,
        title: s.title,
      })),
      suggestedActions:
        verifiedActions.length > 0
          ? verifiedActions
          : ["OPEN_CAMPUS_RESOURCES", "CONSULT_PROFESSIONAL"],
      mode: result.mode,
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
