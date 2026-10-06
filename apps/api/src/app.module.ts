import { Module } from "@nestjs/common";
import { APP_GUARD, APP_FILTER } from "@nestjs/core";
import { HealthModule } from "./health/health.module.js";
import { PrismaModule } from "./infrastructure/prisma/prisma.module.js";
import {
  CsrfController,
  RolesGuard,
  CsrfGuard,
  BlockFileUploadsGuard,
  GlobalExceptionFilter,
  AuditModule,
} from "./common/index.js";

@Module({
  imports: [HealthModule, PrismaModule, AuditModule],
  controllers: [CsrfController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    {
      provide: APP_GUARD,
      useClass: BlockFileUploadsGuard,
    },
  ],
})
export class AppModule {}
