import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import {
  InstrumentCode,
  InstrumentCategory,
  InstrumentVersionStatus,
  CANONICAL_PHQ9_INSTRUMENT,
  CANONICAL_GAD7_INSTRUMENT,
  CANONICAL_COMPLEMENTARY_INSTRUMENT,
} from "@campusmente/contracts";

describe("Instrument Catalog API Integration (CM-RUL-001 / RF-EVAL-02, RF-EVAL-03, RF-EVAL-04)", () => {
  let app: INestApplication;

  const mockPrismaService = {
    clinicalInstrument: {
      findMany: async () => [],
      findUnique: async () => null,
      create: async ({ data }: any) => ({
        id: "mock-inst-id",
        ...data,
        versions: [{ id: "mock-ver-id", ...data.versions?.create }],
      }),
      update: async ({ data }: any) => data,
    },
    user: {
      findUnique: async () => null,
    },
    session: {
      findUnique: async () => null,
    },
  };

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.use(express.json());
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe("GET /instruments/active (Contrato /instruments/active)", () => {
    it("debe responder 200 OK públicamente sin requerir autenticación", async () => {
      const res = await request(app.getHttpServer()).get("/instruments/active");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(3);
    });

    it("RF-EVAL-02: Incluye PHQ-9 con 9 ítems ordenados, opciones 0..3 y señal crítica en ítem 9", async () => {
      const res = await request(app.getHttpServer()).get("/instruments/active");
      expect(res.status).toBe(200);

      const phq9 = res.body.find((i: any) => i.code === InstrumentCode.PHQ9);
      expect(phq9).toBeDefined();
      expect(phq9.category).toBe(InstrumentCategory.DEPRESSION);
      expect(phq9.referencePeriod).toBe("Durante las últimas 2 semanas");
      expect(phq9.sourceReference).toContain("Kroenke");

      // RF-EVAL-02/CA-01: Los nueve ítems en orden
      expect(phq9.items).toHaveLength(9);
      phq9.items.forEach((item: any, idx: number) => {
        expect(item.order).toBe(idx + 1);
        expect(item.itemCode).toBe(`phq9_${idx + 1}`);
        expect(item.isRequired).toBe(true);
        // RF-EVAL-02/CA-02: 4 opciones permitidas (0 a 3)
        expect(item.options).toHaveLength(4);
        expect(item.options.map((o: any) => o.value)).toEqual([0, 1, 2, 3]);
      });

      // RF-EVAL-02/CA-03: Detección de autolesión en ítem 9 como señal crítica
      const item9 = phq9.items.find((i: any) => i.itemCode === "phq9_9");
      expect(item9).toBeDefined();
      expect(item9.isCriticalSignal).toBe(true);
      expect(item9.questionText).toContain("muerto/a o de lastimarse");

      // RF-EVAL-02/CA-04: Sin etiquetas o afirmaciones diagnósticas
      expect(phq9.title.toLowerCase()).not.toContain("diagnóstico definitivo");
    });

    it("RF-EVAL-03: Incluye GAD-7 con 7 ítems ordenados y opciones 0..3 estructuradas para motor local", async () => {
      const res = await request(app.getHttpServer()).get("/instruments/active");
      expect(res.status).toBe(200);

      const gad7 = res.body.find((i: any) => i.code === InstrumentCode.GAD7);
      expect(gad7).toBeDefined();
      expect(gad7.category).toBe(InstrumentCategory.ANXIETY);
      expect(gad7.referencePeriod).toBe("Durante las últimas 2 semanas");
      expect(gad7.sourceReference).toContain("Spitzer");

      // RF-EVAL-03/CA-01: Los siete ítems de forma completa y ordenada
      expect(gad7.items).toHaveLength(7);
      gad7.items.forEach((item: any, idx: number) => {
        expect(item.order).toBe(idx + 1);
        expect(item.itemCode).toBe(`gad7_${idx + 1}`);
        expect(item.isRequired).toBe(true);
        // RF-EVAL-03/CA-02: Opciones permitidas (0 a 3)
        expect(item.options).toHaveLength(4);
        expect(item.options.map((o: any) => o.value)).toEqual([0, 1, 2, 3]);
      });
    });

    it("RF-EVAL-04: Incluye preguntas complementarias identificadas con opción 'Prefiero no responder'", async () => {
      const res = await request(app.getHttpServer()).get("/instruments/active");
      expect(res.status).toBe(200);

      const comp = res.body.find(
        (i: any) => i.code === InstrumentCode.COMPLEMENTARY,
      );
      expect(comp).toBeDefined();
      // RF-EVAL-04/CA-01: Se identifican como complementarias
      expect(comp.isComplementary).toBe(true);

      // RF-EVAL-04/CA-02: Incluye 'Prefiero no responder'
      expect(comp.items.length).toBeGreaterThanOrEqual(4);
      comp.items.forEach((item: any) => {
        expect(item.allowPreferNotToAnswer).toBe(true);
        expect(item.isRequired).toBe(false);
        const preferNotOption = item.options.find(
          (o: any) =>
            o.value === "PREFER_NOT_TO_ANSWER" ||
            o.label === "Prefiero no responder",
        );
        expect(preferNotOption).toBeDefined();
      });
    });
  });

  describe("GET /instruments/:code (Consulta por código de instrumento)", () => {
    it("obtiene el detalle de PHQ-9 por su código en mayúsculas o minúsculas", async () => {
      const res = await request(app.getHttpServer()).get("/instruments/phq9");
      expect(res.status).toBe(200);
      expect(res.body.code).toBe(InstrumentCode.PHQ9);
      expect(res.body.items).toHaveLength(9);
    });

    it("obtiene el detalle de GAD-7 por su código", async () => {
      const res = await request(app.getHttpServer()).get("/instruments/GAD7");
      expect(res.status).toBe(200);
      expect(res.body.code).toBe(InstrumentCode.GAD7);
      expect(res.body.items).toHaveLength(7);
    });

    it("obtiene el detalle de complementarias por su código", async () => {
      const res = await request(app.getHttpServer()).get(
        "/instruments/COMPLEMENTARY",
      );
      expect(res.status).toBe(200);
      expect(res.body.code).toBe(InstrumentCode.COMPLEMENTARY);
      expect(res.body.isComplementary).toBe(true);
    });

    it("retorna 404 NOT FOUND para un código inexistente", async () => {
      const res = await request(app.getHttpServer()).get(
        "/instruments/INVALIDO_123",
      );
      expect(res.status).toBe(404);
      expect(res.body.message || res.body.error?.message).toContain(
        "no encontrado",
      );
    });
  });
});
