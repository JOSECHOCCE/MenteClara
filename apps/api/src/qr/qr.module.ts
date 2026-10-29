import { Module } from "@nestjs/common";
import { PrismaModule } from "../infrastructure/prisma/prisma.module.js";
import { AuditModule } from "../common/audit/audit.module.js";
import { PreparationSheetService } from "./preparation-sheet.service.js";
import { PreparationSheetController } from "./preparation-sheet.controller.js";
import { QrPassController } from "./qr-pass.controller.js";
import { QrPassService } from "./qr-pass.service.js";
import { QrCryptoService } from "./qr-crypto.service.js";

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [PreparationSheetController, QrPassController],
  providers: [PreparationSheetService, QrPassService, QrCryptoService],
  exports: [PreparationSheetService, QrPassService, QrCryptoService],
})
export class QrModule {}

