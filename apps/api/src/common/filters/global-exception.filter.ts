import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
  PayloadTooLargeException,
} from "@nestjs/common";
import crypto from "node:crypto";
import {
  ApiErrorCode,
  createApiErrorPayload,
  redactSensitiveData,
} from "@campusmente/contracts";

/**
 * Filtro global de excepciones con normalización canónica, redacción estricta
 * de secretos/SQL/prompts y cero exposición de stack traces (RNF-SEC-10, RNF-PERF-09, DOC-22)
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    // 1. Trazabilidad de requestId
    const incomingRequestId = request.headers?.["x-request-id"];
    const requestId =
      typeof incomingRequestId === "string" && incomingRequestId.length > 0
        ? incomingRequestId
        : crypto.randomUUID();

    response.setHeader("X-Request-Id", requestId);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: string = ApiErrorCode.INTERNAL_ERROR;
    let message = "Ha ocurrido un error interno en el servidor.";
    let fieldErrors: Array<{ field: string; code: string }> | undefined =
      undefined;

    // 2. Clasificación y Redacción de la Excepción
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (exception instanceof PayloadTooLargeException || status === 413) {
        status = HttpStatus.PAYLOAD_TOO_LARGE;
        code = ApiErrorCode.PAYLOAD_TOO_LARGE;
        message =
          "El tamaño del cuerpo de la solicitud supera el límite permitido de 100 KB.";
      } else if (typeof res === "object" && res !== null) {
        const resObj = res as Record<string, any>;
        const innerError =
          resObj.error && typeof resObj.error === "object"
            ? resObj.error
            : null;
        code =
          innerError?.code || resObj.code || this.mapStatusToErrorCode(status);
        message = innerError?.message || resObj.message || exception.message;
        if (Array.isArray(resObj.fieldErrors)) {
          fieldErrors = resObj.fieldErrors;
        }
      } else if (typeof res === "string") {
        code = this.mapStatusToErrorCode(status);
        message = res;
      } else {
        code = this.mapStatusToErrorCode(status);
        message = exception.message;
      }
    } else if (this.isPrismaError(exception)) {
      const prismaCode = (exception as any)?.code;
      if (prismaCode === "P2002") {
        status = HttpStatus.CONFLICT;
        code = ApiErrorCode.CONFLICT;
        message =
          "El recurso ya existe o entra en conflicto con un registro actual.";
      } else if (prismaCode === "P2025") {
        status = HttpStatus.NOT_FOUND;
        code = ApiErrorCode.NOT_FOUND;
        message = "El recurso solicitado no fue encontrado.";
      } else if (
        (exception as any)?.name === "PrismaClientInitializationError" ||
        (exception as any)?.message?.includes("Can't reach database server")
      ) {
        status = HttpStatus.SERVICE_UNAVAILABLE;
        code = ApiErrorCode.SERVICE_UNAVAILABLE;
        message =
          "El servicio de persistencia no está disponible temporalmente.";
      } else {
        status = HttpStatus.INTERNAL_SERVER_ERROR;
        code = ApiErrorCode.INTERNAL_ERROR;
        message =
          "Ha ocurrido un error interno en el servicio de persistencia.";
      }
    } else if (this.isGeminiOrLlmError(exception)) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      code = ApiErrorCode.SERVICE_UNAVAILABLE;
      message =
        "El servicio de orientación asistida no está disponible temporalmente.";
    } else if (exception instanceof Error) {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      code = ApiErrorCode.INTERNAL_ERROR;
      message = "Ha ocurrido un error interno en el servidor.";
    }

    // 3. Registro seguro y redactado en el Logger protegido del servidor (RNF-SEC-10/CA-03)
    const errObj = exception as any;
    const rawErrorDesc = `${errObj?.name || "Error"}: ${errObj?.message || ""}`;
    const safeErrorLog = redactSensitiveData(
      `[${requestId}] ${request.method} ${request.url} - ${rawErrorDesc}`,
    );
    this.logger.error(safeErrorLog);

    // 4. Payload canónico estricto: CERO stack traces al cliente
    const errorPayload: any = createApiErrorPayload(
      code,
      message,
      requestId,
      fieldErrors,
    );

    // Adjuntar datos enriquecidos canónicos (Crisis 422 o contingencia 429 de LLM)
    if (typeof (exception as any)?.getResponse === "function") {
      const res = (exception as any).getResponse();
      if (typeof res === "object" && res !== null) {
        if (res.data) {
          errorPayload.data = res.data;
        }
        if (res.fallbackResources) {
          errorPayload.fallbackResources = res.fallbackResources;
        }
        if (res.retryAfterSeconds !== undefined) {
          errorPayload.retryAfterSeconds = res.retryAfterSeconds;
        }
        if (res.crisisGuidance) {
          errorPayload.crisisGuidance = res.crisisGuidance;
          errorPayload.error.crisisGuidance = res.crisisGuidance;
        }
        if (res.status) {
          errorPayload.status = res.status;
          errorPayload.error.status = res.status;
        }
        if (res.assessmentId) {
          errorPayload.assessmentId = res.assessmentId;
          errorPayload.error.assessmentId = res.assessmentId;
        }
        if (res.missingRequiredItems) {
          errorPayload.missingRequiredItems = res.missingRequiredItems;
          errorPayload.error.missingRequiredItems = res.missingRequiredItems;
        }
        if (res.invalidItems) {
          errorPayload.invalidItems = res.invalidItems;
          errorPayload.error.invalidItems = res.invalidItems;
        }
        if (res.clinicalNotice) {
          errorPayload.clinicalNotice = res.clinicalNotice;
          errorPayload.error.clinicalNotice = res.clinicalNotice;
        }
        if (res.emergencyContacts) {
          errorPayload.emergencyContacts = res.emergencyContacts;
          errorPayload.error.emergencyContacts = res.emergencyContacts;
        }
      }
    }

    response.status(status).json(errorPayload);
  }

  private mapStatusToErrorCode(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return ApiErrorCode.VALIDATION_ERROR;
      case HttpStatus.UNAUTHORIZED:
        return ApiErrorCode.UNAUTHENTICATED;
      case HttpStatus.FORBIDDEN:
        return ApiErrorCode.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return ApiErrorCode.NOT_FOUND;
      case HttpStatus.CONFLICT:
        return ApiErrorCode.CONFLICT;
      case HttpStatus.GONE:
        return ApiErrorCode.GONE;
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return ApiErrorCode.PAYLOAD_TOO_LARGE;
      case HttpStatus.UNSUPPORTED_MEDIA_TYPE:
        return ApiErrorCode.FILE_UPLOAD_BLOCKED;
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return ApiErrorCode.UNPROCESSABLE_ENTITY;
      case HttpStatus.TOO_MANY_REQUESTS:
        return ApiErrorCode.RATE_LIMIT_EXCEEDED;
      case HttpStatus.SERVICE_UNAVAILABLE:
        return ApiErrorCode.SERVICE_UNAVAILABLE;
      default:
        return ApiErrorCode.INTERNAL_ERROR;
    }
  }

  private isPrismaError(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;
    const err = error as any;
    return (
      err.name?.startsWith("PrismaClient") ||
      typeof err.clientVersion === "string" ||
      (typeof err.code === "string" && err.code.startsWith("P"))
    );
  }

  private isGeminiOrLlmError(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;
    const err = error as any;
    const msg = (err.message || "").toLowerCase();
    const name = (err.name || "").toLowerCase();
    return (
      msg.includes("generativelanguage") ||
      msg.includes("googleai") ||
      msg.includes("gemini") ||
      name.includes("google") ||
      name.includes("gemini")
    );
  }
}
