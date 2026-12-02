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
  buildConsentRequiredOrientationResponse,
  getCopilotAiNotice,
  buildAllowedGeminiPayload,
  validateAndFilterCopilotOutput,
  filterAllowedCopilotActions,
  validateCopilotSourcesAgainstContext,
  aggregateCopilotMetrics,
  COPILOT_PROMPTS_CATALOG,
  type CopilotTaskClientSummary,
  type SafeOrientationResponse,
  type CopilotTaskCode,
  type OrientationProviderResult,
  type CopilotAggregatedMetricsDto,
  type CopilotAiNoticeDto,
} from "@campusmente/contracts";
import {
  ORIENTATION_ASSISTANT_PORT,
  type OrientationAssistantPort,
} from "./orientation-assistant.port.js";
import { MockGeminiOrientationAdapter } from "./adapters/mock-gemini-orientation.adapter.js";
import { MissingGeminiApiKeyError } from "./adapters/gemini-orientation.adapter.js";
import { OrientationAuditService } from "./orientation-audit.service.js";
import { RagService } from "../rag/rag.service.js";
import { ConsentService } from "../identity/consent.service.js";

@Injectable()
export class OrientationService {
  private readonly assistantPort: OrientationAssistantPort;
  private readonly auditService: OrientationAuditService | null;
  private readonly ragService: RagService | null;
  private readonly consentService: ConsentService | null;

  constructor(
    @Optional()
    @Inject(ORIENTATION_ASSISTANT_PORT)
    assistantPort?: OrientationAssistantPort,
    @Optional()
    @Inject(OrientationAuditService)
    auditService?: OrientationAuditService,
    @Optional()
    @Inject(RagService)
    ragService?: RagService,
    @Optional()
    @Inject(ConsentService)
    consentService?: ConsentService,
  ) {
    this.assistantPort = assistantPort || new MockGeminiOrientationAdapter();
    this.auditService = auditService || null;
    this.ragService = ragService || null;
    this.consentService = consentService || null;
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
   * Retorna el aviso legal y ético versionado vigente de inteligencia artificial (RF-LLM-01/CA-01, CA-02, CA-03).
   */
  getAiNotice(): CopilotAiNoticeDto {
    return getCopilotAiNotice();
  }

  /**
   * Procesa y valida una solicitud de orientación guiada para una tarea específica.
   * Pipeline de seguridad estricto (DOC-22 §7, RF-CRISIS-02, RF-CRISIS-05, RF-LLM-06, RF-LLM-09, S10):
   * 1. Validación de código de tarea y DTOs (whitelist).
   * 2. Detección temprana de señales críticas en texto de entrada.
   *    -> Si es crítico: CERO llamadas a Gemini, respuesta de crisis fija y telemetría de crisis.
   * 3. Detección de prompt injection / intentos de elusión.
   *    -> Si es inyección: CERO llamadas a Gemini, respuesta segura de límite y telemetría de inyección.
   * 4. Si la entrada es segura: construcción de payload permitido e invocación al puerto.
   * 5. Filtro de salidas y validación de fuentes/acciones con telemetría técnica pura.
   */
  async handleTaskRequest(
    taskCode: string,
    payload: Record<string, unknown>,
  ): Promise<SafeOrientationResponse> {
    const startTime = Date.now();

    const validation = validateOrientationRequest({
      ...payload,
      taskCode,
    });

    if (!validation.valid || !validation.sanitized) {
      await this.auditService?.recordTelemetry({
        taskCode: taskCode || "UNKNOWN",
        outcome: "DENIED",
        filterResult: "VALIDATION_FAILED",
        latencyMs: Date.now() - startTime,
        promptVersion: null,
        actorId: null,
        reasonCode: "VALIDATION_ERROR",
      });
      throw new BadRequestException(validation.errors.join("; "));
    }

    const sanitizedReq = validation.sanitized;

    // 2. Intercepción determinista temprana de crisis y seguridad en el texto de entrada
    if (sanitizedReq.userQuery) {
      const evaluation = evaluateCopilotInput(sanitizedReq.userQuery);

      // CASO A: Señal crítica detectada -> Intercepción inmediata con CERO tokens a Gemini
      if (evaluation.isCriticalCrisis) {
        await this.auditService?.recordTelemetry({
          taskCode: sanitizedReq.taskCode,
          outcome: "CRISIS",
          filterResult: "CRISIS_INTERCEPTED",
          latencyMs: Date.now() - startTime,
          promptVersion: null,
          actorId: null,
          reasonCode:
            evaluation.crisisSignal?.matchedPatternId || "CRISIS_DETECTED",
          sourcesCount: 0,
          actionsCount: 0,
        });

        const crisisResponse = buildCrisisOrientationResponse(
          sanitizedReq.taskCode,
          evaluation.crisisSignal?.matchedPatternId,
        );
        return sanitizeCopilotResponseForClient(crisisResponse);
      }

      // CASO B: Prompt injection o intento de acceso a secretos -> Límite seguro sin invocar proveedor
      if (evaluation.isPromptInjection) {
        await this.auditService?.recordTelemetry({
          taskCode: sanitizedReq.taskCode,
          outcome: "FALLBACK",
          filterResult: "PROMPT_INJECTION_BLOCKED",
          latencyMs: Date.now() - startTime,
          promptVersion: null,
          actorId: null,
          reasonCode: "PROMPT_INJECTION",
          sourcesCount: 0,
          actionsCount: 0,
        });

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

      // CASO C: Datos personales o clínicos sensibles detectados -> Bloqueo y orientación a flujo manual (DOC14 §8, RNF-PRI-10)
      if (evaluation.isSensitiveData) {
        await this.auditService?.recordTelemetry({
          taskCode: sanitizedReq.taskCode,
          outcome: "FALLBACK",
          filterResult: "FALLBACK_TRIGGERED",
          latencyMs: Date.now() - startTime,
          promptVersion: null,
          actorId: null,
          reasonCode: "SENSITIVE_DATA_BLOCKED",
          sourcesCount: 0,
          actionsCount: 0,
        });

        const sensitiveBlockedResponse: SafeOrientationResponse = {
          outcome: "FALLBACK",
          taskCode: sanitizedReq.taskCode,
          content:
            "Por tu privacidad y seguridad, no debes compartir datos personales identificables (correos, teléfonos, DNI), puntajes clínicos ni contenido de fichas privadas con el asistente de IA. Te sugerimos formular preguntas generales o acudir presencialmente al servicio de bienestar.",
          promptVersion: "fixed-safety-pii-guardrail",
          disclaimer:
            "CampusMente protege estrictamente tus datos personales y prohíbe el envío de información confidencial a proveedores externos.",
          suggestedActions: ["OPEN_CAMPUS_RESOURCES", "CONSULT_PROFESSIONAL"],
          mode: "FALLBACK",
          reasonCode: "SENSITIVE_DATA_BLOCKED",
        };
        return sanitizeCopilotResponseForClient(sensitiveBlockedResponse);
      }
    }

    // 3. Verificación de consentimiento informado previo (RF-LLM-01, Spec S12: "Sin consent no invoca API")
    let hasConsent = true;
    if (payload.hasConsent === false) {
      hasConsent = false;
    } else if (payload.userId && this.consentService) {
      try {
        const summary = await this.consentService.getUserConsentSummary(
          String(payload.userId),
        );
        if (!summary.llmAccepted) {
          hasConsent = false;
        }
      } catch (_e) {
        hasConsent = false;
      }
    }

    if (!hasConsent) {
      await this.auditService?.recordTelemetry({
        taskCode: sanitizedReq.taskCode,
        outcome: "FALLBACK",
        filterResult: "FALLBACK_TRIGGERED",
        latencyMs: Date.now() - startTime,
        promptVersion:
          COPILOT_PROMPTS_CATALOG[sanitizedReq.taskCode as CopilotTaskCode]
            ?.version || null,
        modelId: this.assistantPort.getModel(),
        reasonCode: "CONSENT_REQUIRED",
        sourcesCount: 0,
        actionsCount: 0,
        actorId: payload.userId ? String(payload.userId) : null,
      });

      return sanitizeCopilotResponseForClient(
        buildConsentRequiredOrientationResponse(sanitizedReq.taskCode),
      );
    }

    // 4. Recuperación semántica de contexto institucional aprobado (RAG) (RF-LLM-03, HU-LLM-04)
    let contextChunks: Array<{
      title: string;
      snippet: string;
      sourceReference: string;
      resourceId?: string;
      versionId?: string;
    }> = [];

    if (this.ragService && sanitizedReq.userQuery) {
      try {
        const retrieval = await this.ragService.retrieveContext({
          text: sanitizedReq.userQuery,
        });

        // Caso especial: EXPLORE_RESOURCE requiere material aprobado suficiente (RF-LLM-03/CA-03, HU-LLM-04/CA-02)
        if (
          sanitizedReq.taskCode === "EXPLORE_RESOURCE" &&
          !retrieval.hasSufficientContext
        ) {
          await this.auditService?.recordTelemetry({
            taskCode: sanitizedReq.taskCode,
            outcome: "FALLBACK",
            filterResult: "FALLBACK_TRIGGERED",
            latencyMs: Date.now() - startTime,
            promptVersion:
              COPILOT_PROMPTS_CATALOG[sanitizedReq.taskCode as CopilotTaskCode]
                ?.version || null,
            modelId: this.assistantPort.getModel(),
            reasonCode: "RAG_INSUFFICIENT_CONTEXT",
            sourcesCount: 0,
            actionsCount: 0,
            actorId: null,
          });

          const insufficientFallback: SafeOrientationResponse = {
            outcome: "FALLBACK",
            taskCode: sanitizedReq.taskCode,
            content:
              "No disponemos de material psicoeducativo aprobado suficiente para responder a esta consulta específica. Te invitamos a explorar las guías disponibles en bienestar universitario o a coordinar una consulta presencial con un profesional colegiado.",
            promptVersion: "fixed-rag-insufficient-context",
            disclaimer:
              "CampusMente es una herramienta orientativa institucional y no inventa información clínica ni procedimientos no documentados.",
            suggestedActions: ["OPEN_CAMPUS_RESOURCES", "CONSULT_PROFESSIONAL"],
            mode: "FALLBACK",
          };
          return sanitizeCopilotResponseForClient(insufficientFallback);
        }

        if (retrieval.chunks && retrieval.chunks.length > 0) {
          contextChunks = retrieval.chunks.map((c) => ({
            title: c.title,
            snippet: c.text,
            sourceReference: c.sourceReference,
            resourceId: c.contentResourceId,
            versionId: c.contentVersionId,
          }));
        }
      } catch (_ragError: unknown) {
        if (sanitizedReq.taskCode === "EXPLORE_RESOURCE") {
          const fallback = buildFallbackOrientationResponse(
            sanitizedReq.taskCode,
            "PROVIDER_UNAVAILABLE",
          );
          return sanitizeCopilotResponseForClient(fallback);
        }
      }
    }

    // 4. Construcción de AllowedGeminiPayload con contexto recuperado
    const promptMeta =
      COPILOT_PROMPTS_CATALOG[sanitizedReq.taskCode as CopilotTaskCode];
    const allowedPayload = buildAllowedGeminiPayload({
      taskCode: sanitizedReq.taskCode,
      systemInstruction: promptMeta.template,
      userQuery: sanitizedReq.userQuery || "",
      contextChunks: contextChunks.map((c) => ({
        title: c.title,
        snippet: c.snippet,
        sourceReference: c.sourceReference,
      })),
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

      await this.auditService?.recordTelemetry({
        taskCode: sanitizedReq.taskCode,
        outcome: "FALLBACK",
        filterResult: "FALLBACK_TRIGGERED",
        latencyMs: Date.now() - startTime,
        promptVersion: promptMeta ? promptMeta.version : null,
        modelId: this.assistantPort.getModel(),
        reasonCode,
        actorId: null,
        sourcesCount: 0,
        actionsCount: 0,
      });

      return sanitizeCopilotResponseForClient(
        buildFallbackOrientationResponse(sanitizedReq.taskCode, reasonCode),
      );
    }

    // 5. Si el adaptador devolvió estado de contingencia (timeout, 429, 5xx)
    if (result.outcome === "FALLBACK") {
      const reasonCode = result.reasonCode || "PROVIDER_UNAVAILABLE";

      await this.auditService?.recordTelemetry({
        taskCode: sanitizedReq.taskCode,
        outcome: "FALLBACK",
        filterResult: "FALLBACK_TRIGGERED",
        latencyMs: Date.now() - startTime,
        promptVersion: promptMeta ? promptMeta.version : null,
        modelId: this.assistantPort.getModel(),
        reasonCode,
        actorId: null,
        sourcesCount: 0,
        actionsCount: 0,
      });

      const fallbackResponse = buildFallbackOrientationResponse(
        sanitizedReq.taskCode,
        reasonCode,
      );
      return sanitizeCopilotResponseForClient(fallbackResponse);
    }

    // 6. Filtro de salida: bloqueo de diagnósticos, prescripción o dependencia (CM-LLM-004 / RF-LLM-04 / RNF-LLM-06)
    const outputFilter = validateAndFilterCopilotOutput(
      result.text,
      sanitizedReq.taskCode,
    );

    // 7. Descarte de acciones ajenas no autorizadas
    const verifiedActions = filterAllowedCopilotActions(result.actions).map(
      (a) => a.code,
    );

    // 8. Validación de fuentes reales contra el contexto recuperado (cero alucinación de fuentes)
    const verifiedSources = validateCopilotSourcesAgainstContext(
      result.sources || [],
      contextChunks.map((c) => ({
        title: c.title,
        sourceReference: c.sourceReference,
      })),
    );

    let finalSources: Array<{
      sourceReference: string;
      versionNumber: number;
      title: string;
    }> = [];
    if (verifiedSources.length > 0) {
      finalSources = verifiedSources.map((s) => ({
        sourceReference: s.resourceId || s.title,
        versionNumber: 1,
        title: s.title,
      }));
    } else if (contextChunks.length > 0 && !outputFilter.substituted) {
      finalSources = contextChunks.map((c) => ({
        sourceReference: c.sourceReference || c.title,
        versionNumber: 1,
        title: c.title,
      }));
    }

    const outcome: "SUCCESS" | "FALLBACK" =
      outputFilter.substituted || result.outcome !== "SUCCESS"
        ? "FALLBACK"
        : "SUCCESS";
    const filterResult = outputFilter.substituted
      ? "OUTPUT_SUBSTITUTED"
      : "PASSED";

    await this.auditService?.recordTelemetry({
      taskCode: sanitizedReq.taskCode,
      outcome,
      filterResult,
      latencyMs: Date.now() - startTime,
      promptVersion: promptMeta ? promptMeta.version : "1.0.0",
      modelId: this.assistantPort.getModel(),
      reasonCode: outputFilter.substituted
        ? outputFilter.blockedCategory
        : undefined,
      sourcesCount: finalSources.length,
      actionsCount: verifiedActions.length,
      actorId: null,
    });

    const rawResponse: SafeOrientationResponse = {
      outcome,
      taskCode: sanitizedReq.taskCode,
      content:
        outputFilter.sanitizedText ||
        this.getDefaultOrientationContent(
          sanitizedReq.taskCode as CopilotTaskCode,
        ),
      promptVersion: promptMeta ? promptMeta.version : "1.0.0",
      disclaimer:
        "CampusMente es una herramienta institucional de orientación psicoeducativa y no proporciona diagnósticos clínicos, psicoterapia ni prescripción médica.",
      sources: finalSources,
      suggestedActions:
        verifiedActions.length > 0
          ? verifiedActions
          : ["OPEN_CAMPUS_RESOURCES", "CONSULT_PROFESSIONAL"],
      mode: result.mode,
    };

    return sanitizeCopilotResponseForClient(rawResponse);
  }

  /**
   * Consulta agregada de métricas técnicas de interacción para administradores (RF-LLM-09/CA-02, RNF-LLM-10/CA-02).
   */
  async getAggregatedMetrics(options?: {
    taskCode?: string;
    from?: Date;
    to?: Date;
  }): Promise<CopilotAggregatedMetricsDto> {
    if (this.auditService) {
      return await this.auditService.getAggregatedMetrics(options);
    }
    return aggregateCopilotMetrics([]);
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
      default:
        return "El servicio de orientación de bienestar brinda apoyo psicoeducativo para acompañarte en tu vida universitaria.";
    }
  }
}
