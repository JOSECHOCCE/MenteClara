import { createHash } from "node:crypto";
import type { ValidationResult } from "./embeddings.js";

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
  return typeof eventId === "string" && CANONICAL_METRIC_EVENT_ID_REGEX.test(eventId.trim());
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
}

/**
 * DTO para respuesta agregada de métricas
 */
export interface MetricAggregatedSummaryDto {
  period: {
    startDate: string;
    endDate: string;
  };
  disclaimer: string;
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
  uniqueUsersCount: number;
  generatedAt: string;
}

/**
 * Genera un hash determinista de actor para agregación k-anónima sin exponer userId ni PII
 */
export function createAnonymizedActorHash(
  actorId: string,
  salt: string = "cm_metric_salt_2026_v1",
): string {
  return createHash("sha256")
    .update(`${salt}:${actorId}`)
    .digest("hex");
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
  } else if (source && source !== MetricSourceCode.DRAFT && source !== MetricSourceCode.DIRECT) {
    normalizedKey = `${normalizedKey}_${source}`;
  }

  // Regla S2: para lectura de recursos, deduplicar repetición continua por actor en ventana horaria si no se especifica
  let windowKey = periodWindow ?? "";
  if (!periodWindow && eventCode === MetricEventCode.RESOURCE_ACCESSED && actorHash && entityId) {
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

      if (PROHIBITED_PROPERTY_NAMES.has(normalizedKey)) {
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
export function validateRecordMetricEvent(data: unknown): ValidationResult<RecordMetricEventDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "El payload del evento de métrica debe ser un objeto válido." };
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
    if (typeof record.eventId !== "string" || !isCanonicalMetricEventId(record.eventId)) {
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

  const sourceVal = (record.source as MetricSourceCode) || MetricSourceCode.DIRECT;
  if (!Object.values(MetricSourceCode).includes(sourceVal)) {
    return {
      success: false,
      error: `Origen de evento no válido: '${String(sourceVal)}'.`,
    };
  }

  const entityId = typeof record.entityId === "string" ? record.entityId.slice(0, 128) : undefined;
  const actorHash = typeof record.actorHash === "string" ? record.actorHash.slice(0, 128) : undefined;
  const facultyCode = typeof record.facultyCode === "string" ? record.facultyCode.slice(0, 50) : undefined;
  const campus = typeof record.campus === "string" ? record.campus.slice(0, 50) : undefined;
  const metadata = typeof record.metadata === "object" && record.metadata !== null ? (record.metadata as Record<string, unknown>) : undefined;
  const occurredAt = typeof record.occurredAt === "string" ? record.occurredAt : undefined;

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
 * Valida un filtro de consulta por período de métricas (RF-ADMIN-03/CA-02, HU-ADMIN-03/CA-01)
 */
export function validateMetricSummaryQuery(data: unknown): ValidationResult<MetricSummaryQueryDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "La consulta debe ser un objeto válido." };
  }

  const record = data as Record<string, unknown>;
  const startDateStr = record.startDate;
  const endDateStr = record.endDate;

  if (typeof startDateStr !== "string" || typeof endDateStr !== "string") {
    return { success: false, error: "startDate y endDate son campos obligatorios de tipo string." };
  }

  const start = new Date(startDateStr).getTime();
  const end = new Date(endDateStr).getTime();

  if (isNaN(start) || isNaN(end)) {
    return { success: false, error: "startDate y endDate deben ser fechas en formato ISO válido." };
  }

  if (start > end) {
    return { success: false, error: "startDate no puede ser posterior a endDate." };
  }

  let moduleVal: MetricModuleCode | undefined;
  if (record.module) {
    if (!Object.values(MetricModuleCode).includes(record.module as MetricModuleCode)) {
      return { success: false, error: `Módulo inválido: '${String(record.module)}'.` };
    }
    moduleVal = record.module as MetricModuleCode;
  }

  return {
    success: true,
    data: {
      startDate: new Date(start).toISOString(),
      endDate: new Date(end).toISOString(),
      module: moduleVal,
      facultyCode: typeof record.facultyCode === "string" ? record.facultyCode : undefined,
      campus: typeof record.campus === "string" ? record.campus : undefined,
    },
  };
}

/**
 * Valida la estructura del resumen agregado de métricas garantizando el disclaimer legal
 */
export function validateMetricAggregatedSummary(data: unknown): ValidationResult<MetricAggregatedSummaryDto> {
  if (!data || typeof data !== "object") {
    return { success: false, error: "El resumen debe ser un objeto válido." };
  }

  const record = data as Record<string, unknown>;
  if (record.disclaimer !== NON_CLINICAL_POPULATION_DISCLAIMER) {
    return {
      success: false,
      error: "El resumen de métricas debe incluir obligatoriamente el descargo legal de la Ley N° 30947.",
    };
  }

  if (!record.period || typeof record.period !== "object") {
    return { success: false, error: "El resumen debe especificar el período consultado." };
  }

  if (typeof record.uniqueUsersCount !== "number" || record.uniqueUsersCount < 0) {
    return { success: false, error: "uniqueUsersCount debe ser un número entero no negativo." };
  }

  return {
    success: true,
    data: record as unknown as MetricAggregatedSummaryDto,
  };
}
