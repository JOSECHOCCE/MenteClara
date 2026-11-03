import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { RagService } from "./rag.service.js";

@Module({
  imports: [PrismaModule],
  providers: [RagService],
  exports: [RagService],
})
export class RagModule {}

