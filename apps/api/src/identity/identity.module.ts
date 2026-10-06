import { Module } from "@nestjs/common";
import { IdentityService } from "./identity.service.js";
import { PasswordHasherService } from "./password-hasher.service.js";
import { AuthController } from "./auth.controller.js";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [IdentityService, PasswordHasherService],
  exports: [IdentityService, PasswordHasherService],
})
export class IdentityModule {}
