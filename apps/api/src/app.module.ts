import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { HealthModule } from "./health/health.module.js";
import { PrismaModule } from "./infrastructure/prisma/prisma.module.js";
import {
  CsrfController,
  RolesGuard,
  CsrfGuard,
} from "./common/security/index.js";

@Module({
  imports: [HealthModule, PrismaModule],
  controllers: [CsrfController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
  ],
})
export class AppModule {}
