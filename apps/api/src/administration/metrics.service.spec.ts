import { describe, expect, it, beforeEach, vi } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { MetricsService } from "./metrics.service.js";
import {
  MetricEventCode,
  MetricModuleCode,
  MetricSourceCode,
  NON_CLINICAL_POPULATION_DISCLAIMER,
  SUPPRESSED_DISPLAY_LABEL,
  RESIDUAL_PROTECTION_LABEL,
  buildMetricEventId,
  createAnonymizedActorHash,
  assertDashboardExcludesIndividualDetail,
  UserRole,
  type AuthenticatedUser,
} from "@campusmente/contracts";

describe("MetricsService — Ingesta, Idempotencia y Agregación de Métricas de Uso (CM-ADM-001, CM-ADM-002, CM-ADM-003 / S1, S2, S3)", () => {
  let service: MetricsService;
  let inMemoryEvents: any[];
  let inMemoryResources: any[];
  let inMemorySheets: any[];
  let prismaMock: any;
  let auditServiceMock: any;

  beforeEach(() => {
    inMemoryEvents = [];
    auditServiceMock = {
      record: vi.fn(async (payload: any) => ({
        id: "audit-uuid-1",
        ...payload,
        createdAt: new Date(),
      })),
    };

    inMemoryResources = [
      {
        id: "res-uuid-1",
        slug: "guia-manejo-estres",
        versions: [{ id: "v1", status: "PUBLISHED" }],
      },
      {
        id: "res-uuid-draft",
        slug: "recurso-en-borrador",
        versions: [{ id: "v2", status: "DRAFT" }],
      },
    ];

    inMemorySheets = [
      {
        id: "sheet-user-1",
        userId: "student-1",
      },
      {
        id: "sheet-user-2",
        userId: "student-2",
      },
    ];

    prismaMock = {
      usageMetricEvent: {
        findUnique: vi.fn(async ({ where }: { where: { eventId: string } }) => {
          return (
            inMemoryEvents.find((e) => e.eventId === where.eventId) || null
          );
        }),
        create: vi.fn(async ({ data }: { data: any }) => {
          const record = {
            id: `uuid-${inMemoryEvents.length + 1}`,
            ...data,
            createdAt: new Date(),
          };
          inMemoryEvents.push(record);
          return record;
        }),
        findMany: vi.fn(async ({ where }: { where?: any } = {}) => {
          return inMemoryEvents.filter((e) => {
            if (where?.occurredAt?.gte && e.occurredAt < where.occurredAt.gte)
              return false;
            if (where?.occurredAt?.lte && e.occurredAt > where.occurredAt.lte)
              return false;
            if (where?.module && e.module !== where.module) return false;
            if (where?.facultyCode && e.facultyCode !== where.facultyCode)
              return false;
            if (where?.campus && e.campus !== where.campus) return false;
            return true;
          });
        }),
      },
      contentResource: {
        findFirst: vi.fn(async ({ where }: { where: any }) => {
          return (
            inMemoryResources.find((r) => {
              const matchesIdOrSlug =
                where.OR?.some(
                  (cond: any) =>
                    (cond.id && cond.id === r.id) ||
                    (cond.slug && cond.slug === r.slug),
                ) ??
                (r.id === where.id || r.slug === where.slug);

              const matchesStatus =
                !where.versions?.some?.status ||
                r.versions.some(
                  (v: any) => v.status === where.versions.some.status,
                );

              return matchesIdOrSlug && matchesStatus;
            }) || null
          );
        }),
      },
      preparationSheet: {
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
          return inMemorySheets.find((s) => s.id === where.id) || null;
        }),
      },
    };

    service = new MetricsService(prismaMock, auditServiceMock);
  });

  describe("1. Ingesta e Idempotencia (S1: 'Inicio directo y borrador cuentan una vez; bots/retry no inflan')", () => {
    it("debe registrar un evento válido por primera vez como no duplicado", async () => {
      const payload = {
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        source: MetricSourceCode.DIRECT,
        entityId: "scenario-primera-consulta",
        actorHash: createAnonymizedActorHash("user-1"),
        metadata: { latencyMs: 45 },
      };

      const result = await service.recordEvent(payload);

      expect(result.success).toBe(true);
      expect(result.duplicated).toBe(false);
      expect(result.eventId).toBeDefined();
      expect(inMemoryEvents).toHaveLength(1);
    });

    it("debe prevenir inflación por reintentos o bots deduplicando el mismo eventId", async () => {
      const payload = {
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        source: MetricSourceCode.DIRECT,
        entityId: "scenario-1",
        actorHash: createAnonymizedActorHash("student-10"),
      };

      // Primera llamada: creación exitosa
      const res1 = await service.recordEvent(payload);
      expect(res1.duplicated).toBe(false);

      // Reintento idéntico (bot, network retry, page refresh): debe retornar duplicated: true sin agregar registros
      const res2 = await service.recordEvent(payload);
      expect(res2.duplicated).toBe(true);
      expect(res2.eventId).toBe(res1.eventId);
      expect(inMemoryEvents).toHaveLength(1);
    });

    it("debe contar una sola vez el inicio de evaluación sea borrador o directo para el mismo assessment (S1)", async () => {
      const assessmentId = "assessment-fisico-777";

      // 1. Estudiante inicia en borrador
      const draftPayload = {
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        module: MetricModuleCode.ASSESSMENT,
        source: MetricSourceCode.DRAFT,
        entityId: assessmentId,
      };

      const resDraft = await service.recordEvent(draftPayload);
      expect(resDraft.duplicated).toBe(false);

      // 2. Posteriormente continúa o reintenta inicio directo sobre la misma evaluación
      const directPayload = {
        eventCode: MetricEventCode.ASSESSMENT_STARTED,
        module: MetricModuleCode.ASSESSMENT,
        source: MetricSourceCode.DIRECT,
        entityId: assessmentId,
      };

      const resDirect = await service.recordEvent(directPayload);

      // Debe detectar que es el mismo inicio y NO inflar el contador
      expect(resDirect.duplicated).toBe(true);
      expect(resDirect.eventId).toBe(resDraft.eventId);
      expect(inMemoryEvents).toHaveLength(1);
    });
  });

  describe("2. Salvaguarda de Privacidad y Prohibición Estricta de Texto Psicológico (S1)", () => {
    it("debe rechazar con BadRequestException cualquier payload con texto psicológico o clínico", async () => {
      const prohibitedPayload = {
        eventCode: MetricEventCode.PREPARATION_SHEET_CREATED,
        module: MetricModuleCode.PREPARATION,
        concerns: "Tengo ideación recurrente y no puedo dormir",
      };

      await expect(service.recordEvent(prohibitedPayload)).rejects.toThrow(
        BadRequestException,
      );
      expect(inMemoryEvents).toHaveLength(0);
    });

    it("debe rechazar con BadRequestException payloads con respuestas o puntajes de instrumentos psicométricos", async () => {
      const prohibitedPayload = {
        eventCode: MetricEventCode.ASSESSMENT_COMPLETED,
        module: MetricModuleCode.ASSESSMENT,
        answers: [1, 2, 3],
        score: 15,
      };

      await expect(service.recordEvent(prohibitedPayload)).rejects.toThrow(
        BadRequestException,
      );
      expect(inMemoryEvents).toHaveLength(0);
    });

    it("debe rechazar con BadRequestException payloads con datos personales identificables (PII)", async () => {
      const payloadWithPii = {
        eventCode: MetricEventCode.QR_PASS_GENERATED,
        module: MetricModuleCode.QR,
        email: "estudiante@unsch.edu.pe",
        studentName: "Carlos Ramos",
      };

      await expect(service.recordEvent(payloadWithPii)).rejects.toThrow(
        BadRequestException,
      );
      expect(inMemoryEvents).toHaveLength(0);
    });
  });

  describe("3. Tarea CM-ADM-002: Referencia publicada, anti-IDOR y rechazo de campos extra (Spec S2)", () => {
    it("debe rechazar terminantemente campos extra en el payload (S2: extra campos rechazados)", async () => {
      const payloadWithExtra = {
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        unauthorizedExtraParam: "valor_no_permitido",
      };

      await expect(service.recordUsageEvent(payloadWithExtra)).rejects.toThrow(
        BadRequestException,
      );
      expect(inMemoryEvents).toHaveLength(0);
    });

    it("debe rechazar eventId con formato ajeno que no siga la definición canónica de métrica (S2)", async () => {
      const payloadWithBadId = {
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        eventId: "arbitrary-client-id-xyz",
      };

      await expect(service.recordUsageEvent(payloadWithBadId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("debe permitir registrar lectura de un recurso formalmente publicado", async () => {
      const payload = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        entityId: "res-uuid-1", // Recurso con versión PUBLISHED
      };

      const result = await service.recordUsageEvent(payload, {
        userId: "student-1",
      });
      expect(result.success).toBe(true);
      expect(result.duplicated).toBe(false);
      expect(inMemoryEvents).toHaveLength(1);
    });

    it("debe rechazar lectura de un recurso que solo existe en borrador o no está publicado (S2)", async () => {
      const payload = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        entityId: "res-uuid-draft", // Solo tiene versión DRAFT
      };

      await expect(
        service.recordUsageEvent(payload, { userId: "student-1" }),
      ).rejects.toThrow(BadRequestException);
      expect(inMemoryEvents).toHaveLength(0);
    });

    it("debe rechazar lectura de un recurso inexistente (S2)", async () => {
      const payload = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        entityId: "recurso-completamente-inventado",
      };

      await expect(
        service.recordUsageEvent(payload, { userId: "student-1" }),
      ).rejects.toThrow(BadRequestException);
    });

    it("debe permitir registrar evento de ficha propia de preparación (S2)", async () => {
      const payload = {
        eventCode: MetricEventCode.PREPARATION_SHEET_CREATED,
        module: MetricModuleCode.PREPARATION,
        entityId: "sheet-user-1",
      };

      const result = await service.recordUsageEvent(payload, {
        userId: "student-1",
      });
      expect(result.success).toBe(true);
      expect(inMemoryEvents).toHaveLength(1);
    });

    it("debe rechazar con BadRequestException intento de registrar evento con ficha ajena (S2: id ajeno rechazado)", async () => {
      const payload = {
        eventCode: MetricEventCode.PREPARATION_SHEET_CREATED,
        module: MetricModuleCode.PREPARATION,
        entityId: "sheet-user-2", // Pertenece a student-2
      };

      // student-1 intenta registrar evento sobre ficha de student-2
      await expect(
        service.recordUsageEvent(payload, { userId: "student-1" }),
      ).rejects.toThrow(BadRequestException);
      expect(inMemoryEvents).toHaveLength(0);
    });

    it("debe deduplicar lecturas repetidas de un recurso para el mismo actor en la misma ventana (S2: lectura/repetición)", async () => {
      const payload = {
        eventCode: MetricEventCode.RESOURCE_ACCESSED,
        module: MetricModuleCode.LIBRARY,
        entityId: "res-uuid-1",
      };

      // Primera lectura
      const res1 = await service.recordUsageEvent(payload, {
        userId: "student-1",
      });
      expect(res1.duplicated).toBe(false);

      // Repetición inmediata por el mismo estudiante
      const res2 = await service.recordUsageEvent(payload, {
        userId: "student-1",
      });
      expect(res2.duplicated).toBe(true);
      expect(res2.eventId).toBe(res1.eventId);
      expect(inMemoryEvents).toHaveLength(1);
    });
  });

  describe("4. Tarea CM-ADM-003: Privacidad k-anónima, umbral 9/10 y protección residual (Spec S3)", () => {
    it("debe suprimir el total de usuarios si la población bajo el filtro es < 10 (S3: no inferir un usuario mediante filtros)", async () => {
      const date1 = "2026-11-02T10:00:00.000Z";
      // Ingestar solo 3 usuarios distintos
      for (let i = 1; i <= 3; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.RESOURCE_ACCESSED,
          module: MetricModuleCode.LIBRARY,
          actorHash: createAnonymizedActorHash(`user-small-${i}`),
          occurredAt: date1,
        });
      }

      const summary = await service.getAggregatedSummary({
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      });

      expect(summary.isSuppressed).toBe(true);
      expect(summary.uniqueUsersCount).toBeNull();
      expect(summary.displayUsersCount).toBe(SUPPRESSED_DISPLAY_LABEL);
      expect(summary.disclaimer).toBe(NON_CLINICAL_POPULATION_DISCLAIMER);
    });

    it("debe mostrar el conteo exacto si la población es >= 10 y aplicar supresión 9 vs 10 en desgloses (S3)", async () => {
      const date1 = "2026-11-02T10:00:00.000Z";

      // 10 usuarios en FAC_A (>= 10, visible)
      for (let i = 1; i <= 10; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.RESOURCE_ACCESSED,
          module: MetricModuleCode.LIBRARY,
          facultyCode: "FAC_A",
          actorHash: createAnonymizedActorHash(`user-faca-${i}`),
          occurredAt: date1,
        });
      }

      // 9 usuarios en FAC_B (< 10, debe ser suprimido primariamente)
      for (let i = 1; i <= 9; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.RESOURCE_ACCESSED,
          module: MetricModuleCode.LIBRARY,
          facultyCode: "FAC_B",
          actorHash: createAnonymizedActorHash(`user-facb-${i}`),
          occurredAt: date1,
        });
      }

      // Total de usuarios: 19 (>= 10, no suprimido a nivel global)
      const summary = await service.getAggregatedSummary({
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      });

      expect(summary.isSuppressed).toBe(false);
      expect(summary.uniqueUsersCount).toBe(19);
      expect(summary.displayUsersCount).toBe(19);

      // Desglose de facultades: FAC_B (9 usuarios) debe estar suprimida
      const groupB = summary.byFaculty?.find((g) => g.key === "FAC_B");
      expect(groupB?.suppressed).toBe(true);
      expect(groupB?.displayValue).toBe(SUPPRESSED_DISPLAY_LABEL);
      expect(groupB?.uniqueUsersCount).toBeNull();

      // Supresión secundaria: dado que solo FAC_B fue suprimida primariamente,
      // FAC_A debe recibir supresión residual para evitar inferir FAC_B por resta (19 - 10 = 9)
      const groupA = summary.byFaculty?.find((g) => g.key === "FAC_A");
      expect(groupA?.suppressed).toBe(true);
      expect(groupA?.displayValue).toBe(RESIDUAL_PROTECTION_LABEL);
      expect(groupA?.suppressionReason).toBe("RESIDUAL_DIFFERENCE_PROTECTION");
    });

    it("debe mantener visibles múltiples grupos grandes cuando no haya riesgo de inferencia residual (S3)", async () => {
      const date1 = "2026-11-02T10:00:00.000Z";

      // 15 usuarios en FAC_X
      for (let i = 1; i <= 15; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.SIMULATOR_ACCESSED,
          module: MetricModuleCode.SIMULATOR,
          facultyCode: "FAC_X",
          actorHash: createAnonymizedActorHash(`user-facx-${i}`),
          occurredAt: date1,
        });
      }

      // 12 usuarios en FAC_Y
      for (let i = 1; i <= 12; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.SIMULATOR_ACCESSED,
          module: MetricModuleCode.SIMULATOR,
          facultyCode: "FAC_Y",
          actorHash: createAnonymizedActorHash(`user-facy-${i}`),
          occurredAt: date1,
        });
      }

      const summary = await service.getAggregatedSummary({
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      });

      expect(summary.isSuppressed).toBe(false);
      expect(summary.uniqueUsersCount).toBe(27);

      const groupX = summary.byFaculty?.find((g) => g.key === "FAC_X");
      const groupY = summary.byFaculty?.find((g) => g.key === "FAC_Y");

      expect(groupX?.suppressed).toBe(false);
      expect(groupX?.uniqueUsersCount).toBe(15);
      expect(groupY?.suppressed).toBe(false);
      expect(groupY?.uniqueUsersCount).toBe(12);
    });

    it("debe rechazar consultas con fechas inválidas o startDate posterior a endDate", async () => {
      await expect(
        service.getAggregatedSummary({
          startDate: "2026-12-01T00:00:00.000Z",
          endDate: "2026-11-01T00:00:00.000Z",
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("4. Tarea CM-ADM-004: Dashboard agregado, garantía de grupos no-cero y exclusión individual (Spec S4)", () => {
    it("debe generar el view-model del dashboard reproduciendo fielmente las métricas agregadas (S4)", async () => {
      const now = "2026-11-02T10:00:00.000Z";

      // Insertar eventos variados
      for (let i = 1; i <= 12; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.ASSESSMENT_STARTED,
          module: MetricModuleCode.ASSESSMENT,
          actorHash: createAnonymizedActorHash(`user-dash-${i}`),
          facultyCode: "FAC_INGENIERIA",
          occurredAt: now,
        });
      }

      await service.recordEvent({
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        actorHash: createAnonymizedActorHash("user-dash-1"),
        facultyCode: "FAC_INGENIERIA",
        metadata: { latencyMs: 150 },
        occurredAt: now,
      });

      const vm = await service.getDashboardViewModel({
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      });

      expect(vm.legalDisclaimer).toContain("Ley N° 30947");
      expect(vm.kAnonymityNotice).toContain("menos de 10 usuarios distintos");
      expect(vm.cards.totalUsers.value).toBe(12);
      expect(vm.cards.assessmentsStarted.value).toBe(12);
      expect(vm.cards.simulatorSessions.value).toBe(1);

      const simModule = vm.modulesObservability.find(
        (m) => m.module === MetricModuleCode.SIMULATOR,
      );
      expect(simModule?.totalEvents).toBe(1);
      expect(simModule?.avgLatencyMs).toBe("150 ms");
    });

    it("debe asegurar que los grupos ocultos en el dashboard NO se vuelven cero bajo ninguna circunstancia (S4)", async () => {
      const now = "2026-11-02T10:00:00.000Z";

      // FAC_A con 10 usuarios
      for (let i = 1; i <= 10; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.RESOURCE_ACCESSED,
          module: MetricModuleCode.LIBRARY,
          actorHash: createAnonymizedActorHash(`user-faca-${i}`),
          facultyCode: "FAC_A",
          occurredAt: now,
        });
      }

      // FAC_B con 9 usuarios (< 10: supresión primaria)
      for (let i = 1; i <= 9; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.RESOURCE_ACCESSED,
          module: MetricModuleCode.LIBRARY,
          actorHash: createAnonymizedActorHash(`user-facb-${i}`),
          facultyCode: "FAC_B",
          occurredAt: now,
        });
      }

      const vm = await service.getDashboardViewModel({
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      });

      // Total 19 usuarios
      expect(vm.cards.totalUsers.value).toBe(19);

      const facB = vm.demographics.faculties.find((f) => f.key === "FAC_B");
      expect(facB).toBeDefined();
      expect(facB?.isSuppressed).toBe(true);
      // Regla S4: no se vuelve 0 ni "0"
      expect(facB?.displayValue).not.toBe(0);
      expect(facB?.displayValue).not.toBe("0");
      expect(facB?.displayValue).toBe(SUPPRESSED_DISPLAY_LABEL);

      // FAC_A suprimida por protección residual para evitar inferir FAC_B por resta
      const facA = vm.demographics.faculties.find((f) => f.key === "FAC_A");
      expect(facA).toBeDefined();
      expect(facA?.isSuppressed).toBe(true);
      // Regla S4: no se vuelve 0 ni "0"
      expect(facA?.displayValue).not.toBe(0);
      expect(facA?.displayValue).not.toBe("0");
      expect(facA?.displayValue).toBe(RESIDUAL_PROTECTION_LABEL);
    });

    it("debe garantizar que el admin no obtiene detalle individual y el view-model pasa assertDashboardExcludesIndividualDetail (S4)", async () => {
      const now = "2026-11-02T10:00:00.000Z";

      await service.recordEvent({
        eventCode: MetricEventCode.COPILOT_INTERACTION_RECORDED,
        module: MetricModuleCode.COPILOT,
        actorHash: createAnonymizedActorHash("user-1"),
        occurredAt: now,
      });

      const vm = await service.getDashboardViewModel({
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-03T23:59:59.999Z",
      });

      // El view-model legítimo no lanza excepción
      expect(() => assertDashboardExcludesIndividualDetail(vm)).not.toThrow();

      // Ningún campo de detalle individual (studentId, email, etc.) está presente en el objeto
      const json = JSON.stringify(vm);
      expect(json).not.toContain("studentId");
      expect(json).not.toContain("email");
      expect(json).not.toContain("user-1");
      expect(json).not.toContain("phq9Score");
    });
  });

  describe("5. Tarea CM-ADM-005: Exportación CSV protegida y auditable (Spec S5)", () => {
    const adminUser: AuthenticatedUser = {
      id: "admin-uuid-1",
      email: "admin@universidad.edu.pe",
      fullName: "Administrador Central",
      role: UserRole.ADMIN,
      roles: [UserRole.ADMIN],
    };

    it("debe exportar métricas en formato CSV equivalente al panel y registrar el evento de auditoría (S5)", async () => {
      const now = "2026-11-02T10:00:00.000Z";

      for (let i = 1; i <= 15; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.ASSESSMENT_STARTED,
          module: MetricModuleCode.ASSESSMENT,
          actorHash: createAnonymizedActorHash(`user-csv-${i}`),
          facultyCode: "FAC_INGENIERIA",
          occurredAt: now,
        });
      }

      await service.recordEvent({
        eventCode: MetricEventCode.SIMULATOR_ACCESSED,
        module: MetricModuleCode.SIMULATOR,
        actorHash: createAnonymizedActorHash("user-csv-1"),
        occurredAt: now,
      });

      const result = await service.exportAggregatedMetricsCsv(
        {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-03T23:59:59.999Z",
        },
        { user: adminUser },
      );

      // Verificación del nombre de archivo determinista y descargable
      expect(result.filename).toBe(
        "metricas_agregadas_2026-11-01_a_2026-11-03.csv",
      );

      // Verificación de estructura y contenidos
      expect(result.csv).toContain(
        "# REPORTE DE METRICAS OPERATIVAS Y AGREGADAS - CAMPUSMENTE",
      );
      expect(result.csv).toContain("Ley N° 30947");
      expect(result.csv).toContain("ASSESSMENT_STARTED,15");
      expect(result.csv).toContain("SIMULATOR_ACCESSED,1");
      expect(result.csv).toContain("FAC_INGENIERIA,15,NO,");

      // Verificación del registro auditable de la exportación (RF-ADMIN-05/CA-02, HU-ADMIN-06/CA-01)
      expect(auditServiceMock.record).toHaveBeenCalledTimes(1);
      const auditPayload = auditServiceMock.record.mock.calls[0][0];
      expect(auditPayload.action).toBe("EXPORT_AGGREGATED_METRICS_CSV");
      expect(auditPayload.entityType).toBe("METRICS_EXPORT");
      expect(auditPayload.actorId).toBe("admin-uuid-1");
      expect(auditPayload.actorRole).toBe(UserRole.ADMIN);
      expect(auditPayload.outcome).toBe("SUCCESS");
      expect(auditPayload.metadata.format).toBe("CSV");
      expect(auditPayload.metadata.totalUsers).toBe(15);
    });

    it("debe garantizar que los grupos suprimidos en el CSV no se conviertan en cero ni expongan conteos directos (S5)", async () => {
      const now = "2026-11-02T10:00:00.000Z";

      // FAC_A con 10 usuarios
      for (let i = 1; i <= 10; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.RESOURCE_ACCESSED,
          module: MetricModuleCode.LIBRARY,
          actorHash: createAnonymizedActorHash(`user-faca-${i}`),
          facultyCode: "FAC_A",
          occurredAt: now,
        });
      }

      // FAC_B con 9 usuarios (< 10: supresión primaria)
      for (let i = 1; i <= 9; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.RESOURCE_ACCESSED,
          module: MetricModuleCode.LIBRARY,
          actorHash: createAnonymizedActorHash(`user-facb-${i}`),
          facultyCode: "FAC_B",
          occurredAt: now,
        });
      }

      const result = await service.exportAggregatedMetricsCsv(
        {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-03T23:59:59.999Z",
        },
        { user: adminUser },
      );

      // Regla S5: grupos ocultos no se vuelven cero
      expect(result.csv).toContain("FAC_B,< 10,SI,PRIMARY_SMALL_GROUP");
      expect(result.csv).not.toContain("FAC_B,0");
      expect(result.csv).not.toContain("FAC_B,9");

      // FAC_A con protección residual para evitar inferir FAC_B por resta
      expect(result.csv).toContain(
        "FAC_A,PROTEGIDO_RESIDUAL,SI,RESIDUAL_DIFFERENCE_PROTECTION",
      );
      expect(result.csv).not.toContain("FAC_A,0");
    });
  });

  describe("6. Tarea CM-ADM-006: Filtros fuera de catálogo rechazados y descarga real verificable (Spec S6)", () => {
    const adminUser: AuthenticatedUser = {
      id: "admin-uuid-1",
      email: "admin@universidad.edu.pe",
      fullName: "Administrador Central",
      role: UserRole.ADMIN,
      roles: [UserRole.ADMIN],
    };

    it("debe rechazar la exportación cuando se envían parámetros fuera de catálogo (S6: filtros fuera de catálogo rechazados)", async () => {
      // 1. Filtro desconocido / fuera de catálogo
      await expect(
        service.exportAggregatedMetricsCsv(
          {
            startDate: "2026-11-01T00:00:00.000Z",
            endDate: "2026-11-03T23:59:59.999Z",
            unknownFilterField: "hack",
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);

      // 2. Módulo fuera de catálogo
      await expect(
        service.exportAggregatedMetricsCsv(
          {
            startDate: "2026-11-01T00:00:00.000Z",
            endDate: "2026-11-03T23:59:59.999Z",
            module: "UNAUTHORIZED_MODULE",
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);

      // 3. Código de facultad inválido
      await expect(
        service.exportAggregatedMetricsCsv(
          {
            startDate: "2026-11-01T00:00:00.000Z",
            endDate: "2026-11-03T23:59:59.999Z",
            facultyCode: "!!!BAD_CODE",
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);

      // 4. Formato de exportación no soportado
      await expect(
        service.exportAggregatedMetricsCsv(
          {
            startDate: "2026-11-01T00:00:00.000Z",
            endDate: "2026-11-03T23:59:59.999Z",
            format: "tar.gz",
          },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("debe generar descarga real verificable con mensaje explícito si no hay registros en el período/filtro (S6)", async () => {
      const result = await service.exportAggregatedMetricsCsv(
        {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-03T23:59:59.999Z",
          module: MetricModuleCode.COPILOT,
        },
        { user: adminUser },
      );

      // Descarga real verificable
      expect(result.filename).toBe(
        "metricas_agregadas_2026-11-01_a_2026-11-03.csv",
      );
      expect(result.csv).toContain(
        "# REPORTE DE METRICAS OPERATIVAS Y AGREGADAS - CAMPUSMENTE",
      );
      expect(result.csv).toContain(
        "# Mensaje: Sin registros operativos para el período o filtros seleccionados.",
      );
      expect(result.csv).toContain("Sin datos en el período o filtro,N/D,NO,");
      expect(result.csv).toContain("Ley N° 30947");

      // Auditoría registrada
      expect(auditServiceMock.record).toHaveBeenCalled();
    });

    it("debe conservar estrictamente los grupos suprimidos al filtrar por facultades o sedes pequeñas (S6: grupos suprimidos se conservan)", async () => {
      const date = "2026-11-02T10:00:00.000Z";

      // 4 usuarios en FAC_ARQUITECTURA (< 10)
      for (let i = 1; i <= 4; i++) {
        await service.recordEvent({
          eventCode: MetricEventCode.SIMULATOR_ACCESSED,
          module: MetricModuleCode.SIMULATOR,
          actorHash: createAnonymizedActorHash(`user-arq-${i}`),
          facultyCode: "FAC_ARQUITECTURA",
          occurredAt: date,
        });
      }

      // Exportar filtrando específicamente por FAC_ARQUITECTURA
      const result = await service.exportAggregatedMetricsCsv(
        {
          startDate: "2026-11-01T00:00:00.000Z",
          endDate: "2026-11-03T23:59:59.999Z",
          facultyCode: "FAC_ARQUITECTURA",
        },
        { user: adminUser },
      );

      // Regla S6: grupos suprimidos se conservan
      expect(result.summary.isSuppressed).toBe(true);
      expect(result.summary.displayUsersCount).toBe(SUPPRESSED_DISPLAY_LABEL);
      expect(result.csv).toContain(
        "FAC_ARQUITECTURA,< 10,SI,PRIMARY_SMALL_GROUP",
      );
      expect(result.csv).not.toContain("FAC_ARQUITECTURA,0");
      expect(result.csv).not.toContain("FAC_ARQUITECTURA,4");
    });
  });
});
