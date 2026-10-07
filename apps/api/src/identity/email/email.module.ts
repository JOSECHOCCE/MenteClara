import { Module } from "@nestjs/common";
import { EMAIL_PORT } from "./email.tokens.js";
import { CapturedEmailAdapter } from "./captured-email.adapter.js";
import { DemoEmailController } from "./demo-email.controller.js";

/**
 * Módulo de Correo Electrónico (CM-IDN-006)
 * Exporta el adaptador de correo capturado y el token EMAIL_PORT
 */
@Module({
  controllers: [DemoEmailController],
  providers: [
    CapturedEmailAdapter,
    {
      provide: EMAIL_PORT,
      useExisting: CapturedEmailAdapter,
    },
  ],
  exports: [EMAIL_PORT, CapturedEmailAdapter],
})
export class EmailModule {}
