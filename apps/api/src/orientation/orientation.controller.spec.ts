import { describe, it, expect, beforeEach } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { OrientationController } from "./orientation.controller.js";
import { OrientationService } from "./orientation.service.js";
import { COPILOT_TASK_CODES } from "@campusmente/contracts";

describe("OrientationController (CM-LLM-001)", () => {
  let controller: OrientationController;
  let service: OrientationService;

  beforeEach(() => {
    service = new OrientationService();
    controller = new OrientationController(service);
  });

  describe("GET /orientation/tasks (RF-LLM-02/CA-01, HU-LLM-02/CA-01)", () => {
    it("debe retornar el menú de las seis tareas autorizadas con límites explícitos", async () => {
      const menu = await controller.getTasks();

      expect(menu).toHaveLength(6);
      const codes = menu.map((t) => t.code);
      expect(codes).toEqual([...COPILOT_TASK_CODES]);

      for (const item of menu) {
        expect(item.code).toBeDefined();
        expect(item.title).toBeTruthy();
        expect(item.description).toBeTruthy();
        expect(item.purposeLimit).toBeTruthy();
        expect(item.exampleQueries.length).toBeGreaterThan(0);
        // Garantía absoluta de cero fuga de instrucciones de prompt o secretos
        expect((item as Record<string, unknown>).template).toBeUndefined();
        expect((item as Record<string, unknown>).systemPrompt).toBeUndefined();
        expect((item as Record<string, unknown>).apiKey).toBeUndefined();
      }
    });
  });

  describe("GET /orientation/metrics (RF-LLM-09/CA-02, RNF-LLM-10/CA-02)", () => {
    it("debe retornar métricas consolidadas sin exponer conversaciones privadas", async () => {
      const metrics = await controller.getMetrics();

      expect(metrics).toBeDefined();
      expect(typeof metrics.totalInteractions).toBe("number");
      expect(typeof metrics.averageLatencyMs).toBe("number");
      expect(metrics.outcomeCounts).toBeDefined();

      // Cero exposición de datos personales o consultas de estudiantes
      expect((metrics as any).userQuery).toBeUndefined();
      expect((metrics as any).conversations).toBeUndefined();
    });
  });

  describe("GET /orientation/notice (RF-LLM-01/CA-01, CA-02, CA-03)", () => {
    it("debe retornar el aviso versionado vigente de límites del copiloto", async () => {
      const notice = await controller.getNotice();

      expect(notice).toBeDefined();
      expect(notice.code).toBe("LLM_LIMITS");
      expect(notice.version).toBe("1.0");
      expect(notice.title).toContain("Límites del Copiloto");
      expect(notice.contentMarkdown).toBeTruthy();
      expect(notice.emergencyRoutes.length).toBeGreaterThan(0);
    });
  });

  describe("POST /orientation/tasks/:taskCode (RF-LLM-02/CA-02, HU-LLM-02/CA-02)", () => {
    it("debe procesar exitosamente una solicitud para una tarea autorizada", async () => {
      const response = await controller.handleTask("UNDERSTAND_ORIENTATION", {
        userQuery: "¿Cuál es el propósito del servicio de bienestar?",
      });

      expect(response).toBeDefined();
      expect(response.taskCode).toBe("UNDERSTAND_ORIENTATION");
      expect(response.promptVersion).toMatch(/^\d+\.\d+\.\d+$/);
      expect(response.disclaimer).toBeTruthy();
      expect(
        (response as Record<string, unknown>)._internalSystemPrompt,
      ).toBeUndefined();
    });

    it("debe rechazar con 400 BadRequestException si se usa el alias prohibido ASK_ABOUT_PROCESS", async () => {
      await expect(
        controller.handleTask("ASK_ABOUT_PROCESS", {
          userQuery: "Quiero saber cómo es el proceso",
        }),
      ).rejects.toThrow(BadRequestException);

      try {
        await controller.handleTask("ASK_ABOUT_PROCESS", {});
      } catch (err) {
        expect((err as BadRequestException).message).toContain(
          "ASK_ABOUT_PROCESS",
        );
        expect((err as BadRequestException).message).toContain(
          "KNOW_VISIT_PROCESS",
        );
      }
    });

    it("debe rechazar con 400 BadRequestException ante cualquier código desconocido de tarea", async () => {
      await expect(
        controller.handleTask("FREE_CHAT", {
          userQuery: "Hola quiero conversar libremente",
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("debe rechazar con 400 BadRequestException si la consulta excede los 500 caracteres", async () => {
      await expect(
        controller.handleTask("KNOW_VISIT_PROCESS", {
          userQuery: "a".repeat(501),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("debe rechazar con 400 BadRequestException ante inyección de datos clínicos o puntajes", async () => {
      await expect(
        controller.handleTask("PREPARE_VISIT", {
          userQuery: "Tengo un puntaje PHQ-9 de 20 y quiero una receta",
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
