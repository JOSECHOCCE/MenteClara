import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import {
  INestApplication,
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Inject,
} from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { Public, CsrfExempt } from "../src/common/index.js";
import { IdentityService } from "../src/identity/identity.service.js";
import { IdentityModule } from "../src/identity/identity.module.js";
import { UserRole, AccountStatus, ApiErrorCode } from "@campusmente/contracts";

@Controller("test-identity")
class TestIdentityController {
  constructor(
    @Inject(IdentityService)
    private readonly identityService: IdentityService,
  ) {}

  @Public()
  @CsrfExempt()
  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() body: any) {
    return this.identityService.registerStudent({
      email: body.email,
      passwordHash: "$argon2id$v=19$synthHashedPassword",
      fullName: body.fullName,
      attemptedRole: body.role,
    });
  }
}

describe("Modelo y Contratos de Identidad en API HTTP (CM-IDN-001 / RF-AUTH-01, RF-AUTH-02, HU-AUTH-01)", () => {
  let app: INestApplication;
  const inMemoryUsers = new Map<string, any>();

  beforeAll(async () => {
    inMemoryUsers.clear();

    const mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
      auditEvent: {
        create: vi.fn().mockResolvedValue({ id: "audit-idn-1" }),
      },
      role: {
        findUnique: vi.fn().mockResolvedValue({
          id: "role-student-uuid",
          code: UserRole.STUDENT,
        }),
        upsert: vi.fn().mockResolvedValue({
          id: "role-student-uuid",
          code: UserRole.STUDENT,
        }),
      },
      user: {
        create: vi.fn(async (params: { data: any }) => {
          const email = params.data.email;
          if (inMemoryUsers.has(email)) {
            const error: any = new Error(
              "Unique constraint failed on the fields: (`email`)",
            );
            error.code = "P2002";
            throw error;
          }

          const createdUser = {
            id: `usr-${Date.now()}-${Math.random().toString(36).substring(7)}`,
            email,
            passwordHash: params.data.passwordHash,
            fullName: params.data.fullName,
            status: AccountStatus.ACTIVE,
            createdAt: new Date(),
            userRoles: [
              {
                role: { code: UserRole.STUDENT },
              },
            ],
          };

          inMemoryUsers.set(email, createdUser);
          return createdUser;
        }),
        findUnique: vi.fn(async (params: { where: { email: string } }) => {
          return inMemoryUsers.get(params.where.email) || null;
        }),
      },
      userRoleAssignment: {
        create: vi.fn().mockResolvedValue({ id: "ura-synth-1" }),
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, IdentityModule],
      controllers: [TestIdentityController],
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

  it("1. Registro exitoso de estudiante: crea cuenta con rol STUDENT y oculta hash de contraseña (RF-AUTH-01/CA-03, CA-04, HU-AUTH-01/CA-01)", async () => {
    const response = await request(app.getHttpServer())
      .post("/test-identity/register")
      .send({
        email: "  estudiante.nuevo@unsch.edu.pe  ",
        fullName: "María Quispe Ramos",
      })
      .expect(201);

    expect(response.body).toBeDefined();
    expect(response.body.email).toBe("estudiante.nuevo@unsch.edu.pe");
    expect(response.body.fullName).toBe("María Quispe Ramos");
    expect(response.body.roles).toEqual([UserRole.STUDENT]);
    expect(response.body.status).toBe(AccountStatus.ACTIVE);

    // Cero contraseñas o hashes expuestos en la respuesta (RF-AUTH-01/CA-04)
    expect(response.body.passwordHash).toBeUndefined();
    expect(response.body.password).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain("synthHashedPassword");
  });

  it("2. Carrera de registros concurrentes con el mismo correo: solo una cuenta se crea y la otra responde 409 (RF-AUTH-01/CA-01, HU-AUTH-01/CA-02)", async () => {
    const email = "concurrente.carrera@unsch.edu.pe";

    // Disparar concurrentemente dos solicitudes con el mismo correo
    const [res1, res2] = await Promise.all([
      request(app.getHttpServer())
        .post("/test-identity/register")
        .send({ email, fullName: "Primer Intento" }),
      request(app.getHttpServer())
        .post("/test-identity/register")
        .send({ email, fullName: "Segundo Intento Concurrente" }),
    ]);

    const statuses = [res1.status, res2.status].sort();

    // Exactamente una debe haber tenido éxito (201) y la otra conflicto (409)
    expect(statuses).toEqual([201, 409]);

    const conflictRes = res1.status === 409 ? res1 : res2;
    expect(conflictRes.body.error.code).toBe(ApiErrorCode.USER_ALREADY_EXISTS);
    expect(conflictRes.body.error.message).toContain(
      "iniciar sesión o solicitar la recuperación",
    );
  });

  it("3. Intento de inyectar rol ADMIN en el payload no concede privilegios: se asigna estrictamente STUDENT (RF-AUTH-01/CA-03)", async () => {
    const response = await request(app.getHttpServer())
      .post("/test-identity/register")
      .send({
        email: "atacante.escalacion@unsch.edu.pe",
        fullName: "Usuario Escalado Ilegal",
        role: "ADMIN",
      })
      .expect(201);

    expect(response.body.roles).toEqual([UserRole.STUDENT]);
    expect(response.body.roles).not.toContain("ADMIN");
  });

  it("4. Rechaza correo con sintaxis inválida con HTTP 400 VALIDATION_ERROR (RF-AUTH-01/CA-02, RF-AUTH-02/CA-02, HU-AUTH-01/CA-03)", async () => {
    const response = await request(app.getHttpServer())
      .post("/test-identity/register")
      .send({
        email: "correo-invalido-sin-dominio",
        fullName: "Nombre Válido",
      })
      .expect(400);

    expect(response.body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
    expect(response.body.error.message).toContain(
      "Formato de correo electrónico inválido",
    );
  });
});
