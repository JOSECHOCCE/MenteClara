import {
  Injectable,
  Inject,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RateLimiterService } from "./rate-limiter.service.js";
import {
  RATE_LIMIT_METADATA_KEY,
  RateLimitOptions,
} from "./rate-limit.decorator.js";
import {
  RateLimitBucket,
  ApiErrorCode,
  getGenericRateLimitMessage,
  detectCriticalSignal,
  createCrisisResponsePayload,
  createLlmQuotaExceededPayload,
  hashIpAddress,
} from "@campusmente/contracts";

@Injectable()
export class RateLimiterGuard implements CanActivate {
  constructor(
    @Inject(RateLimiterService)
    private readonly rateLimiterService: RateLimiterService,
    @Inject(Reflector)
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.get<RateLimitOptions>(
      RATE_LIMIT_METADATA_KEY,
      context.getHandler(),
    );

    if (!options) {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();

    const incomingRequestId = req.headers?.["x-request-id"];
    const requestId =
      typeof incomingRequestId === "string" && incomingRequestId.length > 0
        ? incomingRequestId
        : "trace-rate-limit";

    const identifier =
      req.user?.id ||
      hashIpAddress(req.ip || req.socket?.remoteAddress || "127.0.0.1");

    // 1. PRIORIDAD ÉTICA DE CRISIS (DOC-22 fila 35, RNF-LLM-09):
    // La presencia de señales críticas de riesgo vital no se bloquea por cuota LLM ni rate limit
    if (options.checkCrisisPriority !== false) {
      const isCriticalSignal = detectCriticalSignal(req.body);

      if (isCriticalSignal) {
        // Consultar el estado del bucket
        const checkResult = this.rateLimiterService.consume(
          options.bucket,
          identifier,
          {
            maxRequests: options.maxRequests,
            windowSeconds: options.windowSeconds,
          },
        );

        if (!checkResult.allowed) {
          // Si la cuota LLM o el rate limit está agotado, NUNCA responder 429
          // sino enrutar inmediatamente a 422 CRISIS_ROUTED con contactos de auxilio
          const crisisPayload = createCrisisResponsePayload({
            message:
              "Señal de alerta de salud mental detectada durante la orientación.",
            requestId,
            assessmentId: req.body?.assessmentId,
          });

          throw new HttpException(
            crisisPayload,
            HttpStatus.UNPROCESSABLE_ENTITY, // 422
          );
        }

        // Si la cuota aún no estaba agotada, permitir que el endpoint proceda
        if (res && typeof res.setHeader === "function") {
          res.setHeader("X-RateLimit-Remaining", checkResult.remaining);
          res.setHeader("X-RateLimit-Reset", checkResult.resetSeconds);
        }
        return true;
      }
    }

    // 2. Consumo regular de tasa
    const result = this.rateLimiterService.consume(options.bucket, identifier, {
      maxRequests: options.maxRequests,
      windowSeconds: options.windowSeconds,
    });

    if (res && typeof res.setHeader === "function") {
      res.setHeader("X-RateLimit-Remaining", result.remaining);
      res.setHeader("X-RateLimit-Reset", result.resetSeconds);
      res.setHeader("X-RateLimit-Limit", result.total);
    }

    if (!result.allowed) {
      // Caso A: Cuota de Copiloto LLM agotada -> Respuesta estructurada con fallback psicoeducativo (RNF-LLM-09/CA-02, CA-03)
      if (options.bucket === RateLimitBucket.LLM_COPILOT) {
        const quotaPayload = createLlmQuotaExceededPayload({
          requestId,
          resetInSeconds: result.resetSeconds,
        });

        throw new HttpException(quotaPayload, HttpStatus.TOO_MANY_REQUESTS);
      }

      // Caso B: Límites de acceso/autenticación/general -> Respuesta genérica sin enumeración (RNF-SEC-06/CA-02)
      const genericMessage = getGenericRateLimitMessage(options.bucket);
      throw new HttpException(
        {
          error: {
            code: ApiErrorCode.RATE_LIMIT_EXCEEDED,
            message: genericMessage,
            requestId,
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
