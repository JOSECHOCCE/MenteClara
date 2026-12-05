import { ErrorCode } from '@campusmente/contracts';
import { HttpException } from '@nestjs/common';

/** Excepción de dominio HTTP mapeada directamente al sobre estándar `ErrorEnvelopeSchema`. */
export class DomainHttpException extends HttpException {
  readonly errorCode: ErrorCode;
  readonly retryAfterSeconds?: number;

  constructor(
    statusCode: number,
    errorCode: ErrorCode,
    message: string,
    retryAfterSeconds?: number,
  ) {
    super(message, statusCode);
    this.errorCode = errorCode;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
