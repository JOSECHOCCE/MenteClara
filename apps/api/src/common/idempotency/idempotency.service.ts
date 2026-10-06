import {
  Injectable,
  Inject,
  BadRequestException,
  ConflictException,
  GoneException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import {
  IdempotencyStatus,
  IDEMPOTENCY_TTL_SECONDS,
  isValidIdempotencyKey,
  hashIdempotencyKey,
  hashPayload,
  canReplayIdempotentResult,
  ApiErrorCode,
} from "@campusmente/contracts";

export class IdempotencyConflictException extends ConflictException {
  constructor(message: string) {
    super({
      code: ApiErrorCode.IDEMPOTENCY_CONFLICT,
      message,
    });
  }
}

export interface AcquireLockParams {
  actorId: string;
  operation: string;
  idempotencyKey: string;
  payload: unknown;
}

export interface AcquireLockResult {
  isReplay: boolean;
  recordId?: string;
  record?: {
    id: string;
    actorId: string;
    operation: string;
    keyHash: string;
    payloadHash: string;
    status: string;
    statusCode?: number | null;
    responseBody?: unknown;
    authorizedResultReference?: string | null;
    expiresAt: Date;
  };
}

export interface ReplayVerificationParams {
  record: { status: string };
  actorAuthorized: boolean;
  resourceRevoked?: boolean;
}

@Injectable()
export class IdempotencyService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Calcula el hash determinista del payload recibido
   */
  public calculatePayloadHash(payload: unknown): string {
    return hashPayload(payload);
  }

  /**
   * Adquiere un lock transaccional para la clave de idempotencia o retorna la respuesta guardada si es replay
   */
  async acquireLockOrGetRecord(
    params: AcquireLockParams,
  ): Promise<AcquireLockResult> {
    const { actorId, operation, idempotencyKey, payload } = params;

    if (!isValidIdempotencyKey(idempotencyKey)) {
      throw new BadRequestException(
        "Formato de Idempotency-Key no válido. Debe ser una cadena segura de entre 16 y 128 caracteres alfanuméricos.",
      );
    }

    const keyHash = hashIdempotencyKey(idempotencyKey);
    const payloadHash = this.calculatePayloadHash(payload);
    const now = new Date();

    const existing = await this.prisma.idempotencyRecord.findUnique({
      where: {
        actorId_operation_keyHash: {
          actorId,
          operation,
          keyHash,
        },
      },
    });

    if (existing) {
      // 1. Verificar si el registro anterior expiró (> 24 h demo)
      if (existing.expiresAt < now) {
        const expiresAt = new Date(
          now.getTime() + IDEMPOTENCY_TTL_SECONDS * 1000,
        );
        await this.prisma.idempotencyRecord.update({
          where: { id: existing.id },
          data: {
            payloadHash,
            status: IdempotencyStatus.IN_PROGRESS,
            statusCode: null,
            responseBody: null as any,
            authorizedResultReference: null,
            createdAt: now,
            expiresAt,
          },
        });
        return { isReplay: false, recordId: existing.id };
      }

      // 2. Verificar correspondencia de payload (DOC-22)
      if (existing.payloadHash !== payloadHash) {
        throw new IdempotencyConflictException(
          "La clave de idempotencia ya fue utilizada con un payload diferente (DOC-22)",
        );
      }

      // 3. Verificar concurrencia en curso
      if (existing.status === IdempotencyStatus.IN_PROGRESS) {
        throw new IdempotencyConflictException(
          "La operación asociada a esta clave de idempotencia aún está en proceso (DOC-22)",
        );
      }

      // 4. Operación completada previamente: Replay seguro
      if (existing.status === IdempotencyStatus.COMPLETED) {
        return { isReplay: true, record: existing };
      }

      // 5. Si falló previamente, permitir reintentar adquiriendo lock
      if (existing.status === IdempotencyStatus.FAILED) {
        const expiresAt = new Date(
          now.getTime() + IDEMPOTENCY_TTL_SECONDS * 1000,
        );
        await this.prisma.idempotencyRecord.update({
          where: { id: existing.id },
          data: {
            payloadHash,
            status: IdempotencyStatus.IN_PROGRESS,
            statusCode: null,
            responseBody: null as any,
            expiresAt,
          },
        });
        return { isReplay: false, recordId: existing.id };
      }
    }

    // Crear nuevo registro de idempotencia con bloqueo inicial IN_PROGRESS
    const expiresAt = new Date(now.getTime() + IDEMPOTENCY_TTL_SECONDS * 1000);
    const created = await this.prisma.idempotencyRecord.create({
      data: {
        actorId,
        operation,
        keyHash,
        payloadHash,
        status: IdempotencyStatus.IN_PROGRESS,
        expiresAt,
      },
    });

    return { isReplay: false, recordId: created.id };
  }

  /**
   * Persiste el resultado exitoso de la operación idempotente
   */
  async commitSuccess(
    recordId: string,
    statusCode: number,
    responseBody: unknown,
    authorizedResultReference?: string,
  ): Promise<void> {
    await this.prisma.idempotencyRecord.update({
      where: { id: recordId },
      data: {
        status: IdempotencyStatus.COMPLETED,
        statusCode,
        responseBody: responseBody as any,
        authorizedResultReference: authorizedResultReference ?? null,
      },
    });
  }

  /**
   * Marca el registro como fallido ante error de ejecución no recuperable
   */
  async markFailed(recordId: string): Promise<void> {
    await this.prisma.idempotencyRecord.update({
      where: { id: recordId },
      data: {
        status: IdempotencyStatus.FAILED,
      },
    });
  }

  /**
   * Verifica la elegibilidad de replay sensible impidiendo retorno si el recurso fue revocado (DOC-22)
   */
  verifyReplayEligibility(params: ReplayVerificationParams): void {
    const result = canReplayIdempotentResult({
      status: params.record.status,
      actorAuthorized: params.actorAuthorized,
      resourceRevoked: params.resourceRevoked,
    });

    if (!result.canReplay) {
      if (result.reason === "RESOURCE_REVOKED") {
        throw new GoneException(
          "El recurso referenciado por esta operación ha sido revocado o expirado y no admite replay sensible (DOC-22)",
        );
      }
      if (result.reason === "UNAUTHORIZED_ACTOR") {
        throw new ForbiddenException(
          "El actor ya no cuenta con autorización para reproducir esta operación",
        );
      }
      throw new ConflictException(
        "La operación previa no finalizó satisfactoriamente",
      );
    }
  }
}
