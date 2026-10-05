import { Injectable, Optional, Inject } from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";

export interface HealthCheckResult {
  status: "ok" | "error";
  timestamp: string;
  uptimeSeconds: number;
}

export interface ReadinessChecks {
  database: "connected" | "disconnected";
  migrations: "applied" | "pending" | "unknown";
}

export interface ReadinessCheckResult extends HealthCheckResult {
  database: "connected" | "disconnected";
  checks: ReadinessChecks;
}

@Injectable()
export class HealthService {
  private readonly startTime = Date.now();
  private dbConnectedChecker: (() => Promise<boolean>) | null = null;
  private migrationsChecker: (() => Promise<boolean>) | null = null;

  constructor(
    @Optional()
    @Inject(PrismaService)
    private readonly prisma?: PrismaService,
  ) {}

  /**
   * Permite inyectar o mockear el comprobador de conexión a base de datos.
   */
  setDatabaseChecker(checker: () => Promise<boolean>) {
    this.dbConnectedChecker = checker;
  }

  /**
   * Permite inyectar o mockear el comprobador de estado de migraciones.
   */
  setMigrationsChecker(checker: () => Promise<boolean>) {
    this.migrationsChecker = checker;
  }

  /**
   * Liveness probe: Comprueba que el proceso de Node.js y el event loop están vivos y respondiendo.
   * No depende de bases de datos ni servicios externos.
   */
  getLiveness(): HealthCheckResult {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  /**
   * Readiness probe: Comprueba que el servicio está listo para recibir tráfico de usuario.
   * Valida conectividad a PostgreSQL y aplicación de migraciones de esquema.
   * En caso de fallo, degrada a 'error' sin exponer secretos ni stack traces.
   */
  async getReadiness(): Promise<ReadinessCheckResult> {
    const liveness = this.getLiveness();
    let dbStatus: "connected" | "disconnected" = "disconnected";
    let migrationsStatus: "applied" | "pending" | "unknown" = "unknown";

    // 1. Verificación de conectividad a PostgreSQL
    if (this.dbConnectedChecker) {
      try {
        const isConnected = await this.dbConnectedChecker();
        dbStatus = isConnected ? "connected" : "disconnected";
      } catch {
        dbStatus = "disconnected";
      }
    } else if (this.prisma) {
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        dbStatus = "connected";
      } catch {
        dbStatus = "disconnected";
      }
    }

    // 2. Verificación de estado de migraciones
    if (this.migrationsChecker) {
      try {
        const isApplied = await this.migrationsChecker();
        migrationsStatus = isApplied ? "applied" : "pending";
      } catch {
        migrationsStatus = "unknown";
      }
    } else if (this.prisma && dbStatus === "connected") {
      try {
        const records = await this.prisma.$queryRaw<
          Array<{ migration_name: string }>
        >`
          SELECT migration_name FROM "_prisma_migrations" WHERE rolled_back_at IS NULL LIMIT 1
        `;
        migrationsStatus =
          records && records.length > 0 ? "applied" : "pending";
      } catch {
        migrationsStatus = "unknown";
      }
    }

    const isReady = dbStatus === "connected" && migrationsStatus === "applied";

    return {
      status: isReady ? "ok" : "error",
      timestamp: liveness.timestamp,
      uptimeSeconds: liveness.uptimeSeconds,
      database: dbStatus,
      checks: {
        database: dbStatus,
        migrations: migrationsStatus,
      },
    };
  }
}
