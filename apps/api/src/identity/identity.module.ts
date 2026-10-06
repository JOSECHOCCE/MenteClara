import { Module } from "@nestjs/common";
import { IdentityService } from "./identity.service.js";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";

@Module({
  imports: [PrismaModule],
  providers: [IdentityService],
  exports: [IdentityService],
})
export class IdentityModule {}
