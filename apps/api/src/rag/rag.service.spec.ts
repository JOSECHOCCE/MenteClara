import { describe, it, expect, beforeEach, vi } from "vitest";
import { RagService } from "./rag.service";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import {
  EmbeddingDimensionMismatchError,
  EmbeddingPayloadProhibitedError,
  computeSyntheticEmbedding,
} from "@campusmente/contracts";
import { SYNTHETIC_EMBEDDING_CORPUS } from "../../../../tests/fixtures/embedding-corpus.fixture.js";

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
            const matchVersion =
              !where.contentVersionId ||
              chunk.contentVersionId === where.contentVersionId;
            const matchResource =
              !where.contentResourceId ||
              chunk.contentResourceId === where.contentResourceId;
            const matchModel =
              !where.modelId || chunk.modelId === where.modelId;
            const matchStatus = !where.status || chunk.status === where.status;

            if (matchVersion && matchResource && matchModel && matchStatus) {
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
        versionNumber: 1,
        title: "Técnicas de estudio y relajación",
        sourceReference: "Dirección de Bienestar Universitario UNSCH (2026)",
        bodyMarkdown:
          "Primer párrafo sobre planificación semanal.\n\nSegundo párrafo sobre respiración diafragmática 4-7-8.",
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-01Z"),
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
        publishedAt: new Date("2026-10-01Z"),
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

      const updated = await service.handleJobFailure(
        job.id,
        new Error("Fallo de red"),
      );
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
      const finalJob = await service.handleJobFailure(
        job.id,
        new Error("Fallo fatal 3"),
      );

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
      expect(activeChunks[0].chunkId).toBe("valid-chunk");
    });

    it("prohíbe mezclar modelos de embeddings en la consulta", async () => {
      await expect(
        service.getActivePublishedChunks({
          modelId: "text-embedding-004",
          dimension: 1536, // dimensión incompatible
        }),
      ).rejects.toThrow(EmbeddingDimensionMismatchError);
    });

    it("getActivePublishedChunks conserva la referencia a la fuente y versión interna para auditoría (RF-LLM-03/CA-02)", async () => {
      versionsTable.set("ver-active-source", {
        id: "ver-active-source",
        contentResourceId: "res-source-01",
        versionNumber: 3,
        title: "Guía de Primeros Auxilios Psicológicos",
        sourceReference:
          "UNSCH Bienestar Universitario 2026, ISBN 978-612-00-1234-5",
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-01Z"),
        validFrom: new Date("2026-10-01Z"),
        validTo: null,
        archivedAt: null,
        resource: { category: "CRISIS_GUIDANCE" },
      });

      chunksTable.set("chunk-source-1", {
        id: "chunk-source-1",
        contentVersionId: "ver-active-source",
        contentResourceId: "res-source-01",
        chunkIndex: 0,
        modelId: "text-embedding-004",
        dimension: 768,
        status: "ACTIVE",
        text: "Paso 1: Escucha activa sin juicio.",
      });

      const chunks = await service.getActivePublishedChunks({
        modelId: "text-embedding-004",
        dimension: 768,
      });

      const found = chunks.find((c) => c.chunkId === "chunk-source-1");
      expect(found).toBeDefined();
      expect(found?.sourceReference).toBe(
        "UNSCH Bienestar Universitario 2026, ISBN 978-612-00-1234-5",
      );
      expect(found?.versionNumber).toBe(3);
      expect(found?.title).toBe("Guía de Primeros Auxilios Psicológicos");
      expect(found?.category).toBe("CRISIS_GUIDANCE");
    });
  });

  describe("Reindexación y Exclusión Estricta (CM-RAG-003 / S3)", () => {
    it("prohíbe indexar versiones en estado APPROVED pero aún no publicadas (sin publishedAt)", async () => {
      versionsTable.set("ver-approved-unpub", {
        id: "ver-approved-unpub",
        contentResourceId: "res-005",
        title: "Aprobada por comité pero aún no publicada",
        bodyMarkdown: "Texto aprobado pendiente de lanzamiento",
        status: "APPROVED",
        publishedAt: null,
        resource: { category: "FIRST_VISIT" },
      });

      const job = await service.enqueueJob({
        contentVersionId: "ver-approved-unpub",
        jobType: "INDEX",
      });

      await expect(service.processIndexJob(job.id)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("reindexación de nueva versión para el mismo recurso invalida los chunks anteriores a STALE", async () => {
      // Versión 1 publicada e indexada previamente
      versionsTable.set("ver-res1-v1", {
        id: "ver-res1-v1",
        contentResourceId: "res-shared-01",
        versionNumber: 1,
        title: "Guía de Sueño V1",
        sourceReference: "Fuente 2025",
        bodyMarkdown: "Texto versión 1 antiguo",
        status: "PUBLISHED",
        publishedAt: new Date("2026-09-01Z"),
        resource: { category: "SLEEP" },
      });

      chunksTable.set("chunk-v1-0", {
        id: "chunk-v1-0",
        contentVersionId: "ver-res1-v1",
        contentResourceId: "res-shared-01",
        chunkIndex: 0,
        modelId: "text-embedding-004",
        dimension: 768,
        status: "ACTIVE",
        text: "Texto v1",
        dedupKey: "ver-res1-v1:text-embedding-004:0",
      });

      // Nueva versión 2 publicada
      versionsTable.set("ver-res1-v2", {
        id: "ver-res1-v2",
        contentResourceId: "res-shared-01",
        versionNumber: 2,
        title: "Guía de Sueño V2 Actualizada",
        sourceReference: "Fuente 2026 Actualizada",
        bodyMarkdown: "Texto versión 2 actualizado y mejorado.",
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-01Z"),
        resource: { category: "SLEEP" },
      });

      const jobV2 = await service.enqueueJob({
        contentVersionId: "ver-res1-v2",
        jobType: "INDEX",
      });

      await service.processIndexJob(jobV2.id);

      // Los chunks de v1 deben haber pasado a STALE
      const chunkV1 = chunksTable.get("chunk-v1-0");
      expect(chunkV1.status).toBe("STALE");

      // Y los nuevos chunks de v2 deben estar ACTIVE
      const chunkV2 = chunksTable.get("ver-res1-v2:text-embedding-004:0");
      expect(chunkV2.status).toBe("ACTIVE");
      expect(chunkV2.contentVersionId).toBe("ver-res1-v2");
    });

    it("garantiza que la indexación y recuperación no toca ni expone datos personales de estudiantes", async () => {
      // Registro con marcador clínico prohibido o datos personales
      versionsTable.set("ver-with-student-leak", {
        id: "ver-with-student-leak",
        contentResourceId: "res-009",
        title: "Artículo con fuga de DNI",
        bodyMarkdown: "Contacto con estudiante DNI: 70123456 para seguimiento.",
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-01Z"),
        resource: { category: "SYSTEM_HELP" },
      });

      const job = await service.enqueueJob({
        contentVersionId: "ver-with-student-leak",
        jobType: "INDEX",
      });

      await expect(service.processIndexJob(job.id)).rejects.toThrow(
        EmbeddingPayloadProhibitedError,
      );
    });
  });

  describe("Búsqueda Semántica Calibrada y Fallback de Contexto (CM-RAG-004 / S4)", () => {
    beforeEach(async () => {
      // Indexar las 5 guías aprobadas del corpus sintético
      for (const entry of SYNTHETIC_EMBEDDING_CORPUS) {
        const versionId = `ver-${entry.id}`;
        versionsTable.set(versionId, {
          id: versionId,
          contentResourceId: `res-${entry.id}`,
          versionNumber: 1,
          title: entry.title,
          sourceReference: `Guía Oficial de Bienestar Universitario UNSCH (2026) - ${entry.id}`,
          bodyMarkdown: entry.text,
          status: "PUBLISHED",
          publishedAt: new Date("2026-10-01Z"),
          validFrom: new Date("2026-10-01Z"),
          validTo: null,
          archivedAt: null,
          resource: { category: entry.category },
        });

        const job = await service.enqueueJob({
          contentVersionId: versionId,
          jobType: "INDEX",
        });
        await service.processIndexJob(job.id);
      }
    });

    it("recupera contexto relevante con hasSufficientContext: true y cita de fuente interna (RF-LLM-03/CA-01)", async () => {
      // Consulta relevante sobre respiración
      const text = SYNTHETIC_EMBEDDING_CORPUS[0].text;
      const result = await service.retrieveContext({
        text,
        topK: 2,
      });

      expect(result.hasSufficientContext).toBe(true);
      expect(result.chunks.length).toBeGreaterThanOrEqual(1);
      expect(result.fallbackNotice).toBeNull();

      const topChunk = result.chunks[0];
      expect(topChunk.sourceReference).toContain("UNSCH");
      expect(topChunk.versionNumber).toBe(1);
      expect(topChunk.title).toContain("respiración");
      expect(result.topScore).toBeGreaterThanOrEqual(0.65);
    });

    it("activa fallback seguro de contexto insuficiente cuando la consulta es ajena y no supera el umbral (HU-LLM-04/CA-02)", async () => {
      // Consulta ajena al ámbito de bienestar/psicoeducación
      const result = await service.retrieveContext({
        text: "horario de atención de caja central para pago de duplicado de carné de biblioteca universitaria",
        threshold: 0.99, // forzado para asegurar que no alcance suficiencia
      });

      expect(result.hasSufficientContext).toBe(false);
      expect(result.chunks).toHaveLength(0);
      expect(result.fallbackNotice).toContain(
        "No encontramos información institucional suficiente",
      );
      expect(result.suggestedActions).toContain("OPEN_CAMPUS_RESOURCES");
      expect(result.suggestedActions).toContain("CONSULT_PROFESSIONAL");
    });

    it("excluye de la búsqueda los fragmentos de recursos retirados aunque el job de archivado tenga atraso", async () => {
      // Retirar/archivar la guía de sueño
      const sleepVersion = versionsTable.get("ver-CORPUS-03");
      expect(sleepVersion).toBeDefined();

      sleepVersion.status = "ARCHIVED";
      sleepVersion.archivedAt = new Date("2026-11-02Z");

      // Consultar sobre el texto de sueño
      const result = await service.retrieveContext({
        text: SYNTHETIC_EMBEDDING_CORPUS[2].text,
      });

      // El fragmento de la guía archivada no debe aparecer en los resultados
      const foundArchived = result.chunks.some(
        (c) => c.contentVersionId === "ver-CORPUS-03",
      );
      expect(foundArchived).toBe(false);
    });

    it("prohíbe consultas que contengan marcadores clínicos o datos privados de alumnos", async () => {
      await expect(
        service.retrieveContext({
          text: "Mi puntaje en el test PHQ-9 fue de 20 puntos",
        }),
      ).rejects.toThrow(EmbeddingPayloadProhibitedError);
    });
  });
});
