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
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import {
  Public,
  CsrfExempt,
  AuditService,
  StructuredLoggerService,
} from "../src/common/index.js";
import {
  AuditAction,
  AuditOutcome,
  UserRole,
  hashIpAddress,
} from "@campusmente/contracts";

@Controller("test-audit")
class TestAuditController {
  private readonly logger = new StructuredLoggerService("TestAuditController");

  constructor(
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  @Public()
  @CsrfExempt()
  @Post("change-role")
  @HttpCode(HttpStatus.OK)
  async changeRole(@Body() body: any) {
    const event = await this.auditService.record({
      action: AuditAction.ROLE_ASSIGNED,
      entityType: "USER",
      entityId: body.targetUserId,
      actorId: body.adminId,
      actorRole: UserRole.ADMIN,
      outcome: AuditOutcome.SUCCESS,
      requestId: body.requestId,
      ipHash: hashIpAddress(body.clientIp || "127.0.0.1"),
      metadata: {
        newRole: body.newRole,
        sensitivePassword: body.tempPassword,
        token: body.adminToken,
      },
    });

    this.logger.log("Rol institucional asignado", {
      event: "ROLE_ASSIGNED_AUDITED",
      requestId: body.requestId,
      targetUserId: body.targetUserId,
      tempPasswordCanary: body.tempPassword,
    });

    return { success: true, eventId: event.id };
  }

  @Public()
  @CsrfExempt()
  @Post("simulate-tamper")
  @HttpCode(HttpStatus.OK)
  simulateTamper(@Body() body: any) {
    if (body.attempt === "delete") {
      this.auditService.delete(body.eventId);
    } else {
      this.auditService.update(body.eventId, { action: "TAMPERED" });
    }
    return { success: true };
  }
}

describe("Integración HTTP: Auditoría Append-Only y Logs Redactados (CM-SEC-004)", () => {
  let app: INestApplication;
  let mockPrisma: any;
  let consoleSpy: any;

  beforeAll(async () => {
    mockPrisma = {
      auditEvent: {
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: "audit-recorded-uuid-888",
          ...data,
          createdAt: new Date(),
        })),
        findMany: vi.fn().mockResolvedValue([]),
      },
      onModuleInit: vi.fn(),
      onModuleDestroy: vi.fn(),
      $connect: vi.fn(),
      $disconnect: vi.fn(),
    };

    consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestAuditController],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    consoleSpy.mockRestore();
    if (app) {
      await app.close();
    }
  });

  it("debe auditar eventos críticos de forma inmutable con actor, entidad, ipHash y requestId (RNF-AUD-01/CA-01)", async () => {
    const payload = {
      adminId: "adm-001",
      targetUserId: "usr-student-777",
      newRole: "PSYCHOLOGIST",
      tempPassword: "CanarySecretTempPass!",
      adminToken: "Bearer super-secret-admin-jwt",
      requestId: "trace-audit-req-999",
      clientIp: "200.48.65.12",
    };

    const res = await request(app.getHttpServer())
      .post("/test-audit/change-role")
      .send(payload)
      .expect(HttpStatus.OK);

    expect(res.body.success).toBe(true);
    expect(res.body.eventId).toBe("audit-recorded-uuid-888");

    expect(mockPrisma.auditEvent.create).toHaveBeenCalledTimes(1);
    const recordedData = mockPrisma.auditEvent.create.mock.calls[0][0].data;

    expect(recordedData.action).toBe(AuditAction.ROLE_ASSIGNED);
    expect(recordedData.entityType).toBe("USER");
    expect(recordedData.entityId).toBe("usr-student-777");
    expect(recordedData.actorId).toBe("adm-001");
    expect(recordedData.actorRole).toBe(UserRole.ADMIN);
    expect(recordedData.outcome).toBe(AuditOutcome.SUCCESS);
    expect(recordedData.metadata.requestId).toBe("trace-audit-req-999");
    expect(recordedData.metadata.newRole).toBe("PSYCHOLOGIST");

    // Anonimización de IP verificada
    expect(recordedData.ipHash).toMatch(/^[a-f0-9]{64}$/);
    expect(recordedData.ipHash).not.toContain("200.48.65.12");

    // Redacción estricta en metadatos persistidos
    expect(recordedData.metadata.sensitivePassword).toBe("[REDACTED]");
    expect(recordedData.metadata.token).toBe("[REDACTED]");
  });

  it("debe garantizar que canarios secretos jamás aparezcan en los logs estructurados (RNF-OBS-01/CA-01)", () => {
    expect(consoleSpy).toHaveBeenCalled();
    const calls = consoleSpy.mock.calls.map((c: any) => c[0]).join("\n");

    expect(calls).not.toContain("CanarySecretTempPass!");
    expect(calls).not.toContain("super-secret-admin-jwt");
    expect(calls).toContain("[REDACTED]");
    expect(calls).toContain("ROLE_ASSIGNED_AUDITED");
  });

  it("debe denegar intentos operativos de alteración o borrado de registros de auditoría (RNF-AUD-02/CA-01)", async () => {
    // Intento de actualización
    const resUpdate = await request(app.getHttpServer())
      .post("/test-audit/simulate-tamper")
      .send({ eventId: "audit-recorded-uuid-888", attempt: "update" })
      .expect(HttpStatus.INTERNAL_SERVER_ERROR);

    expect(resUpdate.body.error).toBeDefined();

    // Intento de borrado
    const resDelete = await request(app.getHttpServer())
      .post("/test-audit/simulate-tamper")
      .send({ eventId: "audit-recorded-uuid-888", attempt: "delete" })
      .expect(HttpStatus.INTERNAL_SERVER_ERROR);

    expect(resDelete.body.error).toBeDefined();
  });
});
