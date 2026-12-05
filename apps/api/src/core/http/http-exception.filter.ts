import { randomUUID } from 'node:crypto';
import { ErrorCode, ErrorEnvelope } from '@campusmente/contracts';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { DomainHttpException } from './domain-http.exception';

function resolveErrorCodeForStatus(statusCode: number): ErrorCode {
  if (statusCode === HttpStatus.UNAUTHORIZED) return 'UNAUTHENTICATED';
  if (statusCode === HttpStatus.TOO_MANY_REQUESTS) return 'RATE_LIMIT_EXCEEDED';
  if (statusCode === HttpStatus.UNPROCESSABLE_ENTITY) return 'CONSENT_REQUIRED';
  if (statusCode >= 400 && statusCode < 500) return 'VALIDATION_ERROR';
  return 'INTERNAL_ERROR';
}

function extractRequestId(req: Request): string {
  const incoming = req.headers['x-request-id'];
  if (typeof incoming === 'string' && incoming.trim().length > 0) {
    return incoming.trim().slice(0, 64);
  }
  return `req_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function extractZodValidationDetail(exception: unknown): string | null {
  if (exception instanceof ZodError) {
    return exception.issues[0]?.message ?? 'Datos de entrada inválidos.';
  }
  if (
    exception instanceof Error &&
    exception.name === 'ZodError' &&
    'issues' in exception &&
    Array.isArray(exception.issues)
  ) {
    const firstIssue: unknown = exception.issues[0];
    if (firstIssue && typeof firstIssue === 'object' && 'message' in firstIssue) {
      const msg = (firstIssue as { message?: unknown }).message;
      if (typeof msg === 'string') {
        return msg;
      }
    }
    return 'Datos de entrada inválidos.';
  }
  return null;
}

/** Normaliza toda excepción HTTP o Zod al contrato uniforme `ErrorEnvelopeSchema`. */
@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const requestId = extractRequestId(req);
    const timestamp = new Date().toISOString();

    if (exception instanceof DomainHttpException) {
      if (exception.retryAfterSeconds !== undefined && exception.retryAfterSeconds > 0) {
        res.setHeader('Retry-After', String(exception.retryAfterSeconds));
      }
      const envelope: ErrorEnvelope = {
        statusCode: exception.getStatus(),
        errorCode: exception.errorCode,
        message: exception.message,
        requestId,
        timestamp,
      };
      res.status(envelope.statusCode).json(envelope);
      return;
    }

    const zodDetail = extractZodValidationDetail(exception);
    if (zodDetail !== null) {
      const envelope: ErrorEnvelope = {
        statusCode: HttpStatus.BAD_REQUEST,
        errorCode: 'VALIDATION_ERROR',
        message: zodDetail,
        requestId,
        timestamp,
      };
      res.status(HttpStatus.BAD_REQUEST).json(envelope);
      return;
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const rawResponse = exception.getResponse();
      const message =
        typeof rawResponse === 'string'
          ? rawResponse
          : typeof (rawResponse as { message?: unknown }).message === 'string'
            ? (rawResponse as { message: string }).message
            : Array.isArray((rawResponse as { message?: unknown }).message)
              ? String((rawResponse as { message: unknown[] }).message[0] ?? exception.message)
              : exception.message;

      const envelope: ErrorEnvelope = {
        statusCode,
        errorCode: resolveErrorCodeForStatus(statusCode),
        message,
        requestId,
        timestamp,
      };
      res.status(statusCode).json(envelope);
      return;
    }

    const envelope: ErrorEnvelope = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      errorCode: 'INTERNAL_ERROR',
      message: 'Error interno inesperado en el servidor.',
      requestId,
      timestamp,
    };
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(envelope);
  }
}
