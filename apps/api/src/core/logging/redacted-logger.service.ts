import { LoggerService } from '@nestjs/common';
import { redactPiiString, redactPiiValue } from './pii-redactor';

export type LogSink = (line: string, isError: boolean) => void;

function defaultConsoleSink(line: string, isError: boolean): void {
  if (process.env['NODE_ENV'] === 'test' && process.env['LOG_IN_TESTS'] !== 'true') {
    return;
  }
  const stream = isError ? process.stderr : process.stdout;
  stream.write(`${line}\n`);
}

/** Logger transversal de aplicación que redacta PII, credenciales y tokens antes de imprimir. */
export class RedactedAppLogger implements LoggerService {
  private readonly sink: LogSink;

  constructor(sink?: LogSink) {
    this.sink = sink ?? defaultConsoleSink;
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('info', message, optionalParams, false);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('error', message, optionalParams, true);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('warn', message, optionalParams, false);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('debug', message, optionalParams, false);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.emit('verbose', message, optionalParams, false);
  }

  private emit(level: string, message: unknown, optionalParams: unknown[], isError: boolean): void {
    const context =
      optionalParams.length > 0 && typeof optionalParams[optionalParams.length - 1] === 'string'
        ? redactPiiString(optionalParams[optionalParams.length - 1] as string)
        : undefined;

    const extras =
      optionalParams.length > 0 && context !== undefined
        ? optionalParams.slice(0, -1)
        : optionalParams;

    const record: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      ...(context ? { context } : {}),
      message: redactPiiValue(message),
    };

    if (extras.length > 0) {
      record['details'] = extras.map((item) => redactPiiValue(item));
    }

    this.sink(JSON.stringify(record), isError);
  }
}
