import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import {
  INestApplication,
  Controller,
  Get,
  Post,
  Body,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { Public, CsrfExempt } from "../src/common/index.js";
import { sanitizeHtmlContent, sanitizeUserText } from "@campusmente/contracts";

@Controller("test-security-headers")
class TestHeadersController {
  @Public()
  @CsrfExempt()
  @Get("public-info")
  @HttpCode(HttpStatus.OK)
  getPublicInfo() {
    return { title: "Portal de Bienestar Psicológico UNSCH", version: "2.0" };
  }

  @Public()
  @CsrfExempt()
  @Post("echo-content")
  @HttpCode(HttpStatus.OK)
  echoContent(@Body() body: { text: string }) {
    // Sanitizar texto de entrada y salida
    const safeText = sanitizeUserText(body.text);
    const sanitizedHtml = sanitizeHtmlContent(body.text);
    return {
      received: safeText,
      rendered: sanitizedHtml,
    };
  }
}

describe("Encabezados de Seguridad Web y Protección Anti-XSS en API HTTP (CM-SEC-007 / RNF-SEC-12, RNF-SEC-07)", () => {
  let app: INestApplication;
  let mockPrisma: any;

  beforeAll(async () => {
    mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
      auditEvent: {
        create: vi.fn().mockResolvedValue({ id: "audit-headers-1" }),
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestHeadersController],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.use(express.json());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("1. Debe inyectar encabezados anti-framing X-Frame-Options: DENY y CSP frame-ancestors 'none' (RNF-SEC-12/CA-02)", async () => {
    const response = await request(app.getHttpServer())
      .get("/test-security-headers/public-info")
      .expect(200);

    expect(response.headers["x-frame-options"]).toBe("DENY");
    expect(response.headers["content-security-policy"]).toBeDefined();
    expect(response.headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
  });

  it("2. Debe inyectar X-Content-Type-Options: nosniff y Referrer-Policy estricta (RNF-SEC-12/CA-01)", async () => {
    const response = await request(app.getHttpServer())
      .get("/test-security-headers/public-info")
      .expect(200);

    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin",
    );
  });

  it("3. Debe inyectar encabezados anti-caché restrictivos para proteger datos sensibles de API (RNF-SEC-07, RNF-PRI-01)", async () => {
    const response = await request(app.getHttpServer())
      .get("/test-security-headers/public-info")
      .expect(200);

    expect(response.headers["cache-control"]).toContain("no-store");
    expect(response.headers["cache-control"]).toContain("no-cache");
    expect(response.headers["pragma"]).toBe("no-cache");
  });

  it("4. Texto del usuario con payload XSS debe ser sanitizado y no ejecutar scripts al responderse (RNF-SEC-07/CA-02)", async () => {
    const xssPayload = `<script>alert('pwned')</script><img src="x" onerror="steal()" />Texto legítimo`;
    const response = await request(app.getHttpServer())
      .post("/test-security-headers/echo-content")
      .send({ text: xssPayload })
      .expect(200);

    // Debe neutralizar las etiquetas script y atributos onerror
    expect(response.body.rendered).not.toContain("<script>");
    expect(response.body.rendered).not.toContain("alert('pwned')");
    expect(response.body.rendered).not.toContain("onerror");
    expect(response.body.rendered).toContain("Texto legítimo");
  });
});
