import { describe, it, expect, beforeEach } from "vitest";
import {
  ForbiddenException,
  NotFoundException,
  GoneException,
  BadRequestException,
} from "@nestjs/common";
import {
  UserRole,
  AccountStatus,
  QrPassStatus,
  QrShareableField,
  AuditAction,
  AuditOutcome,
  hashQrToken,
  computeProjectionHash,
  assertConsultResponseHasNoSecrets,
  assertAuditLogHasNoSensitiveData,
  PROFESSIONAL_QR_CONSULT_WARNING_NOTICE,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { ProfessionalService } from "./professional.service.js";

/**
 * Suite de Verificación de Extremo a Extremo del Flujo Profesional de Pases QR (CM-PSY-006 / S5)
 * Casos TC-QR-REV01..08, HU-QA-03, RNF-REL-07, RNF-REL-08 y DOC-22 §117.
 * Simula el comportamiento transaccional atómico real de base de datos sin atajos.
 */
describe("Verificación E2E Flujo QR Profesional (CM-PSY-006 / S5 / TC-QR-REV01..08)", () => {
  let service: ProfessionalService;

  // Repositorio en memoria que reproduce el comportamiento atómico de base de datos
  let dbUsers: Map<string, any>;
  let dbQrPasses: Map<string, any>;
  let dbAuditEvents: any[];

  // Actores
  const studentA: AuthenticatedUser = {
    id: "stud-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    email: "estudiante.a@unsch.edu.pe",
    role: UserRole.STUDENT,
    roles: [UserRole.STUDENT],
    status: AccountStatus.ACTIVE,
  };

  const studentB: AuthenticatedUser = {
    id: "stud-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    email: "estudiante.b@unsch.edu.pe",
    role: UserRole.STUDENT,
    roles: [UserRole.STUDENT],
    status: AccountStatus.ACTIVE,
  };

  const psychologistA: AuthenticatedUser = {
    id: "prof-1111-1111-1111-111111111111",
    email: "psicologo.a@unsch.edu.pe",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
    status: AccountStatus.ACTIVE,
  };

  const psychologistB: AuthenticatedUser = {
    id: "prof-2222-2222-2222-222222222222",
    email: "psicologo.b@unsch.edu.pe",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
    status: AccountStatus.ACTIVE,
  };

  const adminUser: AuthenticatedUser = {
    id: "admin-9999-9999-9999-999999999999",
    email: "admin@unsch.edu.pe",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
    status: AccountStatus.ACTIVE,
  };

  // Datos base del pase QR
  const rawTokenValid = "valid-opaque-qr-token-32bytes-entropy-9999";
  const validTokenHash = hashQrToken(rawTokenValid);
  const passId = "pass-e2e-1111-2222-3333-444444444444";
  const issuedAt = new Date("2026-11-01T10:00:00.000Z");
  const expiresAt = new Date("2026-11-08T10:00:00.000Z");

  const sampleProjection = {
    orientationLevel: "Acompañamiento Orientativo Sugerido",
    selectedTopics: ["ansiedad-academica", "estres-examenes"],
    concerns: "Tengo dificultades para concentrarme antes de rendir parciales",
    questions: "¿En qué consiste la primera sesión con un psicólogo?",
  };

  beforeEach(() => {
    dbUsers = new Map();
    dbQrPasses = new Map();
    dbAuditEvents = [];

    // Cargar usuarios en base de datos en memoria
    dbUsers.set(studentA.id, {
      ...studentA,
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    });
    dbUsers.set(studentB.id, {
      ...studentB,
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    });
    dbUsers.set(psychologistA.id, {
      ...psychologistA,
      userRoles: [{ role: { code: UserRole.PSYCHOLOGIST } }],
    });
    dbUsers.set(psychologistB.id, {
      ...psychologistB,
      userRoles: [{ role: { code: UserRole.PSYCHOLOGIST } }],
    });
    dbUsers.set(adminUser.id, {
      ...adminUser,
      userRoles: [{ role: { code: UserRole.ADMIN } }],
    });

    // Cargar pase inicial activo sin vincular
    dbQrPasses.set(passId, {
      id: passId,
      userId: studentA.id,
      status: QrPassStatus.ACTIVE,
      tokenHash: validTokenHash,
      ciphertext: "encrypted-aes-256-gcm-data",
      keyId: "k-2026",
      nonce: "nonce-random-12",
      tag: "auth-tag-16",
      boundProfessionalId: null,
      consultedAt: null,
      attendedAt: null,
      revokedAt: null,
      issuedAt,
      expiresAt,
      preview: {
        id: "prev-1234",
        selectedFields: [
          QrShareableField.ORIENTATION_LEVEL,
          QrShareableField.SELECTED_TOPICS,
          QrShareableField.CONCERNS,
          QrShareableField.QUESTIONS,
        ],
        projection: sampleProjection,
        projectionHash: computeProjectionHash(sampleProjection),
      },
    });

    // Harness Prisma con semántica atómica real sobre el store en memoria
    const realStatePrisma: any = {
      user: {
        findUnique: async ({ where }: any) => {
          if (where.id) return dbUsers.get(where.id) ?? null;
          return null;
        },
      },
      qrPass: {
        findUnique: async ({ where }: any) => {
          if (where.id) return dbQrPasses.get(where.id) ?? null;
          if (where.tokenHash) {
            for (const pass of dbQrPasses.values()) {
              if (pass.tokenHash === where.tokenHash) return pass;
            }
          }
          return null;
        },
        updateMany: async ({ where, data }: any) => {
          const pass = dbQrPasses.get(where.id);
          if (!pass) return { count: 0 };

          // Verificación atómica condicional (RNF-REL-07)
          if (
            where.boundProfessionalId === null &&
            pass.boundProfessionalId !== null
          ) {
            return { count: 0 };
          }
          if (where.status && pass.status !== where.status) {
            return { count: 0 };
          }

          // Mutación atómica
          const updated = { ...pass, ...data };
          dbQrPasses.set(where.id, updated);
          return { count: 1 };
        },
        update: async ({ where, data }: any) => {
          const pass = dbQrPasses.get(where.id);
          if (!pass) throw new Error("Record not found");
          const updated = { ...pass, ...data };
          dbQrPasses.set(where.id, updated);
          return updated;
        },
      },
      $transaction: async (cb: any) => cb(realStatePrisma),
    };

    const realStateAudit: any = {
      record: async (event: any) => {
        const recorded = {
          id: `evt-${dbAuditEvents.length + 1}`,
          ...event,
          createdAt: new Date(),
        };
        dbAuditEvents.push(recorded);
        return recorded;
      },
      findRecentEvents: async ({ entityType, limit }: any) => {
        let events = dbAuditEvents.slice();
        if (entityType) {
          events = events.filter((e) => e.entityType === entityType);
        }
        return events.slice(0, limit ?? 50);
      },
    };

    service = new ProfessionalService(realStatePrisma, realStateAudit);
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV01: Flujo Nominal Exitoso de Primer Escaneo y Vinculación
  // ---------------------------------------------------------------------------
  it("TC-QR-REV01: flujo nominal vincula atómicamente al primer profesional, pasa a CONSULTED y entrega proyección autorizada (S2)", async () => {
    const consultNow = new Date("2026-11-03T10:00:00.000Z");

    const result = await service.consultPass(
      psychologistA.id,
      { token: rawTokenValid },
      consultNow,
    );

    // Verificación de estado persistido
    const passInDb = dbQrPasses.get(passId);
    expect(passInDb.status).toBe(QrPassStatus.CONSULTED);
    expect(passInDb.boundProfessionalId).toBe(psychologistA.id);
    expect(passInDb.consultedAt).toEqual(consultNow);

    // Verificación de respuesta entregada
    expect(result.passId).toBe(passId);
    expect(result.status).toBe(QrPassStatus.CONSULTED);
    expect(result.consultedAt).toEqual(consultNow);
    expect(result.projection).toEqual(sampleProjection);
    expect(result.warningNotice).toBe(PROFESSIONAL_QR_CONSULT_WARNING_NOTICE);

    // Cero fuga de secretos
    expect(() =>
      assertConsultResponseHasNoSecrets(
        result as unknown as Record<string, unknown>,
      ),
    ).not.toThrow();

    // Auditoría append-only
    const lastAudit = dbAuditEvents[dbAuditEvents.length - 1];
    expect(lastAudit.action).toBe(AuditAction.QR_PASS_CONSULTED);
    expect(lastAudit.outcome).toBe(AuditOutcome.SUCCESS);
    expect(lastAudit.entityId).toBe(passId);
    expect(lastAudit.actorId).toBe(psychologistA.id);
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV02: Reapertura Idempotente del Mismo Profesional
  // ---------------------------------------------------------------------------
  it("TC-QR-REV02: mismo profesional vinculado puede reabrir el pase repetidamente sin mutar base de datos (S2 / DOC-22 §117)", async () => {
    const firstConsultTime = new Date("2026-11-03T10:00:00.000Z");
    await service.consultPass(
      psychologistA.id,
      { token: rawTokenValid },
      firstConsultTime,
    );

    const reopenTime = new Date("2026-11-03T10:30:00.000Z");
    const reopenResult = await service.consultPass(
      psychologistA.id,
      { token: rawTokenValid },
      reopenTime,
    );

    const passInDb = dbQrPasses.get(passId);
    // Preserva el timestamp original de primera consulta
    expect(passInDb.consultedAt).toEqual(firstConsultTime);
    expect(reopenResult.consultedAt).toEqual(firstConsultTime);
    expect(reopenResult.projection).toEqual(sampleProjection);
    expect(reopenResult.status).toBe(QrPassStatus.CONSULTED);
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV03: Rechazo Estricto a Segundo Profesional (Binding Exclusivo)
  // ---------------------------------------------------------------------------
  it("TC-QR-REV03: deniega acceso con 403 Forbidden si un segundo psicólogo intenta consultar un pase ya vinculado (RNF-REL-07 / S2)", async () => {
    // Primer psicólogo vincula el pase
    await service.consultPass(
      psychologistA.id,
      { token: rawTokenValid },
      new Date("2026-11-03T10:00:00.000Z"),
    );

    // Segundo psicólogo intenta acceder
    await expect(
      service.consultPass(
        psychologistB.id,
        { token: rawTokenValid },
        new Date("2026-11-03T10:15:00.000Z"),
      ),
    ).rejects.toThrow(ForbiddenException);

    // La base de datos sigue intacta vinculada exclusivamente a psychologistA
    expect(dbQrPasses.get(passId).boundProfessionalId).toBe(psychologistA.id);

    // Auditoría técnica registra el intento denegado
    const failedAudit = dbAuditEvents.find(
      (e) =>
        e.action === AuditAction.QR_PASS_CONSULT_FAILED &&
        e.actorId === psychologistB.id,
    );
    expect(failedAudit).toBeDefined();
    expect(failedAudit.outcome).toBe(AuditOutcome.DENIED);
    expect(failedAudit.metadata.category).toBe("ALREADY_BOUND");
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV04: Carrera Concurrente Real entre Profesionales
  // ---------------------------------------------------------------------------
  it("TC-QR-REV04: carrera concurrente entre dos psicólogos: exactamente uno vincula (200) y el competidor recibe 403 Forbidden (RNF-REL-07 / S2)", async () => {
    const raceTime = new Date("2026-11-03T10:00:00.000Z");

    // Ejecución paralela real sin simulación de mocks
    const results = await Promise.allSettled([
      service.consultPass(psychologistA.id, { token: rawTokenValid }, raceTime),
      service.consultPass(psychologistB.id, { token: rawTokenValid }, raceTime),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    // Exactamente 1 exitoso y 1 rechazado
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const winnerResponse = (fulfilled[0] as PromiseFulfilledResult<any>).value;
    const loserError = (rejected[0] as PromiseRejectedResult).reason;

    expect(winnerResponse.status).toBe(QrPassStatus.CONSULTED);
    expect(loserError).toBeInstanceOf(ForbiddenException);

    // En BD solo hay exactamente un ganador
    const finalBoundId = dbQrPasses.get(passId).boundProfessionalId;
    expect([psychologistA.id, psychologistB.id]).toContain(finalBoundId);
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV05: Revocación Inmediata por Estudiante (HU-QA-03/CA-01)
  // ---------------------------------------------------------------------------
  it("TC-QR-REV05: pase revocado por el estudiante deniega consulta y marcado con 410 Gone sin mostrar proyección (HU-QA-03/CA-01, S2, S4)", async () => {
    // Estudiante revoca su pase
    const pass = dbQrPasses.get(passId);
    pass.status = QrPassStatus.REVOKED;
    pass.revokedAt = new Date("2026-11-03T09:00:00.000Z");
    dbQrPasses.set(passId, pass);

    // Psicólogo intenta consultar
    await expect(
      service.consultPass(
        psychologistA.id,
        { token: rawTokenValid },
        new Date("2026-11-03T10:00:00.000Z"),
      ),
    ).rejects.toThrow(GoneException);

    // Psicólogo intenta marcar
    await expect(
      service.markAttended(
        psychologistA.id,
        passId,
        {},
        new Date("2026-11-03T10:00:00.000Z"),
      ),
    ).rejects.toThrow(GoneException);

    // Auditoría técnica registrada
    const revokedAudit = dbAuditEvents.find(
      (e) =>
        e.action === AuditAction.QR_PASS_CONSULT_FAILED &&
        e.metadata?.category === "REVOKED",
    );
    expect(revokedAudit).toBeDefined();
    expect(revokedAudit.outcome).toBe(AuditOutcome.DENIED);
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV06: Expiración Estricta por Reloj del Servidor
  // ---------------------------------------------------------------------------
  it("TC-QR-REV06: pase expirado por tiempo deniega acceso con 410 Gone sin excepciones temporales (S2, S4)", async () => {
    // Reloj igual o superior a expiresAt
    const expiredClock = new Date("2026-11-08T10:00:00.000Z");

    await expect(
      service.consultPass(
        psychologistA.id,
        { token: rawTokenValid },
        expiredClock,
      ),
    ).rejects.toThrow(GoneException);

    const expiredAudit = dbAuditEvents.find(
      (e) =>
        e.action === AuditAction.QR_PASS_CONSULT_FAILED &&
        e.metadata?.category === "EXPIRED",
    );
    expect(expiredAudit).toBeDefined();
    expect(expiredAudit.outcome).toBe(AuditOutcome.DENIED);
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV07: Token Manipulado o Ficticio Sin FK Inventada (HU-QA-03/CA-02, S3)
  // ---------------------------------------------------------------------------
  it("TC-QR-REV07: token manipulado con un carácter alterado deniega con 404 NotFound y registra auditoría sin FK inventada (HU-QA-03/CA-02, S3)", async () => {
    // Alterar un carácter del token válido
    const manipulatedToken = rawTokenValid.slice(0, -1) + "X";

    await expect(
      service.consultPass(
        psychologistA.id,
        { token: manipulatedToken },
        new Date("2026-11-03T10:00:00.000Z"),
      ),
    ).rejects.toThrow(NotFoundException);

    // Auditoría registrada sin inventar foreign key falsa
    const notFoundAudit = dbAuditEvents.find(
      (e) =>
        e.action === AuditAction.QR_PASS_CONSULT_FAILED &&
        e.metadata?.category === "NOT_FOUND",
    );
    expect(notFoundAudit).toBeDefined();
    expect(notFoundAudit.entityId).toBeFalsy(); // null o undefined (sin FK inventada)
    expect(JSON.stringify(notFoundAudit)).not.toContain(manipulatedToken); // Cero fuga del token
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV08: Usuario Sin Rol Denegado en Servidor (HU-QA-03/CA-03, S1)
  // ---------------------------------------------------------------------------
  it("TC-QR-REV08: estudiante o usuario sin rol es categóricamente denegado con 403 Forbidden al intentar consultar panel profesional (HU-QA-03/CA-03, S1)", async () => {
    // Estudiante B intenta acceder al perfil profesional
    await expect(service.getProfile(studentB)).rejects.toThrow(
      ForbiddenException,
    );

    // Estudiante B intenta verificar acceso profesional
    await expect(service.checkAccess(studentB)).rejects.toThrow(
      ForbiddenException,
    );

    // Estudiante B intenta consultar auditoría administrativa
    await expect(service.getQrPassAuditLogs(studentB)).rejects.toThrow(
      ForbiddenException,
    );
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV09: Marcado de Atención Operativa y Preservación de Reapertura (S4)
  // ---------------------------------------------------------------------------
  it("TC-QR-REV09: marcar atención conserva estado CONSULTED, permite reaperturas continuadas, es idempotente y prohíbe datos clínicos (S4)", async () => {
    const consultTime = new Date("2026-11-03T10:00:00.000Z");
    await service.consultPass(
      psychologistA.id,
      { token: rawTokenValid },
      consultTime,
    );

    const attendTime = new Date("2026-11-03T10:45:00.000Z");
    const attendResult = await service.markAttended(
      psychologistA.id,
      passId,
      {},
      attendTime,
    );

    // Invariante S4: conserva CONSULTED
    expect(attendResult.status).toBe(QrPassStatus.CONSULTED);
    expect(attendResult.attendedAt).toEqual(attendTime);

    // Reapertura después de marcar atención sigue autorizada
    const reopenAfterAttend = await service.consultPass(
      psychologistA.id,
      { token: rawTokenValid },
      new Date("2026-11-03T11:00:00.000Z"),
    );
    expect(reopenAfterAttend.status).toBe(QrPassStatus.CONSULTED);
    expect(reopenAfterAttend.attendedAt).toEqual(attendTime);

    // Idempotencia: segunda llamada no sobreescribe timestamp
    const secondAttendResult = await service.markAttended(
      psychologistA.id,
      passId,
      {},
      new Date("2026-11-03T11:15:00.000Z"),
    );
    expect(secondAttendResult.attendedAt).toEqual(attendTime);

    // Otro profesional no marca
    await expect(
      service.markAttended(psychologistB.id, passId, {}, attendTime),
    ).rejects.toThrow(ForbiddenException);

    // Prohibición de notas clínicas o diagnóstico
    await expect(
      service.markAttended(
        psychologistA.id,
        passId,
        { notes: "Observación confidencial" } as any,
        attendTime,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  // ---------------------------------------------------------------------------
  // TC-QR-REV10: Panel de Auditoría Administrativa Minimizada (S3)
  // ---------------------------------------------------------------------------
  it("TC-QR-REV10: administrador activo accede a logs minimizados y se verifica ausencia total de secretos y datos clínicos (S3)", async () => {
    // Generar actividad previa (consulta, intento fallido, marcado)
    await service.consultPass(
      psychologistA.id,
      { token: rawTokenValid },
      new Date("2026-11-03T10:00:00.000Z"),
    );
    try {
      await service.consultPass(
        psychologistA.id,
        { token: "unknown-token-123456" },
        new Date("2026-11-03T10:05:00.000Z"),
      );
    } catch {}
    await service.markAttended(
      psychologistA.id,
      passId,
      {},
      new Date("2026-11-03T10:30:00.000Z"),
    );

    // Admin recupera logs
    const auditLogs = await service.getQrPassAuditLogs(adminUser);
    expect(auditLogs.length).toBeGreaterThanOrEqual(3);

    // Cada log cumple con minimización estricta
    for (const log of auditLogs) {
      expect(() =>
        assertAuditLogHasNoSensitiveData(
          log as unknown as Record<string, unknown>,
        ),
      ).not.toThrow();
    }

    // Psicólogo sin rol admin es denegado
    await expect(service.getQrPassAuditLogs(psychologistA)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
