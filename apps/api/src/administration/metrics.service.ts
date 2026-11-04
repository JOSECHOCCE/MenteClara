import { Injectable, BadRequestException, Inject } from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  MetricEventCode,
  MetricModuleCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  validateRecordMetricEvent,
  validateMetricSummaryQuery,
  type MetricAggregatedSummaryDto,
} from "@campusmente/contracts";

export interface RecordEventResult {
  success: boolean;
  eventId: string;
  duplicated: boolean;
}

/**
 * Servicio de métricas de uso y telemetría operativa no clínica (CM-ADM-001 / RF-ADMIN-03, RNF-OBS-02, S1)
 */
@Injectable()
export class MetricsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Ingiere y persiste un evento operativo de forma estrictamente idempotente.
   * Regla S1: "Inicio directo y borrador cuentan una vez; bots/retry no inflan; ningún payload acepta texto psicológico".
   */
  async recordEvent(input: unknown): Promise<RecordEventResult> {
    const validation = validateRecordMetricEvent(input);
    if (!validation.success || !validation.data) {
      throw new BadRequestException(validation.error || "Evento de métrica inválido.");
    }

    const {
      eventId,
      eventCode,
      module,
      source,
      actorHash,
      facultyCode,
      campus,
      metadata,
      occurredAt,
    } = validation.data;

    // Comprobación de idempotencia: si el eventId ya fue registrado, se ignora la duplicación sin inflar métricas
    const existing = await this.prisma.usageMetricEvent.findUnique({
      where: { eventId: eventId! },
    });

    if (existing) {
      return {
        success: true,
        eventId: existing.eventId,
        duplicated: true,
      };
    }

    await this.prisma.usageMetricEvent.create({
      data: {
        eventId: eventId!,
        eventCode,
        module,
        source: source ?? "DIRECT",
        actorHash: actorHash ?? null,
        facultyCode: facultyCode ?? null,
        campus: campus ?? null,
        metadata: (metadata as any) ?? null,
        occurredAt: occurredAt ? new Date(occurredAt) : new Date(),
      },
    });

    return {
      success: true,
      eventId: eventId!,
      duplicated: false,
    };
  }

  /**
   * Genera el resumen agregado de métricas para un período seleccionado (RF-ADMIN-03/CA-02, HU-ADMIN-03/CA-01).
   * Incorpora obligatoriamente la cláusula de descargo legal de la Ley N° 30947 (RF-ADMIN-03/CA-03).
   */
  async getAggregatedSummary(query: unknown): Promise<MetricAggregatedSummaryDto> {
    const validation = validateMetricSummaryQuery(query);
    if (!validation.success || !validation.data) {
      throw new BadRequestException(validation.error || "Consulta de período de métricas inválida.");
    }

    const { startDate, endDate, module, facultyCode, campus } = validation.data;

    const where: any = {
      occurredAt: {
        gte: new Date(startDate),
        lte: new Date(endDate),
      },
    };

    if (module) {
      where.module = module;
    }
    if (facultyCode) {
      where.facultyCode = facultyCode;
    }
    if (campus) {
      where.campus = campus;
    }

    const events = await this.prisma.usageMetricEvent.findMany({
      where,
      select: {
        eventCode: true,
        module: true,
        actorHash: true,
        metadata: true,
      },
    });

    const totals: Partial<Record<MetricEventCode, number>> = {};
    const byModule: Partial<
      Record<
        MetricModuleCode,
        {
          totalEvents: number;
          errors: number;
          avgLatencyMs?: number;
        }
      >
    > = {};

    const uniqueActorHashes = new Set<string>();
    const moduleLatencies: Record<string, number[]> = {};

    for (const evt of events) {
      const code = evt.eventCode as MetricEventCode;
      totals[code] = (totals[code] || 0) + 1;

      const mod = evt.module as MetricModuleCode;
      if (!byModule[mod]) {
        byModule[mod] = {
          totalEvents: 0,
          errors: 0,
        };
      }
      byModule[mod]!.totalEvents += 1;

      if (evt.actorHash) {
        uniqueActorHashes.add(evt.actorHash);
      }

      // Observabilidad: conteo de errores por módulo (RNF-OBS-02)
      const meta = (evt.metadata as Record<string, unknown>) || {};
      const isError =
        code === MetricEventCode.SYSTEM_MODULE_ERROR ||
        (typeof meta.statusCode === "number" && meta.statusCode >= 400);

      if (isError) {
        byModule[mod]!.errors += 1;
      }

      // Latencia observada
      if (typeof meta.latencyMs === "number" && meta.latencyMs >= 0) {
        if (!moduleLatencies[mod]) {
          moduleLatencies[mod] = [];
        }
        moduleLatencies[mod].push(meta.latencyMs);
      }
    }

    // Calcular promedios de latencia por módulo
    for (const [modKey, latencies] of Object.entries(moduleLatencies)) {
      const mod = modKey as MetricModuleCode;
      if (byModule[mod] && latencies.length > 0) {
        const sum = latencies.reduce((acc, curr) => acc + curr, 0);
        byModule[mod]!.avgLatencyMs = Math.round(sum / latencies.length);
      }
    }

    return {
      period: {
        startDate,
        endDate,
      },
      disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
      totals,
      byModule,
      uniqueUsersCount: uniqueActorHashes.size,
      generatedAt: new Date().toISOString(),
    };
  }
}
