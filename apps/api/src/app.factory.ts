import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

/** Configura la instancia NestJS compartida entre ejecución productiva y pruebas HTTP reales. */
export async function createConfiguredApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  configureAppMiddleware(app);
  return app;
}

/** Aplica middlewares transversales sin acoplar el arranque HTTP de puerto. */
export function configureAppMiddleware(app: INestApplication): void {
  app.use(cookieParser());
  const expressApp = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void;
  };
  expressApp.disable?.('x-powered-by');
}
