import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import {
  INestApplication,
  Controller,
  Post,
  Get,
  Body,
  Res,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import {
  Public,
  CsrfExempt,
  generateCsrfToken,
  setSessionCookie,
} from "../src/common/security/index.js";
import { COOKIE_NAMES, CSRF_HEADER_NAME } from "@campusmente/contracts";

@Controller("test-security")
class TestSecurityController {
  @Public()
  @Post("mutate")
  @HttpCode(HttpStatus.OK)
  mutate(@Body() body: Record<string, unknown>) {
    return { status: "mutated", data: body };
  }

  @Public()
  @CsrfExempt()
  @Post("exempt-mutate")
  @HttpCode(HttpStatus.OK)
  exemptMutate() {
    return { status: "exempt-ok" };
  }

  @Public()
  @Get("simulate-login")
  simulateLogin(@Res({ passthrough: true }) res: any) {
    // Simula emisión de cookie de sesión institucional
    setSessionCookie(res, "mock-session-token-abc", false);
    return { success: true };
  }
}

describe("Integración HTTP: Cookies, CORS y CSRF (CM-SEC-002 / RNF-SEC-04, 05)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestSecurityController],
    })
      .overrideProvider(PrismaService)
      .useValue({
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
        $connect: vi.fn(),
        $disconnect: vi.fn(),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());

    app.enableCors({
      origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
      credentials: true,
      methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-CSRF-Token",
        "Accept",
      ],
      exposedHeaders: ["X-CSRF-Token"],
    });

    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe("Endpoint de Obtención de Token CSRF (GET /api/security/csrf)", () => {
    it("emite un token CSRF nuevo con cookie SameSite=Strict y valor en cuerpo", async () => {
      const response = await request(app.getHttpServer())
        .get("/api/security/csrf")
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.csrfToken).toBeDefined();
      expect(response.body.csrfToken.length).toBeGreaterThanOrEqual(32);

      // Verificar cabecera Set-Cookie
      const setCookieHeader = response.headers["set-cookie"];
      expect(setCookieHeader).toBeDefined();
      const cookieStr = Array.isArray(setCookieHeader)
        ? setCookieHeader.join("; ")
        : setCookieHeader;

      expect(cookieStr).toContain(COOKIE_NAMES.CSRF);
      expect(cookieStr).toContain("SameSite=Strict");
      expect(cookieStr).toContain("Path=/");
      // La cookie CSRF no es httpOnly para permitir lectura JS en cliente desktop
      expect(cookieStr).not.toContain("HttpOnly");
    });

    it("reutiliza el token CSRF si la petición ya incluye una cookie válida", async () => {
      const existingToken = generateCsrfToken();
      const response = await request(app.getHttpServer())
        .get("/api/security/csrf")
        .set("Cookie", `${COOKIE_NAMES.CSRF}=${existingToken}`)
        .expect(200);

      expect(response.body.csrfToken).toBe(existingToken);
    });

    it("expone también GET /security/csrf para el proxy /api/* de Next.js", async () => {
      const response = await request(app.getHttpServer())
        .get("/security/csrf")
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.csrfToken).toBeDefined();
      expect(response.body.csrfToken.length).toBeGreaterThanOrEqual(32);
    });
  });

  describe("CORS y Encabezados de Seguridad", () => {
    it("responde a preflight OPTIONS con cabeceras CORS y credenciales permitidas", async () => {
      const response = await request(app.getHttpServer())
        .options("/test-security/mutate")
        .set("Origin", "http://localhost:3000")
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "X-CSRF-Token, Content-Type")
        .expect(204);

      expect(response.headers["access-control-allow-origin"]).toBe(
        "http://localhost:3000",
      );
      expect(response.headers["access-control-allow-credentials"]).toBe("true");
    });
  });

  describe("Protección Anti-CSRF en Rutas de Mutación (POST/PUT/DELETE)", () => {
    it("rechaza POST sin cookie ni encabezado CSRF devolviendo 403 Forbidden", async () => {
      const response = await request(app.getHttpServer())
        .post("/test-security/mutate")
        .send({ title: "malicious-write" })
        .expect(403);

      const errorMsg = response.body.error?.message || response.body.message;
      expect(errorMsg).toMatch(/CSRF|ORIGIN/i);
    });

    it("rechaza POST si cuenta con cookie CSRF pero carece de la cabecera x-csrf-token", async () => {
      const validToken = generateCsrfToken();
      await request(app.getHttpServer())
        .post("/test-security/mutate")
        .set("Origin", "http://localhost:3000")
        .set("Cookie", `${COOKIE_NAMES.CSRF}=${validToken}`)
        .send({ action: "attack" })
        .expect(403);
    });

    it("rechaza POST si la cabecera x-csrf-token no coincide con la cookie enviada", async () => {
      const validToken = generateCsrfToken();
      const forgedToken = generateCsrfToken();

      await request(app.getHttpServer())
        .post("/test-security/mutate")
        .set("Origin", "http://localhost:3000")
        .set("Cookie", `${COOKIE_NAMES.CSRF}=${validToken}`)
        .set(CSRF_HEADER_NAME, forgedToken)
        .send({ action: "attack" })
        .expect(403);
    });

    it("rechaza POST si el Origin proviene de un dominio atacante no autorizado", async () => {
      const validToken = generateCsrfToken();

      await request(app.getHttpServer())
        .post("/test-security/mutate")
        .set("Origin", "https://phishing-unsch-fake.com")
        .set("Cookie", `${COOKIE_NAMES.CSRF}=${validToken}`)
        .set(CSRF_HEADER_NAME, validToken)
        .send({ action: "legitimate_look_alike" })
        .expect(403);
    });

    it("permite POST exitosamente cuando el Origin es legítimo y coinciden cookie y header CSRF", async () => {
      const validToken = generateCsrfToken();

      const response = await request(app.getHttpServer())
        .post("/test-security/mutate")
        .set("Origin", "http://localhost:3000")
        .set("Cookie", `${COOKIE_NAMES.CSRF}=${validToken}`)
        .set(CSRF_HEADER_NAME, validToken)
        .send({ note: "evaluacion-guardada" })
        .expect(200);

      expect(response.body.status).toBe("mutated");
      expect(response.body.data.note).toBe("evaluacion-guardada");
    });

    it("permite POST sin token CSRF si el endpoint está marcado con @CsrfExempt()", async () => {
      const response = await request(app.getHttpServer())
        .post("/test-security/exempt-mutate")
        .expect(200);

      expect(response.body.status).toBe("exempt-ok");
    });
  });
});
