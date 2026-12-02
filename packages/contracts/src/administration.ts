import { createHash } from "node:crypto";
import type { ValidationResult } from "./embeddings.js";
import { UserRole } from "./index.js";

/**
 * Cláusula de descargo legal obligatoria conforme a la Ley N° 30947 (RF-ADMIN-03/CA-03, DOC-22 §8)
 */
export const NON_CLINICAL_POPULATION_DISCLAIMER =
  "Estas métricas corresponden al uso y volumen operativo de la plataforma y no constituyen diagnóstico epidemiológico ni poblacional de salud mental conforme a la Ley N° 30947.";

/**
 * Catálogo cerrado de eventos operativos medibles en la plataforma (RF-ADMIN-03, RNF-OBS-02)
 */
export enum MetricEventCode {
  ASSESSMENT_STARTED = "ASSESSMENT_STARTED",
  ASSESSMENT_COMPLETED = "ASSESSMENT_COMPLETED",
  RESOURCE_ACCESSED = "RESOURCE_ACCESSED",
  SIMULATOR_ACCESSED = "SIMULATOR_ACCESSED",
  PREPARATION_SHEET_CREATED = "PREPARATION_SHEET_CREATED",
  QR_PASS_GENERATED = "QR_PASS_GENERATED",
  QR_PASS_CONSULTED = "QR_PASS_CONSULTED",
  QR_PASS_REVOKED = "QR_PASS_REVOKED",
  QR_PASS_ATTENDED = "QR_PASS_ATTENDED",
  COPILOT_INTERACTION_RECORDED = "COPILOT_INTERACTION_RECORDED",
  COPILOT_CRISIS_INTERCEPTED = "COPILOT_CRISIS_INTERCEPTED",
  SYSTEM_MODULE_ERROR = "SYSTEM_MODULE_ERROR",
}

/**
 * Módulos del sistema que generan telemetría y métricas de uso (RNF-OBS-02)
 */
export enum MetricModuleCode {
  ASSESSMENT = "ASSESSMENT",
  SIMULATOR = "SIMULATOR",
  LIBRARY = "LIBRARY",
  PREPARATION = "PREPARATION",
  QR = "QR",
  COPILOT = "COPILOT",
  SYSTEM = "SYSTEM",
}

/**
 * Origen del evento operativo (S1)
 */
export enum MetricSourceCode {
  DIRECT = "DIRECT",
  DRAFT = "DRAFT",
  SYSTEM = "SYSTEM",
  BATCH = "BATCH",
}

/**
 * Expresión regular canónica para el formato de eventId de métricas ('evt_<hex32..64>') (S2)
 */
export const CANONICAL_METRIC_EVENT_ID_REGEX = /^evt_[a-f0-9]{32,64}$/;

/**
 * Valida si un string sigue la definición canónica de identificador de evento de métrica
 */
export function isCanonicalMetricEventId(eventId: string): boolean {
  return (
    typeof eventId === "string" &&
    CANONICAL_METRIC_EVENT_ID_REGEX.test(eventId.trim())
  );
}

/**
 * Campos autorizados en el payload de registro de evento (S2: extra campos rechazados)
 */
export const ALLOWED_METRIC_EVENT_KEYS = new Set([
  "eventId",
  "eventCode",
  "module",
  "source",
  "entityId",
  "actorHash",
  "facultyCode",
  "campus",
  "metadata",
  "occurredAt",
]);

/**
 * Error lanzado ante intentos de incluir texto psicológico, diagnósticos, respuestas o PII en métricas (S1, RF-ADMIN-03)
 */
export class ProhibitedMetricPayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProhibitedMetricPayloadError";
  }
}

/**
 * Error lanzado ante rangos de fechas inválidos para consultas de métricas
 */
export class InvalidMetricPeriodError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidMetricPeriodError";
  }
}

/**
 * DTO para registrar un evento operativo de uso
 */
export interface RecordMetricEventDto {
  eventId?: string;
  eventCode: MetricEventCode;
  module: MetricModuleCode;
  source?: MetricSourceCode;
  entityId?: string;
  actorHash?: string;
  facultyCode?: string;
  campus?: string;
  metadata?: Record<string, unknown>;
  occurredAt?: string;
}

/**
 * DTO para consulta de métricas por período
 */
export interface MetricSummaryQueryDto {
  startDate: string;
  endDate: string;
  module?: MetricModuleCode;
  facultyCode?: string;
  campus?: string;
  format?: "csv" | "json";
}

/**
 * Lista blanca de parámetros de consulta permitidos en filtros de métricas (CM-ADM-006 / S6 / RF-ADMIN-05)
 */
export const ALLOWED_METRIC_QUERY_KEYS = new Set([
  "startDate",
  "endDate",
  "module",
  "facultyCode",
  "campus",
  "format",
]);

/**
 * Umbral mínimo de usuarios distintos para el criterio demo de k-anonimato y supresión de grupos pequeños (DOC-22 §8 / CM-ADM-003 / S3)
 */
export const K_ANONYMITY_THRESHOLD = 10;

/**
 * Etiqueta mostrada para grupos pequeños suprimidos primariamente (< 10)
 */
export const SUPPRESSED_DISPLAY_LABEL = "< 10";

/**
 * Etiqueta mostrada para grupos suprimidos secundariamente para prevenir inferencia por diferencia residual
 */
export const RESIDUAL_PROTECTION_LABEL = "PROTEGIDO_RESIDUAL";

/**
 * Entrada de desglose agrupado con k-anonimato y supresión de grupos pequeños (RNF-PRI-07, CM-ADM-003)
 */
export interface MetricGroupEntryDto {
  key: string;
  totalEvents: number;
  uniqueUsersCount: number | null;
  suppressed: boolean;
  displayValue: string | number;
  suppressionReason?: "PRIMARY_SMALL_GROUP" | "RESIDUAL_DIFFERENCE_PROTECTION";
}

/**
 * DTO para respuesta agregada de métricas con salvaguardas k-anónimas y no inferencia por filtros (CM-ADM-003)
 */
export interface MetricAggregatedSummaryDto {
  period: {
    startDate: string;
    endDate: string;
  };
  disclaimer: string;
  isSuppressed: boolean;
  uniqueUsersCount: number | null;
  displayUsersCount: string | number;
  totals: Partial<Record<MetricEventCode, number>>;
  byModule: Partial<
    Record<
      MetricModuleCode,
      {
        totalEvents: number;
        errors: number;
        avgLatencyMs?: number;
      }
    >
  >;
  byFaculty?: MetricGroupEntryDto[];
  byCampus?: MetricGroupEntryDto[];
  generatedAt: string;
}

/**
 * Modelo de vista seguro para el panel de visualización administrativa (CM-ADM-004 / S4 / HU-ADMIN-03)
 */
export interface DashboardMetricsViewModel {
  period: {
    startDate: string;
    endDate: string;
    label: string;
  };
  legalDisclaimer: string;
  kAnonymityNotice: string;
  cards: {
    totalUsers: {
      label: string;
      value: string | number;
      isSuppressed: boolean;
    };
    assessmentsStarted: { label: string; value: number };
    assessmentsCompleted: { label: string; value: number };
    simulatorSessions: { label: string; value: number };
    resourcesConsulted: { label: string; value: number };
    qrPassesGenerated: { label: string; value: number };
    qrPassesConsulted: { label: string; value: number };
    qrPassesAttended: { label: string; value: number };
    copilotInteractions: { label: string; value: number };
  };
  modulesObservability: Array<{
    module: MetricModuleCode;
    label: string;
    totalEvents: number;
    errors: number;
    avgLatencyMs: number | string;
  }>;
  demographics: {
    faculties: Array<{
      key: string;
      label: string;
      displayValue: string | number;
      isSuppressed: boolean;
      suppressionReason?: string;
    }>;
    campuses: Array<{
      key: string;
      label: string;
      displayValue: string | number;
      isSuppressed: boolean;
      suppressionReason?: string;
    }>;
  };
  generatedAt: string;
}

/**
 * Transforma un resumen agregado en un modelo de vista seguro para el panel administrativo.
 * Regla S4: "UI reproduce payload agregado; grupos ocultos no se vuelven cero; admin no obtiene detalle individual".
 */
export function buildDashboardMetricsViewModel(
  summary: MetricAggregatedSummaryDto,
): DashboardMetricsViewModel {
  const start = new Date(summary.period.startDate).toLocaleDateString("es-PE");
  const end = new Date(summary.period.endDate).toLocaleDateString("es-PE");

  const moduleLabels: Record<MetricModuleCode, string> = {
    [MetricModuleCode.ASSESSMENT]: "Evaluaciones e Instrumentos",
    [MetricModuleCode.SIMULATOR]: "Simulador de Primera Consulta",
    [MetricModuleCode.LIBRARY]: "Biblioteca de Psicoeducación",
    [MetricModuleCode.PREPARATION]: "Fichas de Preparación",
    [MetricModuleCode.QR]: "Pases QR Voluntarios",
    [MetricModuleCode.COPILOT]: "Copiloto de Orientación",
    [MetricModuleCode.SYSTEM]: "Infraestructura del Sistema",
  };

  const modulesObservability = Object.values(MetricModuleCode).map((mod) => {
    const data = summary.byModule[mod];
    return {
      module: mod,
      label: moduleLabels[mod] || mod,
      totalEvents: data?.totalEvents || 0,
      errors: data?.errors || 0,
      avgLatencyMs:
        data?.avgLatencyMs !== undefined ? `${data.avgLatencyMs} ms` : "N/D",
    };
  });

  // Regla S4: Grupos ocultos no se vuelven cero (se muestran con etiqueta de supresión, jamás como 0)
  const mapGroup = (g: MetricGroupEntryDto) => {
    let displayVal: string | number = g.displayValue;
    if (g.suppressed) {
      // Garantía estricta S4: bajo ninguna circunstancia un grupo oculto puede convertirse en 0 o "0"
      displayVal =
        g.suppressionReason === "RESIDUAL_DIFFERENCE_PROTECTION"
          ? RESIDUAL_PROTECTION_LABEL
          : SUPPRESSED_DISPLAY_LABEL;
    }
    return {
      key: g.key,
      label: g.key.replace(/_/g, " "),
      displayValue: displayVal,
      isSuppressed: g.suppressed,
      suppressionReason: g.suppressionReason,
    };
  };

  const faculties = (summary.byFaculty || []).map(mapGroup);
  const campuses = (summary.byCampus || []).map(mapGroup);

  const viewModel: DashboardMetricsViewModel = {
    period: {
      startDate: summary.period.startDate,
      endDate: summary.period.endDate,
      label: `${start} — ${end}`,
    },
    legalDisclaimer: summary.disclaimer,
    kAnonymityNotice:
      "Por protección de privacidad estudiantil (Ley N° 29733 / DOC-22 §8), los grupos demográficos con menos de 10 usuarios distintos se encuentran suprimidos (< 10).",
    cards: {
      totalUsers: {
        label: "Usuarios Únicos Estimados",
        value: summary.displayUsersCount,
        isSuppressed: summary.isSuppressed,
      },
      assessmentsStarted: {
        label: "Evaluaciones Iniciadas",
        value: summary.totals[MetricEventCode.ASSESSMENT_STARTED] || 0,
      },
      assessmentsCompleted: {
        label: "Evaluaciones Completadas",
        value: summary.totals[MetricEventCode.ASSESSMENT_COMPLETED] || 0,
      },
      simulatorSessions: {
        label: "Uso de Simulador",
        value: summary.totals[MetricEventCode.SIMULATOR_ACCESSED] || 0,
      },
      resourcesConsulted: {
        label: "Recursos Psicoeducativos",
        value: summary.totals[MetricEventCode.RESOURCE_ACCESSED] || 0,
      },
      qrPassesGenerated: {
        label: "Pases QR Generados",
        value: summary.totals[MetricEventCode.QR_PASS_GENERATED] || 0,
      },
      qrPassesConsulted: {
        label: "Pases QR Consultados",
        value: summary.totals[MetricEventCode.QR_PASS_CONSULTED] || 0,
      },
      qrPassesAttended: {
        label: "Atenciones Registradas",
        value: summary.totals[MetricEventCode.QR_PASS_ATTENDED] || 0,
      },
      copilotInteractions: {
        label: "Interacciones del Copiloto",
        value:
          summary.totals[MetricEventCode.COPILOT_INTERACTION_RECORDED] || 0,
      },
    },
    modulesObservability,
    demographics: {
      faculties,
      campuses,
    },
    generatedAt: summary.generatedAt,
  };

  assertDashboardExcludesIndividualDetail(viewModel);
  return viewModel;
}

/**
 * Validador estricto que asegura que el modelo del panel administrativo no contenga datos individuales (S4).
 */
export function assertDashboardExcludesIndividualDetail(vm: unknown): void {
  assertSafeUsageMetricPayload(vm);
}

/**
 * Evalúa si una población cumple el umbral k-anónimo o debe ser suprimida
 */
export function computeSafePopulationDisplay(
  uniqueUsersCount: number,
  threshold: number = K_ANONYMITY_THRESHOLD,
): {
  isSuppressed: boolean;
  count: number | null;
  displayValue: string | number;
} {
  if (uniqueUsersCount < threshold) {
    return {
      isSuppressed: true,
      count: null,
      displayValue: SUPPRESSED_DISPLAY_LABEL,
    };
  }
  return {
    isSuppressed: false,
    count: uniqueUsersCount,
    displayValue: uniqueUsersCount,
  };
}

/**
 * Algoritmo de supresión de grupos pequeños con protección residual contra inferencias por diferencia (DOC-22 §8, S3).
 * Mismo algoritmo usado en backend, API, UI y CSV (CM-ADM-003..006).
 */
export function applyKAnonymitySuppression(
  groups: Array<{ key: string; totalEvents: number; uniqueUsersCount: number }>,
  totalUniqueUsers?: number,
  threshold: number = K_ANONYMITY_THRESHOLD,
): MetricGroupEntryDto[] {
  if (!groups || groups.length === 0) {
    return [];
  }

  // Si la población total bajo el filtro actual es menor al umbral, se suprimen todos los grupos
  // para evitar inferir identidad mediante combinaciones de filtros estrechos (S3: no inferir un usuario mediante filtros)
  const isGlobalPopulationSuppressed =
    totalUniqueUsers !== undefined && totalUniqueUsers < threshold;

  const result: MetricGroupEntryDto[] = groups.map((g) => {
    const isSmall =
      isGlobalPopulationSuppressed || g.uniqueUsersCount < threshold;
    return {
      key: g.key,
      totalEvents: g.totalEvents,
      uniqueUsersCount: isSmall ? null : g.uniqueUsersCount,
      suppressed: isSmall,
      displayValue: isSmall ? SUPPRESSED_DISPLAY_LABEL : g.uniqueUsersCount,
      suppressionReason: isSmall ? "PRIMARY_SMALL_GROUP" : undefined,
    };
  });

  if (isGlobalPopulationSuppressed) {
    return result;
  }

  // Supresión secundaria / complementaria (DOC-22 §8: "suprimir residuales y restringir filtros/diferencias"):
  // Si exactamente UN grupo fue suprimido primariamente y existen grupos visibles, un atacante podría restar:
  // Total - sum(Visibles) = GrupoSuprimido.
  // Para impedirlo, se suprime complementariamente el grupo visible con menor cantidad de usuarios.
  const primarilySuppressedCount = result.filter(
    (r) => r.suppressed && r.suppressionReason === "PRIMARY_SMALL_GROUP",
  ).length;

  if (primarilySuppressedCount === 1) {
    // Buscar el grupo no suprimido más pequeño para aplicar supresión secundaria
    let candidateIndex = -1;
    let minUsers = Infinity;

    for (let i = 0; i < result.length; i++) {
      const entry = result[i];
      if (entry && !entry.suppressed && entry.uniqueUsersCount !== null) {
        if (entry.uniqueUsersCount < minUsers) {
          minUsers = entry.uniqueUsersCount;
          candidateIndex = i;
        }
      }
    }

    if (candidateIndex !== -1 && result[candidateIndex]) {
      const candidate = result[candidateIndex]!;
      candidate.suppressed = true;
      candidate.uniqueUsersCount = null;
      candidate.displayValue = RESIDUAL_PROTECTION_LABEL;
      candidate.suppressionReason = "RESIDUAL_DIFFERENCE_PROTECTION";
    }
  }

  return result;
}

/**
 * Genera un hash determinista de actor para agregación k-anónima sin exponer userId ni PII
 */
export function createAnonymizedActorHash(
  actorId: string,
  salt: string = "cm_metric_salt_2026_v1",
): string {
  return createHash("sha256").update(`${salt}:${actorId}`).digest("hex");
}

export interface BuildMetricEventIdInput {
  eventCode: MetricEventCode | string;
  entityId?: string;
  source?: MetricSourceCode | string;
  actorHash?: string;
  periodWindow?: string;
}

/**
 * Construye un eventId determinista para garantizar idempotencia estricta.
 * S1: "Inicio directo y borrador cuentan una vez; bots/retry no inflan".
 */
export function buildMetricEventId(input: BuildMetricEventIdInput): string {
  const { eventCode, entityId, source, actorHash, periodWindow } = input;

  // Regla S1: para inicio de evaluación, si existe entityId (id de la evaluación iniciada),
  // tanto DRAFT como DIRECT comparten la misma entidad física y cuentan exactamente una vez.
  let normalizedKey = entityId ?? actorHash ?? "global";
  if (eventCode === MetricEventCode.ASSESSMENT_STARTED && entityId) {
    normalizedKey = `assessment_start_${entityId}`;
  } else if (
    source &&
    source !== MetricSourceCode.DRAFT &&
    source !== MetricSourceCode.DIRECT
  ) {
    normalizedKey = `${normalizedKey}_${source}`;
  }

  // Regla S2: para lectura de recursos, deduplicar repetición continua por actor en ventana horaria si no se especifica
  let windowKey = periodWindow ?? "";
  if (
    !periodWindow &&
    eventCode === MetricEventCode.RESOURCE_ACCESSED &&
    actorHash &&
    entityId
  ) {
    windowKey = new Date().toISOString().slice(0, 13); // "YYYY-MM-DDTHH"
  }

  const rawSeed = `cm_metric:${eventCode}:${normalizedKey}:${windowKey}`;
  const hash = createHash("sha256").update(rawSeed).digest("hex");
  return `evt_${hash.slice(0, 32)}`;
}

/**
 * Lista negra de nombres de propiedades que denotan datos personales o contenido clínico/psicológico
 */
const PROHIBITED_PROPERTY_NAMES = new Set([
  "email",
  "mail",
  "fullname",
  "firstname",
  "lastname",
  "studentname",
  "name",
  "phone",
  "dni",
  "documentnumber",
  "studentid",
  "userid",
  "answers",
  "itemresponses",
  "phq9",
  "gad7",
  "scores",
  "score",
  "severity",
  "interpretation",
  "concerns",
  "questions",
  "goals",
  "clinicalnotes",
  "notes",
  "diagnosis",
  "freetext",
  "prompttext",
  "responsetext",
  "symptoms",
  "narrative",
  "confidentialnote",
]);

/**
 * Patrones de texto clínico o narrativo prohibido en valores de métricas
 */
const CLINICAL_TEXT_PATTERNS = [
  /\bdeprimi[do|da|dos|das]\b/i,
  /\bansiedad\s+generalizada\b/i,
  /\bataque[s]?\s+de\s+p[aá]nico\b/i,
  /\bsuicid[io|as|a]\b/i,
  /\bideaci[oó]n\b/i,
  /\bf41\.\d/i,
  /\bf32\.\d/i,
  /\btrastorno\b/i,
  /\bpaciente\b/i,
];

/**
 * Validador estricto que prohíbe terminantemente texto psicológico, diagnósticos, respuestas y PII en métricas.
 * S1: "ningún payload acepta texto psicológico".
 */
export function assertSafeUsageMetricPayload(payload: unknown): void {
  if (payload === null || typeof payload !== "object") {
    return;
  }

  const visited = new Set<unknown>();

  function inspect(obj: unknown, path: string = ""): void {
    if (obj === null || typeof obj !== "object") {
      if (typeof obj === "string") {
        for (const pattern of CLINICAL_TEXT_PATTERNS) {
          if (pattern.test(obj)) {
            throw new ProhibitedMetricPayloadError(
              `Texto psicológico o clínico detectado en "${path}": no permitido en métricas operativas (S1, RF-ADMIN-03).`,
            );
          }
        }
      }
      return;
    }

    if (visited.has(obj)) {
      return;
    }
    visited.add(obj);

    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) {
        inspect(obj[i], `${path}[${i}]`);
      }
      return;
    }

    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");

      const isProhibited =
        PROHIBITED_PROPERTY_NAMES.has(normalizedKey) ||
        Array.from(PROHIBITED_PROPERTY_NAMES).some(
          (p) => p.length >= 4 && normalizedKey.includes(p),
        );

      if (isProhibited) {
        throw new ProhibitedMetricPayloadError(
          `Propiedad prohibida "${key}" detectada en payload de métrica: prohíbe datos personales o respuestas clínicas (S1, RF-ADMIN-03).`,
        );
      }

      inspect(val, path ? `${path}.${key}` : key);
    }
  }

  inspect(payload);
}

/**
 * Valida un payload para registro de evento de uso
 */
export function validateRecordMetricEvent(
  data: unknown,
): ValidationResult<RecordMetricEventDto> {
  if (!data || typeof data !== "object") {
    return {
      success: false,
      error: "El payload del evento de métrica debe ser un objeto válido.",
    };
  }

  try {
    assertSafeUsageMetricPayload(data);
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }

  const record = data as Record<string, unknown>;

  // Regla S2: Extra campos rechazados terminantemente
  for (const key of Object.keys(record)) {
    if (!ALLOWED_METRIC_EVENT_KEYS.has(key)) {
      return {
        success: false,
        error: `Campo no reconocido o no autorizado en el payload de métrica: '${key}' (S2: extra campos rechazados).`,
      };
    }
  }

  // Regla S2: eventId debe seguir la definición de métrica canónica si se proporciona
  if (record.eventId !== undefined && record.eventId !== null) {
    if (
      typeof record.eventId !== "string" ||
      !isCanonicalMetricEventId(record.eventId)
    ) {
      return {
        success: false,
        error: `El eventId '${String(record.eventId)}' no sigue la definición de métrica canónica ('evt_<hash>') (S2).`,
      };
    }
  }

  const eventCode = record.eventCode as MetricEventCode;
  if (!eventCode || !Object.values(MetricEventCode).includes(eventCode)) {
    return {
      success: false,
      error: `Código de evento no válido o no autorizado: '${String(eventCode)}'.`,
    };
  }

  const moduleVal = record.module as MetricModuleCode;
  if (!moduleVal || !Object.values(MetricModuleCode).includes(moduleVal)) {
    return {
      success: false,
      error: `Módulo de métrica no válido: '${String(moduleVal)}'.`,
    };
  }

  const sourceVal =
    (record.source as MetricSourceCode) || MetricSourceCode.DIRECT;
  if (!Object.values(MetricSourceCode).includes(sourceVal)) {
    return {
      success: false,
      error: `Origen de evento no válido: '${String(sourceVal)}'.`,
    };
  }

  const entityId =
    typeof record.entityId === "string"
      ? record.entityId.slice(0, 128)
      : undefined;
  const actorHash =
    typeof record.actorHash === "string"
      ? record.actorHash.slice(0, 128)
      : undefined;
  const facultyCode =
    typeof record.facultyCode === "string"
      ? record.facultyCode.slice(0, 50)
      : undefined;
  const campus =
    typeof record.campus === "string" ? record.campus.slice(0, 50) : undefined;
  const metadata =
    typeof record.metadata === "object" && record.metadata !== null
      ? (record.metadata as Record<string, unknown>)
      : undefined;
  const occurredAt =
    typeof record.occurredAt === "string" ? record.occurredAt : undefined;

  const eventId =
    typeof record.eventId === "string" && record.eventId.trim().length > 0
      ? record.eventId.slice(0, 128)
      : buildMetricEventId({
          eventCode,
          entityId,
          source: sourceVal,
          actorHash,
        });

  return {
    success: true,
    data: {
      eventId,
      eventCode,
      module: moduleVal,
      source: sourceVal,
      entityId,
      actorHash,
      facultyCode,
      campus,
      metadata,
      occurredAt,
    },
  };
}

/**
 * Valida un filtro de consulta por período de métricas (RF-ADMIN-03/CA-02, HU-ADMIN-03/CA-01, S6)
 * Regla S6: "Filtros fuera de catálogo rechazados".
 */
export function validateMetricSummaryQuery(
  data: unknown,
): ValidationResult<MetricSummaryQueryDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "La consulta debe ser un objeto válido." };
  }

  const record = data as Record<string, unknown>;

  // Regla S6: Filtros fuera de catálogo rechazados
  for (const key of Object.keys(record)) {
    if (!ALLOWED_METRIC_QUERY_KEYS.has(key)) {
      return {
        success: false,
        error: `Filtro fuera de catálogo no permitido: '${key}' (S6).`,
      };
    }
  }

  const startDateStr = record.startDate;
  const endDateStr = record.endDate;

  if (typeof startDateStr !== "string" || typeof endDateStr !== "string") {
    return {
      success: false,
      error: "startDate y endDate son campos obligatorios de tipo string.",
    };
  }

  const start = new Date(startDateStr).getTime();
  const end = new Date(endDateStr).getTime();

  if (isNaN(start) || isNaN(end)) {
    return {
      success: false,
      error: "startDate y endDate deben ser fechas en formato ISO válido.",
    };
  }

  if (start > end) {
    return {
      success: false,
      error: "startDate no puede ser posterior a endDate.",
    };
  }

  let moduleVal: MetricModuleCode | undefined;
  if (record.module) {
    if (
      !Object.values(MetricModuleCode).includes(
        record.module as MetricModuleCode,
      )
    ) {
      return {
        success: false,
        error: `Módulo fuera de catálogo: '${String(record.module)}' (S6).`,
      };
    }
    moduleVal = record.module as MetricModuleCode;
  }

  let facultyVal: string | undefined;
  if (record.facultyCode !== undefined && record.facultyCode !== null) {
    if (typeof record.facultyCode !== "string" || !record.facultyCode.trim()) {
      return {
        success: false,
        error: "El filtro facultyCode debe ser un texto no vacío.",
      };
    }
    const trimmed = record.facultyCode.trim();
    if (!/^[A-Za-z0-9_-]{2,60}$/.test(trimmed)) {
      return {
        success: false,
        error: `Código de facultad fuera de catálogo o inválido: '${trimmed}' (S6).`,
      };
    }
    facultyVal = trimmed;
  }

  let campusVal: string | undefined;
  if (record.campus !== undefined && record.campus !== null) {
    if (typeof record.campus !== "string" || !record.campus.trim()) {
      return {
        success: false,
        error: "El filtro campus debe ser un texto no vacío.",
      };
    }
    const trimmed = record.campus.trim();
    if (!/^[A-Za-z0-9_-]{2,60}$/.test(trimmed)) {
      return {
        success: false,
        error: `Sede/campus fuera de catálogo o inválido: '${trimmed}' (S6).`,
      };
    }
    campusVal = trimmed;
  }

  let formatVal: "csv" | "json" | undefined;
  if (record.format !== undefined && record.format !== null) {
    if (typeof record.format !== "string") {
      return { success: false, error: "El formato debe ser 'csv' o 'json'." };
    }
    const lower = record.format.toLowerCase();
    if (lower !== "csv" && lower !== "json") {
      return {
        success: false,
        error: `Formato de exportación no soportado: '${record.format}'. Use 'csv' o 'json'.`,
      };
    }
    formatVal = lower as "csv" | "json";
  }

  return {
    success: true,
    data: {
      startDate: new Date(start).toISOString(),
      endDate: new Date(end).toISOString(),
      module: moduleVal,
      facultyCode: facultyVal,
      campus: campusVal,
      format: formatVal,
    },
  };
}

/**
 * Valida la estructura del resumen agregado de métricas garantizando el disclaimer legal
 */
export function validateMetricAggregatedSummary(
  data: unknown,
): ValidationResult<MetricAggregatedSummaryDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "El resumen debe ser un objeto válido." };
  }

  const record = data as Record<string, unknown>;
  if (record.disclaimer !== NON_CLINICAL_POPULATION_DISCLAIMER) {
    return {
      success: false,
      error:
        "El resumen de métricas debe incluir obligatoriamente el descargo legal de la Ley N° 30947.",
    };
  }

  if (!record.period || typeof record.period !== "object") {
    return {
      success: false,
      error: "El resumen debe especificar el período consultado.",
    };
  }

  const isSuppressed = Boolean(record.isSuppressed);
  if (!isSuppressed) {
    if (
      typeof record.uniqueUsersCount !== "number" ||
      record.uniqueUsersCount < 0
    ) {
      return {
        success: false,
        error:
          "uniqueUsersCount debe ser un número entero no negativo cuando no está suprimido.",
      };
    }
  }

  return {
    success: true,
    data: record as unknown as MetricAggregatedSummaryDto,
  };
}

/**
 * Sanitiza una celda CSV previniendo inyección de fórmulas (CSV Injection / Formula Injection)
 * y formateando según RFC 4180.
 * Si el contenido inicia con '=', '+', '-', '@', tab o return, se antepone una comilla simple (').
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  let str = String(value);

  // Prevención de inyección de fórmulas para hojas de cálculo (Excel, Calc, Sheets)
  const formulaPrefixes = ["=", "+", "-", "@", "\t", "\r", "%"];
  if (formulaPrefixes.some((prefix) => str.startsWith(prefix))) {
    str = `'${str}`;
  }

  // Escape estándar RFC 4180: si contiene comillas, comas o saltos de línea, envolver en comillas dobles
  if (/[",\r\n]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * Convierte un resumen agregado de métricas a formato CSV seguro y auditable (CM-ADM-005 / S5 / RF-ADMIN-05).
 * Regla S5: "CSV equivale al panel permitido; no identificadores/textos; exportación auditable y roles denegados".
 */
export function formatAggregatedMetricsToCsv(
  summary: MetricAggregatedSummaryDto,
): string {
  // Asegura que no existan identificadores ni datos clínicos antes de generar el archivo
  assertSafeUsageMetricPayload(summary);

  const lines: string[] = [];

  // Metadatos y descargo legal (Ley N° 30947 / DOC-22 §8)
  lines.push("# REPORTE DE METRICAS OPERATIVAS Y AGREGADAS - CAMPUSMENTE");
  lines.push(`# Descargo Legal: ${sanitizeCsvCell(summary.disclaimer)}`);
  lines.push(
    "# K-Anonimato: Umbral k=10 conforme a la Ley N° 29733 y DOC-22 §8. Grupos con menos de 10 usuarios distintos se encuentran suprimidos (< 10).",
  );

  // Mensaje si no hay registros en el período o filtros seleccionados (CM-ADM-006 / S6)
  const hasNoData =
    summary.uniqueUsersCount === 0 ||
    summary.displayUsersCount === 0 ||
    summary.displayUsersCount === "0" ||
    (typeof summary.displayUsersCount === "number" &&
      summary.displayUsersCount === 0) ||
    Object.values(summary.totals).every((v) => !v || v === 0);

  if (hasNoData) {
    lines.push(
      "# Mensaje: Sin registros operativos para el período o filtros seleccionados.",
    );
  }
  lines.push("");

  // Sección 1: Resumen Ejecutivo
  lines.push("--- RESUMEN EJECUTIVO ---");
  lines.push(
    "Periodo Inicio,Periodo Fin,Usuarios Unicos Estimados,Poblacion Suprimida",
  );
  lines.push(
    [
      sanitizeCsvCell(summary.period.startDate),
      sanitizeCsvCell(summary.period.endDate),
      sanitizeCsvCell(summary.displayUsersCount),
      sanitizeCsvCell(summary.isSuppressed ? "SI" : "NO"),
    ].join(","),
  );
  lines.push("");

  // Sección 2: Totales por Evento Operativo
  lines.push("--- TOTALES POR EVENTO OPERATIVO ---");
  lines.push("Codigo Evento,Total Eventos");
  for (const eventCode of Object.values(MetricEventCode)) {
    const count = summary.totals[eventCode] || 0;
    lines.push(`${sanitizeCsvCell(eventCode)},${sanitizeCsvCell(count)}`);
  }
  lines.push("");

  // Sección 3: Observabilidad de Módulos
  lines.push("--- OBSERVABILIDAD DE MODULOS ---");
  lines.push("Modulo,Total Eventos,Errores,Latencia Promedio (ms)");
  for (const modCode of Object.values(MetricModuleCode)) {
    const modData = summary.byModule[modCode];
    const totalEvents = modData?.totalEvents || 0;
    const errors = modData?.errors || 0;
    const latency =
      modData?.avgLatencyMs !== undefined ? modData.avgLatencyMs : "N/D";
    lines.push(
      [
        sanitizeCsvCell(modCode),
        sanitizeCsvCell(totalEvents),
        sanitizeCsvCell(errors),
        sanitizeCsvCell(latency),
      ].join(","),
    );
  }
  lines.push("");

  // Sección 4: Desglose Demográfico por Facultad
  lines.push("--- DESGLOSE DEMOGRAFICO POR FACULTAD ---");
  lines.push("Facultad,Usuarios / Conteo,Suprimido,Motivo Supresion");
  if (summary.byFaculty && summary.byFaculty.length > 0) {
    for (const fac of summary.byFaculty) {
      lines.push(
        [
          sanitizeCsvCell(fac.key),
          sanitizeCsvCell(fac.displayValue),
          sanitizeCsvCell(fac.suppressed ? "SI" : "NO"),
          sanitizeCsvCell(fac.suppressionReason || ""),
        ].join(","),
      );
    }
  } else {
    lines.push("Sin datos en el período o filtro,N/D,NO,");
  }
  lines.push("");

  // Sección 5: Desglose Demográfico por Sede
  lines.push("--- DESGLOSE DEMOGRAFICO POR SEDE ---");
  lines.push("Sede,Usuarios / Conteo,Suprimido,Motivo Supresion");
  if (summary.byCampus && summary.byCampus.length > 0) {
    for (const camp of summary.byCampus) {
      lines.push(
        [
          sanitizeCsvCell(camp.key),
          sanitizeCsvCell(camp.displayValue),
          sanitizeCsvCell(camp.suppressed ? "SI" : "NO"),
          sanitizeCsvCell(camp.suppressionReason || ""),
        ].join(","),
      );
    }
  } else {
    lines.push("Sin datos en el período o filtro,N/D,NO,");
  }

  return lines.join("\r\n");
}

/**
 * Parámetros de consulta para auditoría administrativa (CM-ADM-007 / S7 / RF-ADMIN-04)
 */
export interface AdminAuditQueryDto {
  startDate?: string;
  endDate?: string;
  action?: string;
  entityType?: string;
  actorId?: string;
  outcome?: string;
  page?: number;
  limit?: number;
}

/**
 * Lista blanca de campos de consulta permitidos para auditoría administrativa (S7)
 */
export const ALLOWED_ADMIN_AUDIT_QUERY_KEYS = new Set([
  "startDate",
  "endDate",
  "action",
  "entityType",
  "actorId",
  "outcome",
  "page",
  "limit",
]);

/**
 * Validador de consulta de auditoría administrativa (RF-ADMIN-04, HU-ADMIN-04, S7)
 * Regla S7: "Query ajena no filtra identidad excesiva; filtros fuera de catálogo rechazados".
 */
export function validateAdminAuditQuery(
  data: unknown,
): ValidationResult<AdminAuditQueryDto> {
  if (!data || typeof data !== "object") {
    return {
      success: false,
      error: "La consulta de auditoría debe ser un objeto.",
    };
  }

  const record = data as Record<string, unknown>;

  // Rechazo estricto de filtros extra o fuera de catálogo
  for (const key of Object.keys(record)) {
    if (!ALLOWED_ADMIN_AUDIT_QUERY_KEYS.has(key)) {
      return {
        success: false,
        error: `Filtro de auditoría no permitido: '${key}' (S7).`,
      };
    }
  }

  let startIso: string | undefined;
  let endIso: string | undefined;

  if (record.startDate !== undefined && record.startDate !== null) {
    if (typeof record.startDate !== "string") {
      return {
        success: false,
        error: "startDate debe ser un string con fecha ISO válida.",
      };
    }
    const t = new Date(record.startDate).getTime();
    if (isNaN(t)) {
      return { success: false, error: "startDate no es una fecha válida." };
    }
    startIso = new Date(t).toISOString();
  }

  if (record.endDate !== undefined && record.endDate !== null) {
    if (typeof record.endDate !== "string") {
      return {
        success: false,
        error: "endDate debe ser un string con fecha ISO válida.",
      };
    }
    const t = new Date(record.endDate).getTime();
    if (isNaN(t)) {
      return { success: false, error: "endDate no es una fecha válida." };
    }
    endIso = new Date(t).toISOString();
  }

  if (
    startIso &&
    endIso &&
    new Date(startIso).getTime() > new Date(endIso).getTime()
  ) {
    return {
      success: false,
      error: "startDate no puede ser posterior a endDate.",
    };
  }

  let page = 1;
  if (record.page !== undefined && record.page !== null) {
    const parsedPage =
      typeof record.page === "number"
        ? record.page
        : parseInt(String(record.page), 10);
    if (isNaN(parsedPage) || parsedPage < 1) {
      return {
        success: false,
        error: "El número de página debe ser un entero mayor o igual a 1.",
      };
    }
    page = parsedPage;
  }

  let limit = 20;
  if (record.limit !== undefined && record.limit !== null) {
    const parsedLimit =
      typeof record.limit === "number"
        ? record.limit
        : parseInt(String(record.limit), 10);
    if (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      return {
        success: false,
        error: "El límite de registros debe ser un entero entre 1 y 100.",
      };
    }
    limit = parsedLimit;
  }

  const validateIdentifier = (
    val: unknown,
    name: string,
  ): ValidationResult<string | undefined> => {
    if (val === undefined || val === null)
      return { success: true, data: undefined };
    if (typeof val !== "string" || !val.trim()) {
      return { success: false, error: `${name} debe ser un texto no vacío.` };
    }
    const trimmed = val.trim();
    if (!/^[A-Za-z0-9_.:-]{2,100}$/.test(trimmed)) {
      return {
        success: false,
        error: `${name} contiene caracteres no permitidos o longitud inválida.`,
      };
    }
    return { success: true, data: trimmed };
  };

  const actionRes = validateIdentifier(record.action, "action");
  if (!actionRes.success) return { success: false, error: actionRes.error };

  const entityTypeRes = validateIdentifier(record.entityType, "entityType");
  if (!entityTypeRes.success)
    return { success: false, error: entityTypeRes.error };

  const actorIdRes = validateIdentifier(record.actorId, "actorId");
  if (!actorIdRes.success) return { success: false, error: actorIdRes.error };

  const outcomeRes = validateIdentifier(record.outcome, "outcome");
  if (!outcomeRes.success) return { success: false, error: outcomeRes.error };

  return {
    success: true,
    data: {
      startDate: startIso,
      endDate: endIso,
      action: actionRes.data,
      entityType: entityTypeRes.data,
      actorId: actorIdRes.data,
      outcome: outcomeRes.data,
      page,
      limit,
    },
  };
}

/**
 * Evento de auditoría administrativo sanitizado (CM-ADM-007 / S7 / RF-ADMIN-04)
 */
export interface SanitizedAdminAuditEventDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorId: string | null;
  actorRole: string | null;
  outcome: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

/**
 * Lista negra de claves que representan secretos o credenciales técnicas
 */
export const PROHIBITED_AUDIT_SECRET_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "sessiontoken",
  "refreshtoken",
  "secret",
  "secretkey",
  "apikey",
  "aeskey",
  "jwt",
  "salt",
  "otp",
  "cookie",
  "credential",
  "privatekey",
]);

/**
 * Lista negra de claves que representan cuerpo clínico o narrativas de fichas
 */
export const PROHIBITED_AUDIT_CLINICAL_BODY_KEYS = new Set([
  "body",
  "topics",
  "concerns",
  "goals",
  "questions",
  "clinicalnotes",
  "notes",
  "answers",
  "itemresponses",
  "phq9",
  "gad7",
  "score",
  "scores",
  "symptoms",
  "narrative",
  "diagnosis",
  "prompttext",
  "responsetext",
  "confidentialnote",
  "studentname",
  "fullname",
  "dni",
  "phone",
]);

/**
 * Sanitiza recursivamente la metadata de auditoría para el administrador (CM-ADM-007 / S7)
 * Regla S7: "Admin no ve cuerpo de ficha; query ajena no filtra identidad excesiva; salida sin secretos".
 */
export function sanitizeAuditMetadataForAdmin(
  metadata: unknown,
): Record<string, unknown> | null {
  if (!metadata || typeof metadata !== "object") {
    return null;
  }

  const cleaned: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(
    metadata as Record<string, unknown>,
  )) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");

    // 1. Salida sin secretos: eliminar cualquier secreto, token o hash
    const isSecret =
      PROHIBITED_AUDIT_SECRET_KEYS.has(normalizedKey) ||
      Array.from(PROHIBITED_AUDIT_SECRET_KEYS).some(
        (sec) => sec.length >= 4 && normalizedKey.includes(sec),
      );
    if (isSecret) {
      continue; // Excluido totalmente de la salida para el admin
    }

    // 2. Admin no ve cuerpo de ficha: eliminar cuerpo de ficha, respuestas clínicas y narrativas
    const isClinicalBody =
      PROHIBITED_AUDIT_CLINICAL_BODY_KEYS.has(normalizedKey) ||
      Array.from(PROHIBITED_AUDIT_CLINICAL_BODY_KEYS).some(
        (clin) => clin.length >= 4 && normalizedKey.includes(clin),
      );
    if (isClinicalBody) {
      continue; // Excluido totalmente de la salida para el admin
    }

    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      const sanitizedChild = sanitizeAuditMetadataForAdmin(value);
      if (sanitizedChild && Object.keys(sanitizedChild).length > 0) {
        cleaned[key] = sanitizedChild;
      }
    } else if (Array.isArray(value)) {
      const sanitizedArray = value
        .map((item) =>
          typeof item === "object" && item !== null
            ? sanitizeAuditMetadataForAdmin(item)
            : item,
        )
        .filter((item) => item !== null && item !== undefined);
      if (sanitizedArray.length > 0) {
        cleaned[key] = sanitizedArray;
      }
    } else {
      cleaned[key] = value;
    }
  }

  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

/**
 * Transforma un registro de auditoría en bruto en un DTO sanitizado y seguro para el panel administrativo (S7)
 */
export function sanitizeAuditEventForAdmin(
  event: unknown,
): SanitizedAdminAuditEventDto {
  if (!event || typeof event !== "object") {
    throw new Error("El evento de auditoría debe ser un objeto válido.");
  }

  const raw = event as Record<string, unknown>;
  const id = String(raw.id || "");
  const action = String(raw.action || "");
  const entityType = String(raw.entityType || "");
  const entityId =
    raw.entityId !== undefined && raw.entityId !== null
      ? String(raw.entityId)
      : null;
  const actorId =
    raw.actorId !== undefined && raw.actorId !== null
      ? String(raw.actorId)
      : null;
  const actorRole =
    raw.actorRole !== undefined && raw.actorRole !== null
      ? String(raw.actorRole)
      : null;
  const outcome = String(raw.outcome || "SUCCESS");
  const createdAt =
    raw.createdAt instanceof Date
      ? raw.createdAt.toISOString()
      : String(raw.createdAt || new Date().toISOString());

  const sanitizedMetadata = sanitizeAuditMetadataForAdmin(raw.metadata);

  const dto: SanitizedAdminAuditEventDto = {
    id,
    action,
    entityType,
    entityId,
    actorId,
    actorRole,
    outcome,
    metadata: sanitizedMetadata,
    createdAt,
  };

  assertAdminAuditEventExcludesSecretsAndClinicalBody(dto);
  return dto;
}

/**
 * Valida de forma rigurosa que el evento de auditoría no exponga secretos ni cuerpo de fichas clínicas (S7)
 */
export function assertAdminAuditEventExcludesSecretsAndClinicalBody(
  event: unknown,
): void {
  if (!event || typeof event !== "object") return;

  const jsonStr = JSON.stringify(event).toLowerCase();

  // 1. Prohibición estricta de secretos
  for (const secretToken of PROHIBITED_AUDIT_SECRET_KEYS) {
    if (
      jsonStr.includes(`"${secretToken}"`) ||
      jsonStr.includes(`"${secretToken}":`)
    ) {
      throw new Error(
        `Secreto detectado en evento de auditoría: "${secretToken}" no permitido en salida administrativa (S7).`,
      );
    }
  }

  // 2. Prohibición estricta de cuerpo de ficha y datos clínicos
  for (const clinicalToken of PROHIBITED_AUDIT_CLINICAL_BODY_KEYS) {
    if (
      jsonStr.includes(`"${clinicalToken}"`) ||
      jsonStr.includes(`"${clinicalToken}":`)
    ) {
      throw new Error(
        `Cuerpo clínico o dato personal detectado en auditoría: "${clinicalToken}" prohibido para administrador (S7).`,
      );
    }
  }
}

// ==============================================================================
// 13. Configuración del Sistema y TTL de Pases QR (CM-ADM-008 / S8 / RF-ADMIN-02, RF-ADMIN-06, DEC-P01)
// ==============================================================================

/**
 * Vigencia canónica predeterminada para pases QR en Fase 1 (10080 minutos = 7 días, DEC-P01)
 */
export const DEFAULT_QR_TTL_MINUTES = 10080;

/**
 * Lista blanca de claves de configuración operativa permitidas para el administrador
 */
export const ALLOWED_SYSTEM_SETTING_KEYS = [
  "qr.ttl_minutes",
  "metrics.k_anonymity_threshold",
  "session.timeout_minutes",
  "observability.log_level",
  "notifications.email_enabled",
  "system.maintenance_mode",
] as const;

export type AllowedSystemSettingKey =
  (typeof ALLOWED_SYSTEM_SETTING_KEYS)[number];

/**
 * Conjunto para búsqueda O(1) de claves permitidas
 */
export const ALLOWED_SYSTEM_SETTING_KEYS_SET = new Set<string>(
  ALLOWED_SYSTEM_SETTING_KEYS,
);

/**
 * Patrones de términos clínicos y secretos técnicos terminantemente prohibidos en configuraciones administrativas (RF-ADMIN-02/CA-01, HU-ADMIN-02/CA-02, DEC-P01)
 */
export const PROHIBITED_CLINICAL_OR_SECRET_SETTING_PATTERNS = [
  "phq",
  "gad",
  "crisis",
  "clinical_threshold",
  "diagnostic_threshold",
  "clinical",
  "triage",
  "diagnosis",
  "diagnostic",
  "secret",
  "password",
  "jwt",
  "token",
  "credential",
  "privatekey",
  "private_key",
  "api_key",
  "apikey",
] as const;

/**
 * Error lanzado cuando se intenta acceder o mutar una configuración clínica o secreta no permitida
 */
export class ProhibitedSystemSettingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProhibitedSystemSettingError";
  }
}

/**
 * Error lanzado ante conflicto de concurrencia optimista (CAS) en revisión de configuración
 */
export class SettingRevisionConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SettingRevisionConflictError";
  }
}

/**
 * Error lanzado cuando se intenta modificar el TTL de pases QR a un valor distinto de 10080 sin decisión de alcance explícita (Spec S8 / DEC-P01)
 */
export class DecP01ScopeDecisionRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DecP01ScopeDecisionRequiredError";
  }
}

/**
 * Error lanzado cuando el valor de una configuración no cumple con su esquema tipado
 */
export class InvalidSystemSettingValueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidSystemSettingValueError";
  }
}

/**
 * DTO para lectura de configuración operativa del sistema
 */
export interface SystemSettingDto<T = unknown> {
  key: string;
  value: T;
  revision: number;
  scope: string;
  updatedAt: string;
  updatedBy?: string | null;
}

/**
 * DTO para actualización de configuración operativa del sistema (PUT /admin/settings/:key)
 */
export interface UpdateSystemSettingDto<T = unknown> {
  expectedRevision: number;
  value: T;
  explicitScopeDecision?: string;
}

/**
 * Valida de forma estricta que una clave de configuración pertenezca a la lista blanca y no sea clínica ni secreta
 */
export function validateSystemSettingKey(key: string): AllowedSystemSettingKey {
  if (!key || typeof key !== "string") {
    throw new ProhibitedSystemSettingError(
      "La clave de configuración debe ser una cadena no vacía.",
    );
  }

  const normalized = key.trim().toLowerCase();

  // 1. Detección y rechazo inmediato de términos clínicos o secretos
  for (const pattern of PROHIBITED_CLINICAL_OR_SECRET_SETTING_PATTERNS) {
    if (normalized.includes(pattern)) {
      throw new ProhibitedSystemSettingError(
        `Clave de configuración prohibida "${key}": los administradores no pueden modificar umbrales clínicos ni reglas de crisis ni secretos técnicos (RF-ADMIN-02/CA-01, HU-ADMIN-02/CA-02, S8).`,
      );
    }
  }

  // 2. Validación estricta contra lista blanca
  if (!ALLOWED_SYSTEM_SETTING_KEYS_SET.has(normalized)) {
    throw new ProhibitedSystemSettingError(
      `Clave de configuración no autorizada o fuera de catálogo: "${key}". Claves permitidas: ${ALLOWED_SYSTEM_SETTING_KEYS.join(", ")}.`,
    );
  }

  return normalized as AllowedSystemSettingKey;
}

/**
 * Valida que un payload o valor de configuración no contenga secretos ni datos clínicos
 */
export function assertNoClinicalOrSecretSetting(
  key: string,
  value: unknown,
): void {
  validateSystemSettingKey(key);

  if (value === undefined || value === null) {
    throw new InvalidSystemSettingValueError(
      `El valor de configuración para "${key}" no puede ser nulo ni indefinido.`,
    );
  }

  const jsonStr = JSON.stringify(value).toLowerCase();

  for (const pattern of PROHIBITED_CLINICAL_OR_SECRET_SETTING_PATTERNS) {
    if (jsonStr.includes(pattern)) {
      throw new ProhibitedSystemSettingError(
        `El valor de configuración para "${key}" contiene términos clínicos o secretos no autorizados ("${pattern}") (RF-ADMIN-02, S8).`,
      );
    }
  }
}

/**
 * Valida un payload de actualización de configuración del sistema (PUT /admin/settings/:key)
 * Aplica la regla S8 y la directiva DEC-P01 para TTL de pases QR.
 */
export function validateUpdateSystemSetting<T = unknown>(
  key: string,
  raw: unknown,
): UpdateSystemSettingDto<T> {
  const validatedKey = validateSystemSettingKey(key);

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new InvalidSystemSettingValueError(
      "El payload de configuración debe ser un objeto JSON válido.",
    );
  }

  const record = raw as Record<string, unknown>;

  // 1. Validación de expectedRevision (entero positivo >= 1)
  const expectedRevision = Number(record.expectedRevision);
  if (!Number.isInteger(expectedRevision) || expectedRevision < 1) {
    throw new InvalidSystemSettingValueError(
      "expectedRevision debe ser un número entero mayor o igual a 1 para control de concurrencia optimista (CAS).",
    );
  }

  // 2. Validación de valor presente y sin contaminación clínica/secreta
  if (record.value === undefined || record.value === null) {
    throw new InvalidSystemSettingValueError(
      `El campo 'value' es obligatorio para actualizar "${validatedKey}".`,
    );
  }
  assertNoClinicalOrSecretSetting(validatedKey, record.value);

  const explicitScopeDecision =
    typeof record.explicitScopeDecision === "string"
      ? record.explicitScopeDecision.trim()
      : undefined;

  // 3. Validación específica por clave
  if (validatedKey === "qr.ttl_minutes") {
    let ttl: number;
    if (typeof record.value === "number") {
      ttl = record.value;
    } else if (
      typeof record.value === "object" &&
      record.value !== null &&
      "ttlMinutes" in (record.value as Record<string, unknown>)
    ) {
      ttl = Number((record.value as Record<string, unknown>).ttlMinutes);
    } else {
      throw new InvalidSystemSettingValueError(
        'El valor para "qr.ttl_minutes" debe ser un número entero o un objeto con la propiedad "ttlMinutes".',
      );
    }

    if (!Number.isInteger(ttl) || ttl < 60 || ttl > 43200) {
      throw new InvalidSystemSettingValueError(
        `El TTL de pases QR debe ser un número entero entre 60 (1 hora) y 43200 (30 días). Recibido: ${ttl}.`,
      );
    }

    // Regla S8 & DEC-P01: TTL distinto10080 no aplica sin decisión de alcance explícita
    if (ttl !== DEFAULT_QR_TTL_MINUTES) {
      if (!explicitScopeDecision || explicitScopeDecision.length < 5) {
        throw new DecP01ScopeDecisionRequiredError(
          `TTL distinto de ${DEFAULT_QR_TTL_MINUTES} minutos (7 días) no aplica sin decisión de alcance explícita (Spec S8 / DEC-P01 / DOC-22 §123). Indique explicitScopeDecision.`,
        );
      }
    }
  } else if (validatedKey === "metrics.k_anonymity_threshold") {
    let threshold: number;
    if (typeof record.value === "number") {
      threshold = record.value;
    } else if (
      typeof record.value === "object" &&
      record.value !== null &&
      "threshold" in (record.value as Record<string, unknown>)
    ) {
      threshold = Number((record.value as Record<string, unknown>).threshold);
    } else {
      throw new InvalidSystemSettingValueError(
        'El valor para "metrics.k_anonymity_threshold" debe ser un número entero o un objeto con "threshold".',
      );
    }

    if (!Number.isInteger(threshold) || threshold < 5 || threshold > 50) {
      throw new InvalidSystemSettingValueError(
        `El umbral de k-anonimato debe ser un entero entre 5 y 50. Recibido: ${threshold}.`,
      );
    }
  } else if (validatedKey === "session.timeout_minutes") {
    let timeout: number;
    if (typeof record.value === "number") {
      timeout = record.value;
    } else if (
      typeof record.value === "object" &&
      record.value !== null &&
      "timeoutMinutes" in (record.value as Record<string, unknown>)
    ) {
      timeout = Number(
        (record.value as Record<string, unknown>).timeoutMinutes,
      );
    } else {
      throw new InvalidSystemSettingValueError(
        'El valor para "session.timeout_minutes" debe ser un número entero.',
      );
    }

    if (!Number.isInteger(timeout) || timeout < 5 || timeout > 1440) {
      throw new InvalidSystemSettingValueError(
        `El tiempo de inactividad de sesión debe ser un entero entre 5 y 1440 minutos. Recibido: ${timeout}.`,
      );
    }
  } else if (validatedKey === "observability.log_level") {
    const rawVal =
      typeof record.value === "object" &&
      record.value !== null &&
      "level" in (record.value as Record<string, unknown>)
        ? String((record.value as Record<string, unknown>).level)
        : String(record.value);
    const upper = rawVal.toUpperCase();
    if (!["DEBUG", "INFO", "WARN", "ERROR"].includes(upper)) {
      throw new InvalidSystemSettingValueError(
        `Nivel de log inválido "${rawVal}". Valores admitidos: DEBUG, INFO, WARN, ERROR.`,
      );
    }
  }

  return {
    expectedRevision,
    value: record.value as T,
    explicitScopeDecision,
  };
}

/**
 * Aserción para garantizar que la actualización de política QR no reactiva ni muta pases viejos (RF-ADMIN-06/CA-02, Spec S8)
 */
export function assertSettingUpdatePreservesExistingPasses(
  updatedKey: string,
  affectedExistingPassesCount: number,
): void {
  if (updatedKey === "qr.ttl_minutes" && affectedExistingPassesCount > 0) {
    throw new Error(
      `Violación de invariante: la actualización de la política de QR modificó o reactivó ${affectedExistingPassesCount} pases existentes. Los pases viejos deben ser estrictamente inmutables (RF-ADMIN-06/CA-02, Spec S8).`,
    );
  }
}

// ==============================================================================
// 14. Gestión de Cuentas, Roles y Revocación Inmediata de Sesiones (CM-ADM-009 / S9 / RF-ADMIN-01, RF-ADMIN-02, RF-ADMIN-06)
// ==============================================================================

/**
 * Error lanzado cuando se intenta asignar un rol clínico (PSYCHOLOGIST o CLINICAL_REVIEWER) sin aportar evidencia de autorización clínica (HU-ADMIN-01/CA-01, S9)
 */
export class MissingClinicalAuthorizationEvidenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingClinicalAuthorizationEvidenceError";
  }
}

/**
 * Resumen administrativo de la política operativa y TTL de pases QR (DEC-P01)
 */
export interface OperationalQrPolicySummary {
  ttlMinutes: number;
  validityDays: number;
  formattedTtl: string;
  decP01Active: boolean;
  policyDescription: string;
}

/**
 * Retorna la especificación canónica y vigente de TTL para pases QR en Fase 1 (Spec S9: "TTL vigente claramente siete días")
 */
export function getOperationalQrPolicySummary(): OperationalQrPolicySummary {
  return {
    ttlMinutes: DEFAULT_QR_TTL_MINUTES,
    validityDays: 7,
    formattedTtl: "7 días (10080 minutos)",
    decP01Active: true,
    policyDescription:
      "Vigencia predeterminada e inmutable de 7 días calendario (10080 minutos) para pases QR emitidos en Fase 1 (DEC-P01).",
  };
}

/**
 * Valida el payload para asignación de rol asegurando evidencia clínica cuando aplique (HU-ADMIN-01/CA-01, S9)
 */
export function validateAssignRolePayload(data: unknown): {
  role: UserRole;
  clinicalAuthorizationEvidence?: string;
  licenseNumber?: string;
} {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(
      "El payload para asignación de rol debe ser un objeto JSON válido.",
    );
  }

  const record = data as Record<string, unknown>;
  const role = record.role as UserRole;

  if (!role || !Object.values(UserRole).includes(role)) {
    throw new Error(
      `Rol de usuario no válido: '${record.role}'. Roles permitidos: ${Object.values(UserRole).join(", ")}.`,
    );
  }

  const clinicalAuthorizationEvidence =
    typeof record.clinicalAuthorizationEvidence === "string"
      ? record.clinicalAuthorizationEvidence.trim()
      : typeof record.licenseNumber === "string"
        ? record.licenseNumber.trim()
        : undefined;

  // Regla S9 / HU-ADMIN-01/CA-01: Evidencia de colegiatura o credencial clínica al asignar roles clínicos
  if (role === UserRole.PSYCHOLOGIST || role === UserRole.CLINICAL_REVIEWER) {
    if (
      !clinicalAuthorizationEvidence ||
      clinicalAuthorizationEvidence.length < 5
    ) {
      throw new MissingClinicalAuthorizationEvidenceError(
        `La asignación del rol ${role} requiere evidencia de colegiatura o autorización clínica formal (mínimo 5 caracteres) (HU-ADMIN-01/CA-01, S9).`,
      );
    }
  }

  return {
    role,
    clinicalAuthorizationEvidence,
    licenseNumber:
      typeof record.licenseNumber === "string"
        ? record.licenseNumber.trim()
        : undefined,
  };
}

/**
 * Lista negra de claves que representan datos clínicos individuales, respuestas o narrativas de fichas
 * que un administrador jamás debe visualizar (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02, S9).
 * No prohíbe fullName ni email porque son datos identificadores administrativos legítimos.
 */
export const PROHIBITED_ADMIN_USER_CLINICAL_KEYS = new Set([
  "topics",
  "concerns",
  "goals",
  "questions",
  "clinicalnotes",
  "answers",
  "itemresponses",
  "phq9",
  "gad7",
  "scores",
  "score",
  "symptoms",
  "narrative",
  "diagnosis",
  "prompttext",
  "responsetext",
  "confidentialnote",
  "preparationsheet",
  "preparation_sheet",
  "assessment",
  "assessments",
  "clinicaldata",
]);

/**
 * Valida de forma estricta que los datos de un usuario expuestos para administración general
 * NO contengan secretos técnicos ni respuestas/fichas/datos clínicos individuales (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02, S9)
 */
export function assertAdminUserExcludesSecretsAndClinicalData(
  user: unknown,
): void {
  if (!user || typeof user !== "object") return;

  const jsonStr = JSON.stringify(user).toLowerCase();

  // 1. Prohibición estricta de secretos técnicos (passwordHash, salt, tokens, keys)
  for (const secretToken of PROHIBITED_AUDIT_SECRET_KEYS) {
    if (
      jsonStr.includes(`"${secretToken}"`) ||
      jsonStr.includes(`"${secretToken}":`)
    ) {
      throw new Error(
        `Secreto técnico detectado en datos de usuario para administración: "${secretToken}" (S9).`,
      );
    }
  }

  // 2. Prohibición estricta de respuestas o datos clínicos individuales (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02)
  for (const clinicalToken of PROHIBITED_ADMIN_USER_CLINICAL_KEYS) {
    if (
      jsonStr.includes(`"${clinicalToken}"`) ||
      jsonStr.includes(`"${clinicalToken}":`)
    ) {
      throw new Error(
        `Dato clínico individual detectado en datos de usuario para administración: "${clinicalToken}" (RF-ADMIN-01/CA-01, HU-ADMIN-01/CA-02, S9).`,
      );
    }
  }
}

// ==============================================================================
// 15. Gestión de Incidentes Técnicos y Alertas de Observabilidad (CM-ADM-010 / S10 / RF-ADMIN-07, RNF-OBS-03, HU-ADMIN-05)
// ==============================================================================

export enum IncidentStatus {
  OPEN = "OPEN",
  IN_REVIEW = "IN_REVIEW",
  MITIGATED = "MITIGATED",
  CLOSED = "CLOSED",
}

export enum IncidentCategory {
  SECURITY = "SECURITY",
  LLM = "LLM",
  AVAILABILITY = "AVAILABILITY",
  DATA = "DATA",
  OTHER = "OTHER",
}

export enum IncidentSeverity {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  CRITICAL = "CRITICAL",
}

export interface IncidentDto {
  id: string;
  title: string;
  description?: string | null;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  reportedByUserId?: string | null;
  assignedToUserId?: string | null;
  fingerprint?: string | null;
  occurrenceCount: number;
  lastOccurredAt?: string | null;
  resolutionSummary?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIncidentDto {
  title: string;
  description?: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  assignedToUserId?: string;
  fingerprint?: string;
}

export interface UpdateIncidentDto {
  status?: IncidentStatus;
  assignedToUserId?: string | null;
  severity?: IncidentSeverity;
  resolutionSummary?: string;
}

export interface IncidentFilterQuery {
  status?: IncidentStatus;
  category?: IncidentCategory;
  severity?: IncidentSeverity;
}

export class IncidentHealthDataExposureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IncidentHealthDataExposureError";
  }
}

export class InvalidIncidentTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidIncidentTransitionError";
  }
}

export class MissingIncidentResolutionSummaryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingIncidentResolutionSummaryError";
  }
}

/**
 * Lista negra estricta de términos de salud mental, diagnósticos clínicos y datos médicos
 * que JAMÁS deben figurar en títulos, descripciones o alertas de incidentes técnicos (RNF-OBS-03, Spec S10: "alerta no muestra salud").
 */
export const PROHIBITED_INCIDENT_HEALTH_KEYS = new Set([
  "phq9",
  "phq_9",
  "gad7",
  "gad_7",
  "depression",
  "depresion",
  "ansiedad",
  "anxiety",
  "suicid",
  "ideacion",
  "autolesion",
  "diagnostico",
  "diagnosis",
  "clinicalnotes",
  "clinical_notes",
  "clinicaldata",
  "puntaje",
  "score",
  "scores",
  "symptoms",
  "sintomas",
  "patient",
  "paciente",
  "therapy",
  "terapia",
  "treatment",
  "tratamiento",
  "preparationsheet",
  "preparation_sheet",
]);

/**
 * Aserción estricta de que una alerta o incidente técnico excluye totalmente datos de salud mental y secretos (Spec S10)
 */
export function assertIncidentExcludesHealthAndSecrets(data: unknown): void {
  if (!data || typeof data !== "object") return;

  const jsonStr = JSON.stringify(data).toLowerCase();

  // 1. Prohibición estricta de secretos técnicos (passwordHash, jwt, tokens, etc.)
  for (const secretToken of PROHIBITED_AUDIT_SECRET_KEYS) {
    if (
      jsonStr.includes(`"${secretToken}"`) ||
      jsonStr.includes(`"${secretToken}":`) ||
      (secretToken.length >= 6 && jsonStr.includes(secretToken))
    ) {
      throw new Error(
        `Secreto técnico detectado en incidente/alerta: "${secretToken}" (RNF-SEC-01, S10).`,
      );
    }
  }

  // 2. Prohibición estricta de datos de salud y diagnósticos clínicos (RNF-OBS-03, Spec S10: "alerta no muestra salud")
  for (const healthToken of PROHIBITED_INCIDENT_HEALTH_KEYS) {
    if (jsonStr.includes(healthToken)) {
      throw new IncidentHealthDataExposureError(
        `Violación de privacidad: la alerta o incidente técnico contiene datos o términos de salud confidenciales: "${healthToken}" (Spec S10 / RNF-OBS-03 / Ley N° 30947).`,
      );
    }
  }
}

/**
 * Valida la transición de estado del ciclo de vida de un incidente:
 * OPEN -> IN_REVIEW -> MITIGATED -> CLOSED (RF-ADMIN-07/CA-01, S10)
 * Requiere resolutionSummary al transicionar a CLOSED (HU-ADMIN-05/CA-02).
 */
export function validateIncidentTransition(
  currentStatus: IncidentStatus,
  targetStatus: IncidentStatus,
  resolutionSummary?: string,
): void {
  if (currentStatus === targetStatus) {
    return;
  }

  // Transiciones válidas en el ciclo de vida
  const allowedTransitions: Record<IncidentStatus, IncidentStatus[]> = {
    [IncidentStatus.OPEN]: [
      IncidentStatus.IN_REVIEW,
      IncidentStatus.MITIGATED,
      IncidentStatus.CLOSED,
    ],
    [IncidentStatus.IN_REVIEW]: [
      IncidentStatus.OPEN,
      IncidentStatus.MITIGATED,
      IncidentStatus.CLOSED,
    ],
    [IncidentStatus.MITIGATED]: [
      IncidentStatus.OPEN,
      IncidentStatus.IN_REVIEW,
      IncidentStatus.CLOSED,
    ],
    [IncidentStatus.CLOSED]: [IncidentStatus.OPEN], // Solo reapertura explícita
  };

  const allowed = allowedTransitions[currentStatus] || [];
  if (!allowed.includes(targetStatus)) {
    throw new InvalidIncidentTransitionError(
      `Transición no permitida de estado ${currentStatus} a ${targetStatus}. Transiciones válidas: ${allowed.join(", ")} (RF-ADMIN-07/CA-01, S10).`,
    );
  }

  // Al cerrar, se exige resumen de resolución (HU-ADMIN-05/CA-02)
  if (targetStatus === IncidentStatus.CLOSED) {
    if (!resolutionSummary || resolutionSummary.trim().length < 5) {
      throw new MissingIncidentResolutionSummaryError(
        "El cierre de un incidente requiere un resumen de resolución técnico de al menos 5 caracteres (HU-ADMIN-05/CA-02, Spec S10).",
      );
    }
  }
}

/**
 * Valida el payload de creación de un incidente técnico garantizando exclusión de salud y secretos
 */
export function validateCreateIncidentPayload(
  data: unknown,
): CreateIncidentDto {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(
      "El payload de creación de incidente debe ser un objeto JSON válido.",
    );
  }

  const record = data as Record<string, unknown>;

  if (typeof record.title !== "string" || record.title.trim().length === 0) {
    throw new Error(
      "El título del incidente es obligatorio y debe ser una cadena no vacía.",
    );
  }

  if (record.title.length > 250) {
    throw new Error(
      "El título del incidente no puede exceder 250 caracteres (DOC-09 §12.2).",
    );
  }

  const category = record.category as IncidentCategory;
  if (!category || !Object.values(IncidentCategory).includes(category)) {
    throw new Error(
      `Categoría de incidente inválida: '${record.category}'. Categorías válidas: ${Object.values(IncidentCategory).join(", ")}.`,
    );
  }

  const severity = record.severity as IncidentSeverity;
  if (!severity || !Object.values(IncidentSeverity).includes(severity)) {
    throw new Error(
      `Severidad de incidente inválida: '${record.severity}'. Severidades válidas: ${Object.values(IncidentSeverity).join(", ")}.`,
    );
  }

  // Validación estricta anti-fuga de salud y secretos (Spec S10)
  assertIncidentExcludesHealthAndSecrets(record);

  return {
    title: record.title.trim(),
    description:
      typeof record.description === "string"
        ? record.description.trim()
        : undefined,
    category,
    severity,
    assignedToUserId:
      typeof record.assignedToUserId === "string"
        ? record.assignedToUserId.trim()
        : undefined,
    fingerprint:
      typeof record.fingerprint === "string"
        ? record.fingerprint.trim()
        : undefined,
  };
}

/**
 * Valida el payload de actualización de un incidente técnico
 */
export function validateUpdateIncidentPayload(
  data: unknown,
  currentStatus: IncidentStatus,
): UpdateIncidentDto {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(
      "El payload de actualización de incidente debe ser un objeto JSON válido.",
    );
  }

  const record = data as Record<string, unknown>;

  // Validación estricta anti-fuga de salud y secretos (Spec S10)
  assertIncidentExcludesHealthAndSecrets(record);

  let targetStatus: IncidentStatus | undefined;
  if (record.status !== undefined) {
    targetStatus = record.status as IncidentStatus;
    if (!Object.values(IncidentStatus).includes(targetStatus)) {
      throw new Error(
        `Estado de incidente inválido: '${record.status}'. Estados válidos: ${Object.values(IncidentStatus).join(", ")}.`,
      );
    }
  }

  let severity: IncidentSeverity | undefined;
  if (record.severity !== undefined) {
    severity = record.severity as IncidentSeverity;
    if (!Object.values(IncidentSeverity).includes(severity)) {
      throw new Error(
        `Severidad de incidente inválida: '${record.severity}'. Severidades válidas: ${Object.values(IncidentSeverity).join(", ")}.`,
      );
    }
  }

  const resolutionSummary =
    typeof record.resolutionSummary === "string"
      ? record.resolutionSummary.trim()
      : undefined;

  if (targetStatus) {
    validateIncidentTransition(currentStatus, targetStatus, resolutionSummary);
  }

  return {
    status: targetStatus,
    assignedToUserId:
      record.assignedToUserId === null
        ? null
        : typeof record.assignedToUserId === "string"
          ? record.assignedToUserId.trim()
          : undefined,
    severity,
    resolutionSummary,
  };
}

// ==============================================================================
// 16. Evaluación de Usabilidad y Métricas de Adopción (CM-ADM-011 / S11 / RNF-USE-10)
// ==============================================================================

export enum UsabilityTaskCode {
  EXPLORE_RESOURCE = "EXPLORE_RESOURCE",
  PREVENTIVE_SCREENING = "PREVENTIVE_SCREENING",
  SIMULATOR_SCENARIO = "SIMULATOR_SCENARIO",
  PREPARATION_VISIT_QR = "PREPARATION_VISIT_QR",
  ADMIN_METRICS_DASHBOARD = "ADMIN_METRICS_DASHBOARD",
}

export enum ParticipantsGateStatus {
  COMPLETED = "COMPLETED",
  PENDING = "PENDING",
}

export interface UsabilitySessionResult {
  sessionId: string;
  taskCode: UsabilityTaskCode;
  durationSeconds: number;
  errorsCount: number;
  completed: boolean;
  clarityRating: number; // 1-5 (escala Likert de claridad y percepción)
  isSynthetic: boolean;
  participantRole: string; // "PILOT_STUDENT", "SYNTHETIC_PEER", "TEST_USER"
  notes?: string;
}

export interface UsabilityEvaluationReportDto {
  reportDate: string;
  participantsGateStatus: ParticipantsGateStatus;
  participantsGateNote: string;
  totalSessions: number;
  completedSessions: number;
  taskCompletionRate: number; // porcentaje 0-100
  averageDurationSeconds: number;
  averageErrorsPerSession: number;
  averageClarityRating: number; // 1.0 - 5.0
  sessions: UsabilitySessionResult[];
}

export class ProhibitedClinicalQuestionInUsabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProhibitedClinicalQuestionInUsabilityError";
  }
}

/**
 * Salvaguarda que garantiza que las encuestas y guiones de usabilidad NO se conviertan
 * en instrumentos clínicos ni recolecten diagnósticos psicológicos (CM-ADM-011 / Spec S11).
 */
export function assertUsabilityExcludesClinicalQuestions(
  surveyData: unknown,
): void {
  if (!surveyData || typeof surveyData !== "object") return;

  const jsonStr = JSON.stringify(surveyData).toLowerCase();

  for (const clinicalKey of PROHIBITED_INCIDENT_HEALTH_KEYS) {
    if (jsonStr.includes(clinicalKey)) {
      throw new ProhibitedClinicalQuestionInUsabilityError(
        `Violación de frontera clínica: la encuesta o guion de usabilidad contiene términos clínicos/diagnósticos prohibidos: "${clinicalKey}" (Spec S11 / RNF-USE-10 / Ley N° 30947).`,
      );
    }
  }
}

/**
 * Construye y consolida el reporte de evaluación de usabilidad a partir de los resultados de las sesiones
 */
export function buildUsabilityEvaluationReport(
  sessions: UsabilitySessionResult[],
  hasRealLiveParticipants: boolean,
): UsabilityEvaluationReportDto {
  for (const session of sessions) {
    assertUsabilityExcludesClinicalQuestions(session);
  }

  const totalSessions = sessions.length;
  if (totalSessions === 0) {
    return {
      reportDate: new Date().toISOString(),
      participantsGateStatus: ParticipantsGateStatus.PENDING,
      participantsGateNote:
        "Sin participantes reales de campo registrados; compuerta PARTICIPANTES queda en PENDING sin inventar datos (Spec S11 / DOC-22).",
      totalSessions: 0,
      completedSessions: 0,
      taskCompletionRate: 0,
      averageDurationSeconds: 0,
      averageErrorsPerSession: 0,
      averageClarityRating: 0,
      sessions: [],
    };
  }

  const completedSessions = sessions.filter((s) => s.completed).length;
  const taskCompletionRate = Math.round(
    (completedSessions / totalSessions) * 100,
  );
  const totalDuration = sessions.reduce((acc, s) => acc + s.durationSeconds, 0);
  const totalErrors = sessions.reduce((acc, s) => acc + s.errorsCount, 0);
  const totalClarity = sessions.reduce((acc, s) => acc + s.clarityRating, 0);

  const averageDurationSeconds =
    Math.round((totalDuration / totalSessions) * 10) / 10;
  const averageErrorsPerSession =
    Math.round((totalErrors / totalSessions) * 10) / 10;
  const averageClarityRating =
    Math.round((totalClarity / totalSessions) * 10) / 10;

  // Regla S11: "si no hay participantes queda pendiente, nunca inventado"
  const participantsGateStatus = hasRealLiveParticipants
    ? ParticipantsGateStatus.COMPLETED
    : ParticipantsGateStatus.PENDING;

  const participantsGateNote = hasRealLiveParticipants
    ? "Evaluación completada con participantes reales de prueba según guion establecido."
    : "Evaluación ejecutada con usuarios ficticios y guion sintético automatizado; compuerta de participantes humanos de campo queda en PENDING (Spec S11 / RNF-USE-10).";

  return {
    reportDate: new Date().toISOString(),
    participantsGateStatus,
    participantsGateNote,
    totalSessions,
    completedSessions,
    taskCompletionRate,
    averageDurationSeconds,
    averageErrorsPerSession,
    averageClarityRating,
    sessions,
  };
}
