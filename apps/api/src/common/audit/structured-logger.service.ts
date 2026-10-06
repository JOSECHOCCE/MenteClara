import { Injectable, LoggerService, Scope } from "@nestjs/common";
import {
  createStructuredLog,
  redactSensitiveData,
} from "@campusmente/contracts";

export interface LogContextOptions {
  event?: string;
  requestId?: string;
  [key: string]: unknown;
}

/**
 * Servicio de logging estructurado en formato JSON con redacción automática de secretos (RNF-OBS-01, RNF-OBS-04)
 */
@Injectable({ scope: Scope.TRANSIENT })
export class StructuredLoggerService implements LoggerService {
  constructor(private context: string = "Application") {}

  setContext(context: string) {
    this.context = context;
  }

  log(message: any, ...optionalParams: any[]) {
    this.printLog("INFO", message, optionalParams);
  }

  error(message: any, ...optionalParams: any[]) {
    this.printLog("ERROR", message, optionalParams);
  }

  warn(message: any, ...optionalParams: any[]) {
    this.printLog("WARN", message, optionalParams);
  }

  debug(message: any, ...optionalParams: any[]) {
    this.printLog("DEBUG", message, optionalParams);
  }

  verbose(message: any, ...optionalParams: any[]) {
    this.printLog("DEBUG", message, optionalParams);
  }

  private printLog(
    level: "INFO" | "WARN" | "ERROR" | "DEBUG",
    message: any,
    optionalParams: any[],
  ) {
    let metadata: Record<string, unknown> | undefined = undefined;
    let eventName = "GENERAL_LOG";
    let requestId = "anonymous-trace";
    let errorDetails:
      { name?: string; code?: string; message?: string } | undefined =
      undefined;

    // Analizar parámetros opcionales buscando trace o contexto
    for (const param of optionalParams) {
      if (typeof param === "string") {
        if (!errorDetails && level === "ERROR" && param.includes("\n")) {
          errorDetails = { message: redactSensitiveData(param) };
        } else {
          this.context = param;
        }
      } else if (typeof param === "object" && param !== null) {
        if (param instanceof Error) {
          errorDetails = {
            name: param.name,
            message: redactSensitiveData(param.message),
          };
        } else {
          const opts = param as LogContextOptions;
          if (opts.event) eventName = opts.event;
          if (opts.requestId) requestId = String(opts.requestId);
          metadata = { ...(metadata || {}), ...opts };
        }
      }
    }

    const structured = createStructuredLog({
      level,
      requestId,
      module: this.context,
      event: eventName,
      message: typeof message === "string" ? message : JSON.stringify(message),
      metadata,
      error: errorDetails,
    });

    const output = JSON.stringify(structured);
    console.log(output);
  }
}
