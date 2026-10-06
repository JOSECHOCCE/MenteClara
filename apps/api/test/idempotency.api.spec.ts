import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import {
  INestApplication,
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
} from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { Public, CsrfExempt, Idempotent } from "../src/common/index.js";
import { IDEMPOTENCY_HEADER_NAME } from "@campusmente/contracts";

let executionCounter = 0;

@Controller("test-idempotency")
class TestIdempotencyController {
  @Public()
  @CsrfExempt()
  @Post("qr-passes")
  @HttpCode(HttpStatus.CREATED)
  @Idempotent({ operation: "CREATE_QR_PASS" })
  createQrPass(@Body() body: any, @Req() _req: any) {
    executionCounter++;
    return {
      qrPassId: "qr-synth-999",
      previewId: body.previewId,
      status: "ACTIVE",
      timestamp: "2026-10-06T15:00:00Z",
    };
  }

  @Public()
  @CsrfExempt()
  @Post("optional-key")
  @HttpCode(HttpStatus.OK)
  @Idempotent({ operation: "NON_CRITICAL_OP", required: false })
  optionalKeyOp(@Body() body: any) {
    return { success: true, received: body };
  }
}

describe("Idempotencia Transaccional en API HTTP (CM-SEC-005 / RNF-REL-05, RNF-REL-06, DOC-22)", () => {
  let app: INestApplication;
  let mockPrisma: any;
  const store = new Map<string, any>();

  beforeAll(async () => {
    executionCounter = 0;

    mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
      auditEvent: {
        create: vi.fn().mockResolvedValue({ id: "audit-1" }),
      },
      idempotencyRecord: {
        findUnique: vi.fn().mockImplementation(async (query: any) => {
          const key = `${query.where.actorId_operation_keyHash.actorId}:${query.where.actorId_operation_keyHash.operation}:${query.where.actorId_operation_keyHash.keyHash}`;
          return store.get(key) || null;
        }),
        create: vi.fn().mockImplementation(async (query: any) => {
          const id = `rec-uuid-${Math.random()}`;
          const rec = { id, ...query.data };
          const key = `${rec.actorId}:${rec.operation}:${rec.keyHash}`;
          store.set(key, rec);
          return rec;
        }),
        update: vi.fn().mockImplementation(async (query: any) => {
          for (const [key, val] of store.entries()) {
            if (val.id === query.where.id) {
              const updated = { ...val, ...query.data };
              store.set(key, updated);
              return updated;
            }
          }
          return { id: query.where.id, ...query.data };
        }),
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestIdempotencyController],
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

  it("1. Debe ejecutar y guardar el resultado en la primera petición con clave válida", async () => {
    const validKey = "123e4567-e89b-12d3-a456-426614174000";
    const payload = { previewId: "prev-synth-001" };

    const res = await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set(IDEMPOTENCY_HEADER_NAME, validKey)
      .set("x-actor-id", "usr-student-A")
      .send(payload)
      .expect(201);

    expect(res.body.qrPassId).toBe("qr-synth-999");
    expect(res.body.previewId).toBe("prev-synth-001");
    expect(res.headers["x-idempotent-replayed"]).toBeUndefined();
    expect(executionCounter).toBe(1);
  });

  it("2. Debe reproducir la respuesta idéntica con x-idempotent-replayed=true sin volver a ejecutar el efecto (Idempotencia)", async () => {
    const validKey = "123e4567-e89b-12d3-a456-426614174000";
    const payload = { previewId: "prev-synth-001" };

    const res = await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set(IDEMPOTENCY_HEADER_NAME, validKey)
      .set("x-actor-id", "usr-student-A")
      .send(payload)
      .expect(201);

    expect(res.body.qrPassId).toBe("qr-synth-999");
    expect(res.body.previewId).toBe("prev-synth-001");
    expect(res.headers["x-idempotent-replayed"]).toBe("true");
    // El contador de ejecuciones NO debe haber incrementado
    expect(executionCounter).toBe(1);
  });

  it("3. Debe responder 409 Conflict ante la misma clave con payload diferente (DOC-22)", async () => {
    const validKey = "123e4567-e89b-12d3-a456-426614174000";
    const differentPayload = { previewId: "prev-ALTERED-999" };

    const res = await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set(IDEMPOTENCY_HEADER_NAME, validKey)
      .set("x-actor-id", "usr-student-A")
      .send(differentPayload)
      .expect(409);

    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe("IDEMPOTENCY_CONFLICT");
    expect(res.body.error.message).toContain("payload diferente");
    expect(executionCounter).toBe(1);
  });

  it("4. Debe rechazar claves con formato inválido o longitud menor a 16 caracteres con 400 Bad Request", async () => {
    const res = await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set(IDEMPOTENCY_HEADER_NAME, "too-short")
      .set("x-actor-id", "usr-student-A")
      .send({ previewId: "prev-1" })
      .expect(400);

    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("5. Debe rechazar con 400 Bad Request cuando la cabecera Idempotency-Key es obligatoria y se omite", async () => {
    const res = await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set("x-actor-id", "usr-student-A")
      .send({ previewId: "prev-1" })
      .expect(400);

    expect(res.body.error).toBeDefined();
    expect(res.body.error.message).toContain("Idempotency-Key");
  });

  it("6. Debe permitir peticiones sin Idempotency-Key si la operación está marcada como no obligatoria (required: false)", async () => {
    const res = await request(app.getHttpServer())
      .post("/test-idempotency/optional-key")
      .send({ note: "opcional" })
      .expect(200);

    expect(res.body.success).toBe(true);
  });

  it("7. Debe aislar claves por actor impidiendo colisión entre Estudiante A y Estudiante B (Anti-IDOR)", async () => {
    // El Estudiante B usa exactamente la misma clave con su propio payload
    const sharedKey = "shared-idem-key-for-test-123456";
    const payloadA = { previewId: "prev-A" };
    const payloadB = { previewId: "prev-B" };

    // Estudiante A
    const resA = await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set(IDEMPOTENCY_HEADER_NAME, sharedKey)
      .set("x-actor-id", "usr-student-A")
      .send(payloadA)
      .expect(201);
    expect(resA.body.previewId).toBe("prev-A");

    // Estudiante B con la misma clave pero diferente actor: no genera conflicto 409
    const resB = await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set(IDEMPOTENCY_HEADER_NAME, sharedKey)
      .set("x-actor-id", "usr-student-B")
      .send(payloadB)
      .expect(201);
    expect(resB.body.previewId).toBe("prev-B");
  });

  it("8. Debe impedir replay sensible y responder 410 Gone si el recurso referenciado fue revocado (DOC-22)", async () => {
    const keyForRevoked = "key-for-revocation-test-12345";
    const payload = { previewId: "prev-revoked-001" };

    // 1. Crear el recurso inicialmente
    await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set(IDEMPOTENCY_HEADER_NAME, keyForRevoked)
      .set("x-actor-id", "usr-student-A")
      .send(payload)
      .expect(201);

    // 2. Intentar replay pero indicando que el recurso ahora está revocado
    const res = await request(app.getHttpServer())
      .post("/test-idempotency/qr-passes")
      .set(IDEMPOTENCY_HEADER_NAME, keyForRevoked)
      .set("x-actor-id", "usr-student-A")
      .set("x-resource-revoked", "true")
      .send(payload)
      .expect(410);

    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe("GONE");
    expect(res.body.error.message).toContain("revocado");
  });
});
