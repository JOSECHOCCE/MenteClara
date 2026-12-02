import { Injectable, Optional, Inject } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  EmailPort,
  EmailMessage,
  EmailSendResult,
  PasswordResetEmailPayload,
  CapturedEmail,
  renderPasswordResetEmailTemplate,
  normalizeEmail,
} from "@campusmente/contracts";
import { StructuredLoggerService } from "../../common/audit/structured-logger.service.js";

export interface CapturedEmailAdapterOptions {
  maxCapacity?: number;
  defaultFrom?: string;
}

/**
 * Adaptador de correo capturado local para desarrollo y demostración (CM-IDN-006 / RF-AUTH-04, HU-AUTH-03)
 * Retiene correos en memoria y garantiza que ningún token sensible se exponga en logs (RNF-SEC-04).
 */
@Injectable()
export class CapturedEmailAdapter implements EmailPort {
  private readonly capturedEmails: CapturedEmail[] = [];
  private readonly maxCapacity: number;
  private readonly defaultFrom: string;

  constructor(
    @Optional()
    @Inject(StructuredLoggerService)
    private readonly logger?: StructuredLoggerService,
    options?: CapturedEmailAdapterOptions,
  ) {
    this.maxCapacity = options?.maxCapacity ?? 100;
    this.defaultFrom = options?.defaultFrom ?? "soporte.bienestar@unsch.edu.pe";
  }

  /**
   * Envía (captura) un correo electrónico en el almacén local en memoria
   */
  async send(message: EmailMessage): Promise<EmailSendResult> {
    const messageId = `msg_${randomUUID()}`;
    const timestamp = new Date();
    const recipient = normalizeEmail(message.to);

    const captured: CapturedEmail = {
      id: messageId,
      to: recipient,
      from: message.from || this.defaultFrom,
      subject: message.subject,
      text: message.text,
      html: message.html,
      timestamp,
      metadata: message.metadata,
    };

    this.storeCaptured(captured);

    // Registro estructurado seguro: CERO tokens o secretos en los logs (RNF-SEC-04, RNF-AUD-01)
    if (this.logger) {
      this.logger.log({
        action: "EMAIL_CAPTURED",
        messageId,
        recipient,
        subject: message.subject,
        hasHtml: Boolean(message.html),
      });
    }

    return {
      success: true,
      messageId,
      timestamp,
      recipient,
    };
  }

  /**
   * Envía (captura) un correo de restablecimiento de contraseña usando la plantilla oficial
   */
  async sendPasswordReset(
    payload: PasswordResetEmailPayload,
  ): Promise<EmailSendResult> {
    const rendered = renderPasswordResetEmailTemplate(payload);
    const messageId = `msg_${randomUUID()}`;
    const timestamp = new Date();
    const recipient = normalizeEmail(payload.to);

    // Previsualización segura: solo últimos 4 caracteres del token para aserciones de prueba
    const tokenPreview =
      payload.resetToken.length > 4
        ? `***${payload.resetToken.slice(-4)}`
        : "***";

    const captured: CapturedEmail = {
      id: messageId,
      to: recipient,
      from: this.defaultFrom,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      timestamp,
      metadata: {
        recipientName: payload.recipientName,
        expiresInMinutes: payload.expiresInMinutes,
        resetUrl: payload.resetUrl,
      },
      resetTokenPreview: tokenPreview,
    };

    this.storeCaptured(captured);

    // Registro estructurado seguro: NUNCA se loguea el resetToken en claro (RNF-SEC-04, RNF-AUD-01)
    if (this.logger) {
      this.logger.log({
        action: "PASSWORD_RESET_EMAIL_CAPTURED",
        messageId,
        recipient,
        expiresInMinutes: payload.expiresInMinutes,
        // NUNCA incluir payload.resetToken o la URL completa con token en el log
      });
    }

    return {
      success: true,
      messageId,
      timestamp,
      recipient,
    };
  }

  private storeCaptured(email: CapturedEmail): void {
    if (this.capturedEmails.length >= this.maxCapacity) {
      this.capturedEmails.shift(); // FIFO ring buffer
    }
    this.capturedEmails.push(email);
  }

  getCapturedEmails(): CapturedEmail[] {
    return [...this.capturedEmails];
  }

  findAll(): CapturedEmail[] {
    return this.getCapturedEmails();
  }

  findLatestResetEmail(email: string): CapturedEmail | undefined {
    const normalized = normalizeEmail(email);
    for (let i = this.capturedEmails.length - 1; i >= 0; i--) {
      const item = this.capturedEmails[i];
      if (item && normalizeEmail(item.to) === normalized) {
        return item;
      }
    }
    return undefined;
  }

  findLatestByRecipient(email: string): CapturedEmail | undefined {
    return this.findLatestResetEmail(email);
  }

  getCapturedCount(): number {
    return this.capturedEmails.length;
  }

  clear(): void {
    this.capturedEmails.length = 0;
  }
}
