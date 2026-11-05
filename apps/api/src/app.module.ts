import { Module, NestModule, MiddlewareConsumer } from "@nestjs/common";
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { HealthModule } from "./health/health.module.js";
import { PrismaModule } from "./infrastructure/prisma/prisma.module.js";
import {
  CsrfController,
  RolesGuard,
  CsrfGuard,
  ConsentGuard,
  BlockFileUploadsGuard,
  MaintenanceGuard,
  GlobalExceptionFilter,
  AuditModule,
  IdempotencyModule,
  IdempotencyInterceptor,
  RateLimitModule,
  RateLimiterGuard,
  SecurityHeadersMiddleware,
} from "./common/index.js";
import { IdentityModule, SessionAuthMiddleware } from "./identity/index.js";
import { ContentModule } from "./content/index.js";
import { AssessmentModule } from "./assessment/index.js";
import { DetectionModule } from "./detection/index.js";
import { CrisisModule } from "./crisis/index.js";
import { SimulatorModule } from "./simulator/index.js";
import { QrModule } from "./qr/index.js";
import { ProfessionalModule } from "./professional/index.js";
import { RagModule } from "./rag/index.js";
import { OrientationModule } from "./orientation/index.js";
import { AdministrationModule } from "./administration/index.js";

@Module({
  imports: [
    HealthModule,
    PrismaModule,
    AuditModule,
    IdempotencyModule,
    RateLimitModule,
    IdentityModule,
    ContentModule,
    AssessmentModule,
    DetectionModule,
    CrisisModule,
    SimulatorModule,
    QrModule,
    ProfessionalModule,
    RagModule,
    OrientationModule,
    AdministrationModule,
  ],
  controllers: [CsrfController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: IdempotencyInterceptor,
    },
    {
      provide: APP_GUARD,
      useClass: MaintenanceGuard,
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
      useClass: ConsentGuard,
    },
    {
      provide: APP_GUARD,
      useClass: BlockFileUploadsGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RateLimiterGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(SecurityHeadersMiddleware, SessionAuthMiddleware)
      .forRoutes("*");
  }
}
