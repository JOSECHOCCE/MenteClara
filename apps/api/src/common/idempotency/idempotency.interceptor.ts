import {
  Injectable,
  Inject,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  BadRequestException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Observable, of, from } from "rxjs";
import { switchMap, tap } from "rxjs/operators";
import { IdempotencyService } from "./idempotency.service.js";
import {
  IDEMPOTENT_METADATA_KEY,
  IdempotentOptions,
} from "./idempotent.decorator.js";
import { IDEMPOTENCY_HEADER_NAME } from "@campusmente/contracts";

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    @Inject(IdempotencyService)
    private readonly idempotencyService: IdempotencyService,
    @Inject(Reflector)
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const options = this.reflector.get<IdempotentOptions>(
      IDEMPOTENT_METADATA_KEY,
      context.getHandler(),
    );

    // Si la ruta no está decorada con @Idempotent, continuar normalmente
    if (!options) {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();

    const rawKey =
      req.headers[IDEMPOTENCY_HEADER_NAME] ||
      req.headers["idempotency-key"] ||
      req.headers["Idempotency-Key"];

    if (!rawKey) {
      if (options.required !== false) {
        throw new BadRequestException(
          "La cabecera 'Idempotency-Key' es requerida para esta operación sensible (DOC-10 sección 6.2).",
        );
      }
      return next.handle();
    }

    const actorId =
      req.user?.id ||
      req.session?.userId ||
      req.headers["x-actor-id"] ||
      "anonymous";

    return from(
      this.idempotencyService.acquireLockOrGetRecord({
        actorId: String(actorId),
        operation: options.operation,
        idempotencyKey: String(rawKey),
        payload: req.body,
      }),
    ).pipe(
      switchMap((lockResult) => {
        if (lockResult.isReplay && lockResult.record) {
          // Revalidación ética/clínica de replay sensible (DOC-22)
          this.idempotencyService.verifyReplayEligibility({
            record: lockResult.record,
            actorAuthorized:
              req.isActorAuthorized !== false &&
              req.headers["x-actor-authorized"] !== "false",
            resourceRevoked:
              req.isResourceRevoked === true ||
              req.headers["x-resource-revoked"] === "true",
          });

          res.setHeader("x-idempotent-replayed", "true");
          if (lockResult.record.statusCode) {
            res.status(lockResult.record.statusCode);
          }
          return of(lockResult.record.responseBody);
        }

        // Primera ejecución: ejecutar handler y persistir resultado al terminar
        return next.handle().pipe(
          tap({
            next: (data) => {
              const statusCode = res.statusCode || 200;
              this.idempotencyService
                .commitSuccess(lockResult.recordId!, statusCode, data)
                .catch(() => {});
            },
            error: () => {
              this.idempotencyService
                .markFailed(lockResult.recordId!)
                .catch(() => {});
            },
          }),
        );
      }),
    );
  }
}
