import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import {
  EMAIL_PORT,
  CapturedEmailAdapter,
} from "../src/identity/email/index.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { vi } from "vitest";

describe("Capturador de Correo Demo HTTP (CM-IDN-006 / RF-AUTH-04, HU-AUTH-03)", () => {
  let app: INestApplication;
  let emailAdapter: CapturedEmailAdapter;

  beforeAll(async () => {
    const mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.use(express.json());
    await app.init();

    emailAdapter = app.get<CapturedEmailAdapter>(EMAIL_PORT);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it("1. La bandeja de correos demo inicia limpia o permite reiniciarse vía DELETE /demo/emails", async () => {
    const res = await request(app.getHttpServer()).delete("/demo/emails");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const listRes = await request(app.getHttpServer()).get("/demo/emails");
    expect(listRes.status).toBe(200);
    expect(listRes.body.count).toBe(0);
    expect(listRes.body.emails).toEqual([]);
  });

  it("2. Captura correos de restablecimiento de contraseña emitidos a través de EmailPort", async () => {
    const rawToken = "sample-secure-token-abcdef123456";
    const resetUrl = `http://localhost:3000/auth/reset-password?token=${rawToken}`;

    await emailAdapter.sendPasswordReset({
      to: "estudiante.demo@unsch.edu.pe",
      recipientName: "Ana Morales",
      resetToken: rawToken,
      resetUrl,
      expiresInMinutes: 15,
    });

    const res = await request(app.getHttpServer()).get("/demo/emails");
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);

    const captured = res.body.emails[0];
    expect(captured.to).toBe("estudiante.demo@unsch.edu.pe");
    expect(captured.subject).toContain("Restablecimiento de contraseña");
    expect(captured.text).toContain("Ana Morales");
    expect(captured.text).toContain("15 minutos");
    expect(captured.text).toContain(resetUrl);
    expect(captured.resetTokenPreview).toBe("***3456");
  });

  it("3. Permite consultar el último correo capturado por filtro de destinatario GET /demo/emails/latest", async () => {
    await emailAdapter.send({
      to: "otro.usuario@unsch.edu.pe",
      subject: "Notificación de prueba",
      text: "Mensaje de prueba",
    });

    const res = await request(app.getHttpServer())
      .get("/demo/emails/latest")
      .query({ email: "estudiante.demo@unsch.edu.pe" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.email.to).toBe("estudiante.demo@unsch.edu.pe");
    expect(res.body.email.subject).toContain("Restablecimiento de contraseña");
  });

  it("4. Garantiza aislamiento clínico: el correo capturado no revela diagnósticos ni datos clínicos (RNF-SEC-01)", async () => {
    const res = await request(app.getHttpServer())
      .get("/demo/emails/latest")
      .query({ email: "estudiante.demo@unsch.edu.pe" });

    const email = res.body.email;
    const bodyText =
      `${email.subject} ${email.text} ${email.html || ""}`.toLowerCase();

    const forbiddenWords = [
      /\bdepresi[oó]n\b/,
      /\bansiedad\b/,
      /\bphq(-9)?\b/,
      /\bgad(-7)?\b/,
      /\bdiagn[oó]stico\b/,
      /\bsalud mental\b/,
    ];

    for (const pattern of forbiddenWords) {
      expect(bodyText).not.toMatch(pattern);
    }
  });

  it("5. Respeta la política de seguridad: NUNCA expone el token de restablecimiento completo en metadatos no autorizados", async () => {
    const res = await request(app.getHttpServer())
      .get("/demo/emails/latest")
      .query({ email: "estudiante.demo@unsch.edu.pe" });

    const email = res.body.email;
    // Solo se expone la vista enmascarada
    expect(email.resetTokenPreview).toBeDefined();
    expect(email.resetTokenPreview.startsWith("***")).toBe(true);
    expect(email.resetToken).toBeUndefined();
  });
});
