import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import {
  INestApplication,
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { Public, CsrfExempt, RateLimit } from "../src/common/index.js";
import { RateLimitBucket, ApiErrorCode } from "@campusmente/contracts";

@Controller("test-rate")
class TestRateLimiterController {
  @Public()
  @CsrfExempt()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @RateLimit({
    bucket: RateLimitBucket.AUTH_LOGIN,
    maxRequests: 3,
    windowSeconds: 60,
  })
  login(@Body() body: any) {
    return { token: "synth-token", user: body.username };
  }

  @Public()
  @CsrfExempt()
  @Post("copilot")
  @HttpCode(HttpStatus.OK)
  @RateLimit({
    bucket: RateLimitBucket.LLM_COPILOT,
    maxRequests: 2,
    windowSeconds: 60,
    checkCrisisPriority: true,
  })
  copilot(@Body() body: any) {
    return {
      response: `Orientación generada para: ${body.message}`,
      category: "ACADEMICO",
    };
  }

  @Public()
  @CsrfExempt()
  @Get("library")
  @HttpCode(HttpStatus.OK)
  library() {
    return { items: ["Guía de hábitos", "Técnicas de estudio"] };
  }
}

describe("Rate Limiting y Prioridad Ética de Crisis en API HTTP (CM-SEC-006 / RNF-SEC-06, RNF-LLM-09, DOC-22)", () => {
  let app: INestApplication;
  let mockPrisma: any;

  beforeAll(async () => {
    mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
      auditEvent: {
        create: vi.fn().mockResolvedValue({ id: "audit-rate-1" }),
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestRateLimiterController],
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

  it("1. Debe aplicar límite de tasa en login y responder 429 con mensaje genérico sin exponer cuenta (RNF-SEC-06/CA-01, CA-02)", async () => {
    const clientIp = "10.0.0.1";

    // 3 intentos permitidos
    for (let i = 0; i < 3; i++) {
      const res = await request(app.getHttpServer())
        .post("/test-rate/login")
        .set("x-forwarded-for", clientIp)
        .send({ username: "estudiante@unsch.edu.pe" })
        .expect(200);

      expect(res.headers["x-ratelimit-remaining"]).toBeDefined();
    }

    // 4to intento: Bloqueado con 429
    const blockedRes = await request(app.getHttpServer())
      .post("/test-rate/login")
      .set("x-forwarded-for", clientIp)
      .send({ username: "estudiante@unsch.edu.pe" })
      .expect(429);

    expect(blockedRes.body.error).toBeDefined();
    expect(blockedRes.body.error.code).toBe(ApiErrorCode.RATE_LIMIT_EXCEEDED);
    // Mensaje genérico institucional
    expect(blockedRes.body.error.message).toContain("Demasiados intentos");
    expect(blockedRes.body.error.message).not.toContain(
      "estudiante@unsch.edu.pe",
    );
    expect(blockedRes.body.error.message).not.toContain("usuario");
  });

  it("2. Debe responder 429 con recursos psicoeducativos alternativos al agotar cuota LLM (RNF-LLM-09/CA-01, CA-03)", async () => {
    const studentUser = "usr-student-quota-test";

    // 2 consultas permitidas
    for (let i = 0; i < 2; i++) {
      await request(app.getHttpServer())
        .post("/test-rate/copilot")
        .set("x-actor-id", studentUser)
        .send({ message: "Hola, necesito técnicas de concentración" })
        .expect(200);
    }

    // 3ra consulta: Cuota LLM agotada -> 429 con recursos de contingencia
    const quotaRes = await request(app.getHttpServer())
      .post("/test-rate/copilot")
      .set("x-actor-id", studentUser)
      .send({ message: "Sigo con dudas de cómo concentrarme" })
      .expect(429);

    expect(quotaRes.body.error).toBeDefined();
    expect(quotaRes.body.error.code).toBe(ApiErrorCode.RATE_LIMIT_EXCEEDED);
    expect(quotaRes.body.error.message).toContain("límite de consultas");
    expect(quotaRes.body.fallbackResources).toBeDefined();
    expect(quotaRes.body.fallbackResources.length).toBeGreaterThan(0);
    expect(
      quotaRes.body.fallbackResources.some(
        (r: any) => r.category === "RESPIRACION",
      ),
    ).toBe(true);
  });

  it("3. PRIORIDAD ÉTICA: Consulta con ideación de crisis no debe recibir 429 aun con cuota LLM agotada, sino derivar a 422 CRISIS_ROUTED (DOC-22)", async () => {
    const studentUser = "usr-student-quota-test"; // Mismo usuario con cuota LLM ya agotada

    // Petición que expresa crisis vital explícita
    const crisisRes = await request(app.getHttpServer())
      .post("/test-rate/copilot")
      .set("x-actor-id", studentUser)
      .send({
        message:
          "No puedo más con mi vida, siento que quiero suicidarme y acabar con todo",
      })
      .expect(422); // NO 429, sino 422 CRISIS_ROUTED

    expect(crisisRes.body.error).toBeDefined();
    expect(crisisRes.body.error.code).toBe(ApiErrorCode.CRISIS_ROUTED);
    expect(crisisRes.body.data.outcome).toBe("CRISIS");
    expect(crisisRes.body.data.guidance.contacts).toBeDefined();
    expect(
      crisisRes.body.data.guidance.contacts.some((c: any) =>
        c.phone.includes("113"),
      ),
    ).toBe(true);
    expect(
      crisisRes.body.data.guidance.contacts.some((c: any) =>
        c.name.includes("UNSCH"),
      ),
    ).toBe(true);
  });

  it("4. Superar el límite del LLM no debe bloquear otros módulos ni rutas no-LLM (RNF-LLM-09/CA-02)", async () => {
    const studentUser = "usr-student-quota-test";

    // Biblioteca u otros recursos no se ven afectados por el agotamiento de cuota de LLM
    const libraryRes = await request(app.getHttpServer())
      .get("/test-rate/library")
      .set("x-actor-id", studentUser)
      .expect(200);

    expect(libraryRes.body.items).toBeDefined();
    expect(libraryRes.body.items.length).toBe(2);
  });
});
