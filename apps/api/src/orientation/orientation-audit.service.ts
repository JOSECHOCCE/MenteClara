import { Injectable, Inject, Optional } from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  assertSafeCopilotTelemetry,
  aggregateCopilotMetrics,
  type CopilotTelemetryRecord,
  type CopilotAggregatedMetricsDto,
} from "@campusmente/contracts";

/**
 * Servicio de auditoría técnica y telemetría de interacción del copiloto (RF-LLM-09, RNF-LLM-10, S10)
 *
 * Principios inquebrantables de privacidad:
 * 1. Minimización estricta: NUNCA almacena textos completos de consultas ni respuestas de LLM.
 * 2. Cero FK inexistente: El actorId es opcional y no tiene foreign key obligatoria, permitiendo
 *    registrar bloqueos tempranos y accesos anónimos sin errores de integridad referencial.
 * 3. Agregación analítica: Los administradores consultan métricas consolidadas (latencia, fallos,
 *    bloqueos) sin acceso a conversaciones individuales.
 */
@Injectable()
export class OrientationAuditService {
  constructor(
    @Optional()
    @Inject(PrismaService)
    private readonly prisma?: PrismaService,
  ) {}

  /**
   * Registra un evento de telemetría técnica validando previamente las reglas de privacidad.
   */
  async recordTelemetry(record: CopilotTelemetryRecord) {
    // 1. Guardrail de privacidad en memoria: lanza excepción si detecta consultas o texto libre
    assertSafeCopilotTelemetry(record as unknown as Record<string, unknown>);

    // 2. Si no hay conexión Prisma (ej. tests unitarios aislados), retorna objeto simulado
    if (!this.prisma) {
      return {
        id: "mock-telemetry-id",
        ...record,
        createdAt: new Date(),
      };
    }

    return await this.prisma.copilotAuditLog.create({
      data: {
        taskCode: record.taskCode,
        outcome: record.outcome,
        filterResult: record.filterResult,
        latencyMs: Math.max(0, Math.round(record.latencyMs)),
        promptVersion: record.promptVersion ?? null,
        modelId: record.modelId ?? null,
        reasonCode: record.reasonCode ?? null,
        sourcesCount: record.sourcesCount ?? 0,
        actionsCount: record.actionsCount ?? 0,
        actorId: record.actorId ?? null,
        actorRole: record.actorRole ?? null,
        metadata: record.metadata ? (record.metadata as any) : undefined,
      },
    });
  }

  /**
   * Retorna métricas técnicas agregadas para el panel de administración (RF-LLM-09/CA-02, RNF-LLM-10/CA-02).
   */
  async getAggregatedMetrics(options?: {
    taskCode?: string;
    from?: Date;
    to?: Date;
  }): Promise<CopilotAggregatedMetricsDto> {
    if (!this.prisma) {
      return aggregateCopilotMetrics([]);
    }

    const logs = await this.prisma.copilotAuditLog.findMany({
      where: {
        ...(options?.taskCode ? { taskCode: options.taskCode } : {}),
        ...(options?.from || options?.to
          ? {
              createdAt: {
                ...(options?.from ? { gte: options.from } : {}),
                ...(options?.to ? { lte: options.to } : {}),
              },
            }
          : {}),
      },
      select: {
        taskCode: true,
        outcome: true,
        filterResult: true,
        latencyMs: true,
        reasonCode: true,
      },
    });

    return aggregateCopilotMetrics(logs as any);
  }
}
