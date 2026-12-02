import {
  Controller,
  Get,
  Delete,
  Query,
  Inject,
  NotFoundException,
} from "@nestjs/common";
import { Public } from "../../common/security/decorators/public.decorator.js";
import { CsrfExempt } from "../../common/security/decorators/csrf-exempt.decorator.js";
import { CapturedEmailAdapter } from "./captured-email.adapter.js";

/**
 * Controlador de inspección de correos capturados para entornos de desarrollo y demo (CM-IDN-006 / ADR-019)
 * Permite a las suites de prueba y demostraciones verificar la recepción de enlaces sin requerir SMTP externo.
 * Bloqueado terminantemente en producción no-demo (404 Not Found).
 */
@Controller("demo/emails")
@Public()
export class DemoEmailController {
  constructor(
    @Inject(CapturedEmailAdapter)
    private readonly emailAdapter: CapturedEmailAdapter,
  ) {}

  private assertDemoEnvironment(): void {
    const isProd = process.env.NODE_ENV === "production";
    const isDemo =
      process.env.DEMO_MODE === "true" || process.env.DEMO_MODE === undefined;
    if (isProd && !isDemo) {
      throw new NotFoundException("Ruta no disponible en producción.");
    }
  }

  /**
   * Obtiene todos los correos capturados en la sesión demo
   */
  @Get()
  listEmails() {
    this.assertDemoEnvironment();
    const emails = this.emailAdapter.getCapturedEmails();
    return {
      success: true,
      count: emails.length,
      emails,
    };
  }

  /**
   * Busca el último correo recibido por una dirección específica
   */
  @Get("latest")
  getLatestEmail(@Query("email") email?: string) {
    this.assertDemoEnvironment();
    if (!email) {
      const all = this.emailAdapter.getCapturedEmails();
      return {
        success: true,
        email: all.length > 0 ? all[all.length - 1] : null,
      };
    }
    const found = this.emailAdapter.findLatestResetEmail(email);
    return {
      success: true,
      email: found || null,
    };
  }

  /**
   * Limpia el almacén de correos capturados
   */
  @Delete()
  @CsrfExempt()
  clearEmails() {
    this.assertDemoEnvironment();
    this.emailAdapter.clear();
    return {
      success: true,
      message: "Bandeja de correos demo reiniciada exitosamente.",
    };
  }
}
