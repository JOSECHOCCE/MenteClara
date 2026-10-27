import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import express from "express";
import cookieParser from "cookie-parser";
import { loadStartupEnv } from "./startup-env.js";
import { validateApiEnv } from "@campusmente/config";
import { buildCorsConfig, SECURITY_LIMITS } from "@campusmente/contracts";

async function bootstrap() {
  loadStartupEnv();
  const env = validateApiEnv(process.env);
  const { AppModule } = await import("./app.module.js");
  const app = await NestFactory.create(AppModule);

  // 1. Parser de cuerpo con límite estricto de 100 KB para mitigar DoS (RNF-PERF-09)
  app.use(express.json({ limit: `${SECURITY_LIMITS.MAX_JSON_BODY_BYTES}b` }));
  app.use(
    express.urlencoded({
      limit: `${SECURITY_LIMITS.MAX_JSON_BODY_BYTES}b`,
      extended: true,
    }),
  );

  // 2. Parser de cookies con soporte para cookies de sesión HttpOnly y tokens CSRF
  app.use(cookieParser());

  // 2. Política CORS restrictiva con credentials y cabeceras CSRF
  const corsConfig = buildCorsConfig(
    env.FRONTEND_URL,
    env.NODE_ENV === "production",
  );
  app.enableCors({
    origin: corsConfig.allowedOrigins,
    credentials: corsConfig.credentials,
    methods: corsConfig.allowedMethods,
    allowedHeaders: corsConfig.allowedHeaders,
    exposedHeaders: corsConfig.exposedHeaders,
    maxAge: corsConfig.maxAge,
  });

  await app.listen(env.PORT, env.HOST);
  console.log(
    `[CampusMente API] Servidor ejecutándose en http://${env.HOST}:${env.PORT}`,
  );
}

bootstrap().catch((err) => {
  console.error("[CampusMente API] Error crítico al arrancar:", err.message);
  process.exit(1);
});
