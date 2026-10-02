import { Injectable } from "@nestjs/common";

export interface HealthCheckResult {
  status: "ok" | "error";
  timestamp: string;
  uptimeSeconds: number;
}

export interface ReadinessCheckResult extends HealthCheckResult {
  database: "connected" | "disconnected";
}

@Injectable()
export class HealthService {
  private readonly startTime = Date.now();
  private dbConnectedChecker: (() => Promise<boolean>) | null = null;

  setDatabaseChecker(checker: () => Promise<boolean>) {
    this.dbConnectedChecker = checker;
  }

  getLiveness(): HealthCheckResult {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  async getReadiness(): Promise<ReadinessCheckResult> {
    const liveness = this.getLiveness();
    let dbStatus: "connected" | "disconnected" = "connected";

    if (this.dbConnectedChecker) {
      try {
        const isConnected = await this.dbConnectedChecker();
        dbStatus = isConnected ? "connected" : "disconnected";
      } catch {
        dbStatus = "disconnected";
      }
    }

    const overallStatus = dbStatus === "connected" ? "ok" : "error";

    return {
      status: overallStatus,
      timestamp: liveness.timestamp,
      uptimeSeconds: liveness.uptimeSeconds,
      database: dbStatus,
    };
  }
}
