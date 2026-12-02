import {
  Injectable,
  BadRequestException,
  Inject,
  Optional,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  MetricEventCode,
  MetricModuleCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  K_ANONYMITY_THRESHOLD,
  createAnonymizedActorHash,
  computeSafePopulationDisplay,
  applyKAnonymitySuppression,
  validateRecordMetricEvent,
  validateMetricSummaryQuery,
  buildDashboardMetricsViewModel,
  formatAggregatedMetricsToCsv,
  type MetricAggregatedSummaryDto,
  type DashboardMetricsViewModel,
  type AuthenticatedUser,
} from "@campusmente/contracts";

export interface RecordEventResult {
  success: boolean;
  eventId: string;
  duplicated: boolean;
}

/**
 * Servicio de métricas de uso y telemetría operativa no clínica (CM-ADM-001, CM-ADM-002 / RF-ADMIN-03, RNF-OBS-02, S1, S2)
 */
@Injectable()
export class MetricsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional()
    @Inject(AuditService)
    private readonly auditService?: AuditService,
  ) {}

  /**
   * Ingiere y valida un evento de uso operativo verificando referencias publicadas/propias y rechazando campos extra o IDs ajenos.
   * Regla S1: "Inicio directo y borrador cuentan una vez; bots/retry no inflan; ningún payload acepta texto psicológico".
   * Regla S2: "Lectura/repetición/eventId siguen definición de métrica; id ajeno/extra campos rechazados".
   */
  async recordUsageEvent(
    input: unknown,
    context?: { userId?: string },
  ): Promise<RecordEventResult> {
    // Si viene usuario autenticado y no se proporcionó actorHash, derivar actorHash determinista
    let enrichedInput = input;
    if (
      context?.userId &&
      input &&
      typeof input === "object" &&
      !("actorHash" in input)
    ) {
      enrichedInput = {
        ...input,
        actorHash: createAnonymizedActorHash(context.userId),
      };
    }

    const validation = validateRecordMetricEvent(enrichedInput);
    if (!validation.success || !validation.data) {
      throw new BadRequestException(
        validation.error || "Evento de métrica inválido.",
      );
    }

    const {
      eventId,
      eventCode,
      module,
      source,
      entityId,
      actorHash,
      facultyCode,
      campus,
      metadata,
      occurredAt,
    } = validation.data;

    // Regla S2: Validación de referencia publicada para RESOURCE_ACCESSED
    if (eventCode === MetricEventCode.RESOURCE_ACCESSED && entityId) {
      const resource = await this.prisma.contentResource.findFirst({
        where: {
          OR: [{ id: entityId }, { slug: entityId }],
          versions: {
            some: {
              status: "PUBLISHED",
            },
          },
        },
      });

      if (!resource) {
        throw new BadRequestException(
          `El recurso '${entityId}' no existe o no cuenta con una versión formalmente publicada (S2: referencia publicada requerida).`,
        );
      }
    }

    // Regla S2: Validación de referencia propia para PREPARATION_SHEET_CREATED (rechazar id ajeno)
    if (
      eventCode === MetricEventCode.PREPARATION_SHEET_CREATED &&
      entityId &&
      context?.userId
    ) {
      const sheet = await this.prisma.preparationSheet.findUnique({
        where: { id: entityId },
        select: { userId: true },
      });

      if (sheet && sheet.userId !== context.userId) {
        throw new BadRequestException(
          "No autorizado para registrar métricas sobre una ficha de preparación ajena (S2: id ajeno rechazado).",
        );
      }
    }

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
   * Compatibilidad hacia atrás con recordEvent
   */
  async recordEvent(input: unknown): Promise<RecordEventResult> {
    return this.recordUsageEvent(input);
  }

  /**
   * Genera el resumen agregado de métricas para un período seleccionado (RF-ADMIN-03/CA-02, HU-ADMIN-03/CA-01).
   * Incorpora obligatoriamente la cláusula de descargo legal de la Ley N° 30947 (RF-ADMIN-03/CA-03).
   */
  async getAggregatedSummary(
    query: unknown,
  ): Promise<MetricAggregatedSummaryDto> {
    const validation = validateMetricSummaryQuery(query);
    if (!validation.success || !validation.data) {
      throw new BadRequestException(
        validation.error || "Consulta de período de métricas inválida.",
      );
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
        facultyCode: true,
        campus: true,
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

    // Mapas para acumular agrupaciones demográficas antes de aplicar supresión k-anónima
    const facultyMap = new Map<
      string,
      { totalEvents: number; userHashes: Set<string> }
    >();
    const campusMap = new Map<
      string,
      { totalEvents: number; userHashes: Set<string> }
    >();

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

      // Agrupación por facultad
      if (evt.facultyCode) {
        if (!facultyMap.has(evt.facultyCode)) {
          facultyMap.set(evt.facultyCode, {
            totalEvents: 0,
            userHashes: new Set(),
          });
        }
        const fEntry = facultyMap.get(evt.facultyCode)!;
        fEntry.totalEvents += 1;
        if (evt.actorHash) fEntry.userHashes.add(evt.actorHash);
      }

      // Agrupación por sede/campus
      if (evt.campus) {
        if (!campusMap.has(evt.campus)) {
          campusMap.set(evt.campus, { totalEvents: 0, userHashes: new Set() });
        }
        const cEntry = campusMap.get(evt.campus)!;
        cEntry.totalEvents += 1;
        if (evt.actorHash) cEntry.userHashes.add(evt.actorHash);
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

    const totalUniqueUsers = uniqueActorHashes.size;
    const populationSafety = computeSafePopulationDisplay(
      totalUniqueUsers,
      K_ANONYMITY_THRESHOLD,
    );

    // Preparar desgloses con algoritmo canónico de supresión primaria y residual (S3, DOC-22 §8)
    const rawFacultyGroups = Array.from(facultyMap.entries()).map(
      ([key, data]) => ({
        key,
        totalEvents: data.totalEvents,
        uniqueUsersCount: data.userHashes.size,
      }),
    );

    const rawCampusGroups = Array.from(campusMap.entries()).map(
      ([key, data]) => ({
        key,
        totalEvents: data.totalEvents,
        uniqueUsersCount: data.userHashes.size,
      }),
    );

    const byFaculty = applyKAnonymitySuppression(
      rawFacultyGroups,
      totalUniqueUsers,
      K_ANONYMITY_THRESHOLD,
    );
    const byCampus = applyKAnonymitySuppression(
      rawCampusGroups,
      totalUniqueUsers,
      K_ANONYMITY_THRESHOLD,
    );

    return {
      period: {
        startDate,
        endDate,
      },
      disclaimer: NON_CLINICAL_POPULATION_DISCLAIMER,
      isSuppressed: populationSafety.isSuppressed,
      uniqueUsersCount: populationSafety.count,
      displayUsersCount: populationSafety.displayValue,
      totals,
      byModule,
      byFaculty: byFaculty.length > 0 ? byFaculty : undefined,
      byCampus: byCampus.length > 0 ? byCampus : undefined,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Genera el modelo de vista seguro para el panel de métricas administrativas (CM-ADM-004 / S4 / HU-ADMIN-03).
   * Regla S4: "UI reproduce payload agregado; grupos ocultos no se vuelven cero; admin no obtiene detalle individual".
   */
  async getDashboardViewModel(
    query: unknown,
  ): Promise<DashboardMetricsViewModel> {
    const summary = await this.getAggregatedSummary(query);
    return buildDashboardMetricsViewModel(summary);
  }

  /**
   * Exporta las métricas agregadas en formato CSV seguro, sanitizado y auditable (CM-ADM-005 / S5 / RF-ADMIN-05).
   * Regla S5: "CSV equivale al panel permitido; no identificadores/textos; exportación auditable y roles denegados".
   */
  async exportAggregatedMetricsCsv(
    query: unknown,
    context?: {
      user?: AuthenticatedUser;
      ipHash?: string;
      requestId?: string;
    },
  ): Promise<{
    csv: string;
    filename: string;
    summary: MetricAggregatedSummaryDto;
  }> {
    const summary = await this.getAggregatedSummary(query);
    const csv = formatAggregatedMetricsToCsv(summary);

    // Registro auditable obligatorio de la exportación (RF-ADMIN-05/CA-02, HU-ADMIN-06/CA-01)
    if (this.auditService) {
      await this.auditService.record({
        action: "EXPORT_AGGREGATED_METRICS_CSV",
        entityType: "METRICS_EXPORT",
        actorId: context?.user?.id ?? "SYSTEM",
        actorRole: context?.user?.role ?? "ADMIN",
        outcome: "SUCCESS",
        metadata: {
          startDate: summary.period.startDate,
          endDate: summary.period.endDate,
          totalUsers: summary.displayUsersCount,
          isSuppressed: summary.isSuppressed,
          format: "CSV",
          requestId: context?.requestId,
        },
        ipHash: context?.ipHash,
      });
    } else if ((this.prisma as any).auditEvent) {
      await (this.prisma as any).auditEvent.create({
        data: {
          action: "EXPORT_AGGREGATED_METRICS_CSV",
          entityType: "METRICS_EXPORT",
          actorId: context?.user?.id ?? null,
          actorRole: context?.user?.role ? String(context.user.role) : null,
          outcome: "SUCCESS",
          metadata: {
            startDate: summary.period.startDate,
            endDate: summary.period.endDate,
            totalUsers: summary.displayUsersCount,
            isSuppressed: summary.isSuppressed,
            format: "CSV",
          },
        },
      });
    }

    const startSlug = summary.period.startDate.slice(0, 10);
    const endSlug = summary.period.endDate.slice(0, 10);
    const filename = `metricas_agregadas_${startSlug}_a_${endSlug}.csv`;

    return { csv, filename, summary };
  }
}
