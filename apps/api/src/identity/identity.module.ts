import { Module } from "@nestjs/common";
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
    IdentityService,
    PasswordHasherService,
    SessionService,
    SessionAuthMiddleware,
    ConsentService,
  ],
  exports: [
    IdentityService,
    PasswordHasherService,
    SessionService,
    SessionAuthMiddleware,
    ConsentService,
    EmailModule,
  ],
})
export class IdentityModule {}

