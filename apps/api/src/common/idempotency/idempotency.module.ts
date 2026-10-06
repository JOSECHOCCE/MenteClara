import { Module } from "@nestjs/common";
import { IdempotencyService } from "./idempotency.service.js";
import { IdempotencyInterceptor } from "./idempotency.interceptor.js";
import { PrismaModule } from "../../infrastructure/prisma/prisma.module.js";

@Module({
  imports: [PrismaModule],
  providers: [IdempotencyService, IdempotencyInterceptor],
  exports: [IdempotencyService, IdempotencyInterceptor],
})
export class IdempotencyModule {}
