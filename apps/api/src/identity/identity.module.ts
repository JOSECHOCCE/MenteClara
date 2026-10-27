import { Module } from "@nestjs/common";
import { getGoogleOidcConfig, validateApiEnv } from "@campusmente/config";
import {
  GoogleOidcService,
  GOOGLE_OIDC_OPTIONS,
} from "./google-oidc.service.js";
import { IdentityService } from "./identity.service.js";
import { PasswordHasherService } from "./password-hasher.service.js";
import { SessionService } from "./session.service.js";
import { SessionAuthMiddleware } from "./session-auth.middleware.js";
import { ConsentService } from "./consent.service.js";
import { AuthController } from "./auth.controller.js";
import { AdminUsersController } from "./admin-users.controller.js";
import { ConsentController } from "./consent.controller.js";
import { EmailModule } from "./email/email.module.js";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";

@Module({
  imports: [PrismaModule, EmailModule],
  controllers: [AuthController, AdminUsersController, ConsentController],
  providers: [
    {
      provide: GOOGLE_OIDC_OPTIONS,
      useFactory: () => {
        const env = validateApiEnv(process.env);
        return {
          config: getGoogleOidcConfig(env),
          frontendUrl: env.FRONTEND_URL,
        };
      },
    },
    GoogleOidcService,
    IdentityService,
    PasswordHasherService,
    SessionService,
    SessionAuthMiddleware,
    ConsentService,
  ],
  exports: [
    GoogleOidcService,
    IdentityService,
    PasswordHasherService,
    SessionService,
    SessionAuthMiddleware,
    ConsentService,
    EmailModule,
  ],
})
export class IdentityModule {}
