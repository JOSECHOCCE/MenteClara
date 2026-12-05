import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { GlobalHttpExceptionFilter } from './core/http/http-exception.filter';
import { RedactedAppLogger } from './core/logging/redacted-logger.service';

/** Configura la instancia NestJS compartida entre ejecución productiva y pruebas HTTP reales. */
export async function createConfiguredApp(): Promise<INestApplication> {
  const logger = new RedactedAppLogger();
  const app = await NestFactory.create(AppModule, { bufferLogs: true, logger });
  configureAppMiddleware(app);
  return app;
}

/** Aplica middlewares transversales sin acoplar el arranque HTTP de puerto. */
export function configureAppMiddleware(app: INestApplication): void {
  app.useLogger(new RedactedAppLogger());
  app.use(cookieParser());
  app.useGlobalFilters(new GlobalHttpExceptionFilter());
  const expressApp = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void;
    set?: (setting: string, value: unknown) => void;
  };
  expressApp.disable?.('x-powered-by');
  expressApp.set?.('trust proxy', 1);
}
