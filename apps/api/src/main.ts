import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { validateApiEnv } from "@campusmente/config";

async function bootstrap() {
  const env = validateApiEnv(process.env);
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: [env.FRONTEND_URL, "http://localhost:3000"],
    credentials: true,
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
