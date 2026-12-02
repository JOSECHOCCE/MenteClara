import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { IdentityModule } from "../src/identity/identity.module.js";
import {
  UserRole,
  AccountStatus,
  ApiErrorCode,
  isHashedPassword,
} from "@campusmente/contracts";

describe("Endpoint de Registro Público HTTP (CM-IDN-002 / POST /auth/register / RF-AUTH-01, RF-AUTH-02, RNF-SEC-02)", () => {
  let app: INestApplication;
  const inMemoryUsers = new Map<string, any>();

  beforeAll(async () => {
    inMemoryUsers.clear();

    const mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
      auditEvent: {
        create: vi.fn().mockResolvedValue({ id: "audit-reg-1" }),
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
        create: vi.fn().mockResolvedValue({ id: "ura-reg-1" }),
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, IdentityModule],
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
    if (app) {
      await app.close();
    }
  });

  it("1. Registro exitoso de estudiante: guarda contraseña hasheada con sal y retorna perfil sanitizado (RF-AUTH-01/CA-03, CA-04, RNF-SEC-02/CA-01)", async () => {
    const rawPassword = "MiPasswordUniversitaria2026!";
    const response = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: "  estudiante.primero@unsch.edu.pe  ",
        password: rawPassword,
        fullName: "Lucía Morales Mendoza",
      })
      .expect(201);

    expect(response.body).toBeDefined();
    expect(response.body.email).toBe("estudiante.primero@unsch.edu.pe");
    expect(response.body.fullName).toBe("Lucía Morales Mendoza");
    expect(response.body.roles).toContain(UserRole.STUDENT);
    expect(response.body.status).toBe(AccountStatus.ACTIVE);

    // Cero exposición de contraseña ni hash en el payload HTTP (RF-AUTH-01/CA-04)
    expect(response.body.password).toBeUndefined();
    expect(response.body.passwordHash).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain(rawPassword);

    // Verificación de almacenamiento: la base de datos contiene hash con sal, jamás plano (RNF-SEC-02/CA-01)
    const stored = inMemoryUsers.get("estudiante.primero@unsch.edu.pe");
    expect(stored).toBeDefined();
    expect(stored.passwordHash).not.toBe(rawPassword);
    expect(isHashedPassword(stored.passwordHash)).toBe(true);
    expect(stored.passwordHash).toMatch(/^\$scrypt\$N=16384,r=8,p=1\$/);
  });

  it("2. Sal aleatoria criptográfica: dos registros con la misma contraseña generan hashes diferentes (RNF-SEC-02/CA-01)", async () => {
    const identicalPassword = "MismaPasswordComun123!";

    await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: "usuario1@unsch.edu.pe",
        password: identicalPassword,
        fullName: "Usuario Uno",
      })
      .expect(201);

    await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: "usuario2@unsch.edu.pe",
        password: identicalPassword,
        fullName: "Usuario Dos",
      })
      .expect(201);

    const user1 = inMemoryUsers.get("usuario1@unsch.edu.pe");
    const user2 = inMemoryUsers.get("usuario2@unsch.edu.pe");

    expect(user1.passwordHash).toBeDefined();
    expect(user2.passwordHash).toBeDefined();
    // Sales criptográficas independientes garantizan hashes distintos
    expect(user1.passwordHash).not.toBe(user2.passwordHash);
  });

  it("3. Conflicto de correo duplicado: responde HTTP 409 USER_ALREADY_EXISTS (RF-AUTH-01/CA-01, HU-AUTH-01/CA-02)", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: "ESTUDIANTE.PRIMERO@UNSCH.EDU.PE",
        password: "OtraPasswordDiferente2026!",
        fullName: "Lucía Clon",
      })
      .expect(409);

    expect(response.body.error.code).toBe(ApiErrorCode.USER_ALREADY_EXISTS);
    expect(response.body.error.message).toContain(
      "iniciar sesión o solicitar la recuperación",
    );
  });

  it("4. Rechazo de contraseña que no cumple la longitud mínima (RF-AUTH-01/CA-02, RNF-SEC-02)", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: "clave.debil@unsch.edu.pe",
        password: "12345",
        fullName: "Estudiante Corto",
      })
      .expect(400);

    expect(response.body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
    expect(response.body.error.message).toContain("Fallo de validación");
  });

  it("5. Rechazo de correo con formato inválido (RF-AUTH-01/CA-02, RF-AUTH-02/CA-02)", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: "no-es-un-correo",
        password: "PasswordValida123!",
        fullName: "Estudiante Invalido",
      })
      .expect(400);

    expect(response.body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
  });

  it("6. Rechazo de campos no autorizados (intento de inyección de role: ADMIN) por lista blanca estricta (RNF-SEC-09)", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        email: "hacker@unsch.edu.pe",
        password: "PasswordValida123!",
        fullName: "Hacker Aspirante",
        role: "ADMIN",
      })
      .expect(400);

    expect(response.body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
    expect(JSON.stringify(response.body)).toContain("FIELD_FORBIDDEN");
  });
});
