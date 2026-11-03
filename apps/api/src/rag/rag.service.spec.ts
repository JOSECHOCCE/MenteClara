import { describe, it, expect, beforeEach, vi } from "vitest";
import { RagService } from "./rag.service";
import {
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import {
  EmbeddingDimensionMismatchError,
  EmbeddingPayloadProhibitedError,
} from "@campusmente/contracts";

describe("RagService — Modelado de Chunks e Indexación Reintentable (CM-RAG-002 / S2)", () => {
  let service: RagService;
  let mockPrisma: any;

  // Almacenamiento en memoria para simular el comportamiento transaccional de Prisma
  let jobsTable: Map<string, any>;
  let chunksTable: Map<string, any>;
  let versionsTable: Map<string, any>;

  beforeEach(() => {
    jobsTable = new Map();
    chunksTable = new Map();
    versionsTable = new Map();

    mockPrisma = {
      embeddingJob: {
        findFirst: vi.fn(async ({ where }: any) => {
          for (const job of jobsTable.values()) {
            if (
              job.dedupKey === where.dedupKey &&
              where.status?.in?.includes(job.status)
            ) {
              return job;
            }
          }
          return null;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          const job = jobsTable.get(where.id);
          if (!job) return null;
          const version = versionsTable.get(job.contentVersionId);
          return { ...job, version };
        }),
        create: vi.fn(async ({ data }: any) => {
          const id = data.id || `job-${Date.now()}-${Math.random()}`;
          const newJob = { id, ...data };
          jobsTable.set(id, newJob);
          return newJob;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const existing = jobsTable.get(where.id);
          if (!existing) throw new Error("Job not found");
          const updated = { ...existing, ...data };
          jobsTable.set(where.id, updated);
          return updated;
        }),
      },
      contentChunk: {
        updateMany: vi.fn(async ({ where, data }: any) => {
          let count = 0;
          for (const [key, chunk] of chunksTable.entries()) {
            if (
              chunk.contentVersionId === where.contentVersionId &&
              (!where.modelId || chunk.modelId === where.modelId) &&
              (!where.status || chunk.status === where.status)
            ) {
              chunksTable.set(key, { ...chunk, ...data });
              count++;
            }
          }
          return { count };
        }),
        upsert: vi.fn(async ({ where, update, create }: any) => {
          const existing = chunksTable.get(where.dedupKey);
          if (existing) {
            const updated = { ...existing, ...update };
            chunksTable.set(where.dedupKey, updated);
            return updated;
          } else {
            const id = create.id || `chunk-${Date.now()}-${Math.random()}`;
            const newChunk = { id, ...create };
            chunksTable.set(where.dedupKey, newChunk);
            return newChunk;
          }
        }),
        findMany: vi.fn(async ({ where }: any) => {
          const results = [];
          for (const chunk of chunksTable.values()) {
            if (
              (!where.status || chunk.status === where.status) &&
              (!where.modelId || chunk.modelId === where.modelId) &&
              (!where.dimension || chunk.dimension === where.dimension)
            ) {
              const version = versionsTable.get(chunk.contentVersionId);
              if (version) {
                results.push({ ...chunk, version });
              }
            }
          }
          return results;
        }),
      },
      $transaction: vi.fn(async (callback: any) => {
        return callback(mockPrisma);
      }),
    };

    service = new RagService(mockPrisma);
  });

  describe("Encolado de jobs e idempotencia (enqueueJob)", () => {
    it("debe crear un nuevo job de indexación con su dedupKey correspondiente", async () => {
      const job = await service.enqueueJob({
        contentVersionId: "ver-001",
        jobType: "INDEX",
        modelId: "text-embedding-004",
        dimension: 768,
      });

      expect(job).toBeDefined();
      expect(job.dedupKey).toBe("ver-001:INDEX:text-embedding-004");
      expect(job.status).toBe("PENDING");
      expect(job.retries).toBe(0);
    });

    it("debe reutilizar el job existente si ya se encuentra PENDING (deduplicación)", async () => {
      const job1 = await service.enqueueJob({
        contentVersionId: "ver-001",
        jobType: "INDEX",
      });

      const job2 = await service.enqueueJob({
        contentVersionId: "ver-001",
        jobType: "INDEX",
      });

      expect(job1.id).toBe(job2.id);
      expect(jobsTable.size).toBe(1);
    });

    it("debe rechazar dimensiones incompatibles con el modelo al encolar", async () => {
      await expect(
        service.enqueueJob({
          contentVersionId: "ver-001",
          jobType: "INDEX",
          modelId: "text-embedding-004",
          dimension: 1536, // Incompatible
        }),
      ).rejects.toThrow(EmbeddingDimensionMismatchError);
    });
  });

  describe("Indexación de contenido y prevención de duplicados (processIndexJob)", () => {
    beforeEach(() => {
      // Registrar versión publicada válida
      versionsTable.set("ver-pub-01", {
        id: "ver-pub-01",
        contentResourceId: "res-001",
        title: "Técnicas de estudio y relajación",
        bodyMarkdown:
          "Primer párrafo sobre planificación semanal.\n\nSegundo párrafo sobre respiración diafragmática 4-7-8.",
        status: "PUBLISHED",
        validFrom: new Date("2026-10-01Z"),
        validTo: null,
        archivedAt: null,
        resource: { category: "STRESS" },
      });
    });

    it("procesa un job dividiendo el texto en fragmentos y generando embeddings", async () => {
      const job = await service.enqueueJob({
        contentVersionId: "ver-pub-01",
        jobType: "INDEX",
      });

      const result = await service.processIndexJob(job.id);
      expect(result.chunksIndexed).toBeGreaterThanOrEqual(1);

      const updatedJob = jobsTable.get(job.id);
      expect(updatedJob.status).toBe("COMPLETED");
      expect(updatedJob.completedAt).toBeDefined();
      expect(chunksTable.size).toBe(result.chunksIndexed);
    });

    it("garantiza que crash / retry no duplica chunks (idempotencia estricta)", async () => {
      const job = await service.enqueueJob({
        contentVersionId: "ver-pub-01",
        jobType: "INDEX",
      });

      // Ejecución 1
      const res1 = await service.processIndexJob(job.id);
      const chunkCountAfterFirst = chunksTable.size;

      // Simular reejecución / reintento tras crash o actualización
      const res2 = await service.processIndexJob(job.id);
      const chunkCountAfterSecond = chunksTable.size;

      expect(res1.chunksIndexed).toBe(res2.chunksIndexed);
      // El total de registros en la tabla no debe duplicarse
      expect(chunkCountAfterSecond).toBe(chunkCountAfterFirst);
    });

    it("prohíbe indexar versiones en borrador (DRAFT) o archivadas (ARCHIVED)", async () => {
      versionsTable.set("ver-draft-01", {
        id: "ver-draft-01",
        contentResourceId: "res-002",
        title: "Borrador sin aprobación",
        bodyMarkdown: "Texto en borrador",
        status: "DRAFT",
        resource: { category: "ANXIETY" },
      });

      const job = await service.enqueueJob({
        contentVersionId: "ver-draft-01",
        jobType: "INDEX",
      });

      await expect(service.processIndexJob(job.id)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("prohíbe terminantemente indexar textos que contengan puntajes clínicos (PHQ-9/GAD-7)", async () => {
      versionsTable.set("ver-clinical-leak", {
        id: "ver-clinical-leak",
        contentResourceId: "res-003",
        title: "Fuga de puntaje clínico",
        bodyMarkdown: "El alumno presenta PHQ-9 puntaje 19 severo.",
        status: "PUBLISHED",
        resource: { category: "DEPRESSION_INFO" },
      });

      const job = await service.enqueueJob({
        contentVersionId: "ver-clinical-leak",
        jobType: "INDEX",
      });

      await expect(service.processIndexJob(job.id)).rejects.toThrow(
        EmbeddingPayloadProhibitedError,
      );
    });
  });

  describe("Control de reintentos y fallos (handleJobFailure)", () => {
    it("incrementa reintentos y mantiene estado PENDING si no se supera maxRetries", async () => {
      const job = await service.enqueueJob({
        contentVersionId: "ver-001",
        jobType: "INDEX",
      });

      const updated = await service.handleJobFailure(job.id, new Error("Fallo de red"));
      expect(updated?.retries).toBe(1);
      expect(updated?.status).toBe("PENDING");
      expect(updated?.errorMessage).toBe("Fallo de red");
    });

    it("marca el job como FAILED cuando se alcanza el límite máximo de reintentos (maxRetries=3)", async () => {
      const job = await service.enqueueJob({
        contentVersionId: "ver-001",
        jobType: "INDEX",
      });

      await service.handleJobFailure(job.id, new Error("Fallo 1"));
      await service.handleJobFailure(job.id, new Error("Fallo 2"));
      const finalJob = await service.handleJobFailure(job.id, new Error("Fallo fatal 3"));

      expect(finalJob?.retries).toBe(3);
      expect(finalJob?.status).toBe("FAILED");
      expect(finalJob?.errorMessage).toBe("Fallo fatal 3");
    });
  });

  describe("Archivado de fragmentos (processArchiveJob)", () => {
    it("actualiza todos los fragmentos activos de la versión a estado ARCHIVED", async () => {
      chunksTable.set("chunk-1", {
        id: "chunk-1",
        contentVersionId: "ver-arch-01",
        status: "ACTIVE",
      });
      chunksTable.set("chunk-2", {
        id: "chunk-2",
        contentVersionId: "ver-arch-01",
        status: "ACTIVE",
      });

      const job = await service.enqueueJob({
        contentVersionId: "ver-arch-01",
        jobType: "ARCHIVE",
      });

      const result = await service.processArchiveJob(job.id);
      expect(result.chunksArchived).toBe(2);

      expect(chunksTable.get("chunk-1").status).toBe("ARCHIVED");
      expect(chunksTable.get("chunk-2").status).toBe("ARCHIVED");
      expect(jobsTable.get(job.id).status).toBe("COMPLETED");
    });
  });

  describe("Recuperación de chunks y regla de atraso (getActivePublishedChunks)", () => {
    it("excluye fragmentos de versiones archivadas aunque el chunk físico siga marcado ACTIVE (atraso de índice)", async () => {
      // Versión archivada
      versionsTable.set("ver-archived", {
        id: "ver-archived",
        status: "ARCHIVED",
        archivedAt: new Date("2026-11-01Z"),
        resource: { category: "STRESS" },
      });

      // Versión publicada activa
      versionsTable.set("ver-active", {
        id: "ver-active",
        status: "PUBLISHED",
        archivedAt: null,
        validFrom: new Date("2026-10-01Z"),
        validTo: null,
        resource: { category: "STRESS" },
      });

      // Chunk cuyo job de archivado aún no corrió (índice atrasado: status sigue ACTIVE)
      chunksTable.set("delayed-chunk", {
        id: "delayed-chunk",
        contentVersionId: "ver-archived",
        modelId: "text-embedding-004",
        dimension: 768,
        status: "ACTIVE",
        text: "Contenido retirado que no debe servirse",
      });

      // Chunk legítimo
      chunksTable.set("valid-chunk", {
        id: "valid-chunk",
        contentVersionId: "ver-active",
        modelId: "text-embedding-004",
        dimension: 768,
        status: "ACTIVE",
        text: "Contenido activo legítimo",
      });

      const activeChunks = await service.getActivePublishedChunks({
        modelId: "text-embedding-004",
        dimension: 768,
      });

      // Debe retornar únicamente el chunk de la versión activa; el atrasado queda estrictamente excluido
      expect(activeChunks).toHaveLength(1);
      expect(activeChunks[0].id).toBe("valid-chunk");
    });

    it("prohíbe mezclar modelos de embeddings en la consulta", async () => {
      await expect(
        service.getActivePublishedChunks({
          modelId: "text-embedding-004",
          dimension: 1536, // dimensión incompatible
        }),
      ).rejects.toThrow(EmbeddingDimensionMismatchError);
    });
  });
});

