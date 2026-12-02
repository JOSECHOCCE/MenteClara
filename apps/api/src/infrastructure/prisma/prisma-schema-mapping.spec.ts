import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";

describe("Prisma Session physical mapping", () => {
  it("maps tokenHash to sessions.token_hash in the generated client", () => {
    const session = Prisma.dmmf.datamodel.models.find(
      (model) => model.name === "Session",
    );
    const tokenHash = session?.fields.find(
      (field) => field.name === "tokenHash",
    );

    expect(session?.dbName).toBe("sessions");
    expect(tokenHash?.dbName).toBe("token_hash");
    expect(tokenHash?.isUnique).toBe(true);
    expect(session?.fields.some((field) => field.name === "token_hash")).toBe(
      false,
    );
  });

  it("mapea ContentChunk y EmbeddingJob a content_chunks y embedding_jobs con dedupKey único", () => {
    const chunk = Prisma.dmmf.datamodel.models.find(
      (model) => model.name === "ContentChunk",
    );
    const job = Prisma.dmmf.datamodel.models.find(
      (model) => model.name === "EmbeddingJob",
    );

    expect(chunk?.dbName).toBe("content_chunks");
    expect(job?.dbName).toBe("embedding_jobs");

    const chunkDedup = chunk?.fields.find((f) => f.name === "dedupKey");
    const jobDedup = job?.fields.find((f) => f.name === "dedupKey");

    expect(chunkDedup?.dbName).toBe("dedup_key");
    expect(chunkDedup?.isUnique).toBe(true);

    expect(jobDedup?.dbName).toBe("dedup_key");
    expect(jobDedup?.isUnique).toBe(true);
  });

  it("mapea CopilotAuditLog a copilot_audit_logs sin FK obligatoria de usuario ni campos de texto conversacional (S10, RNF-LLM-10)", () => {
    const copilotAudit = Prisma.dmmf.datamodel.models.find(
      (model) => model.name === "CopilotAuditLog",
    );

    expect(copilotAudit).toBeDefined();
    expect(copilotAudit?.dbName).toBe("copilot_audit_logs");

    const actorIdField = copilotAudit?.fields.find((f) => f.name === "actorId");
    expect(actorIdField?.dbName).toBe("actor_id");
    expect(actorIdField?.isRequired).toBe(false);
    expect(actorIdField?.relationName).toBeUndefined(); // Sin FK a tabla User

    const latencyField = copilotAudit?.fields.find(
      (f) => f.name === "latencyMs",
    );
    expect(latencyField?.dbName).toBe("latency_ms");

    const filterResultField = copilotAudit?.fields.find(
      (f) => f.name === "filterResult",
    );
    expect(filterResultField?.dbName).toBe("filter_result");

    // Prohibición terminante de columnas para texto completo de preguntas/respuestas
    const forbiddenColumns = [
      "userQuery",
      "userInput",
      "prompt",
      "completion",
      "output",
      "response",
      "content",
      "fullText",
    ];
    for (const col of forbiddenColumns) {
      expect(copilotAudit?.fields.some((f) => f.name === col)).toBe(false);
    }
  });

  it("mapea UsageMetricEvent a usage_metric_events con eventId único y sin columnas de texto clínico ni PII (CM-ADM-001 / S1 / RF-ADMIN-03)", () => {
    const metricModel = Prisma.dmmf.datamodel.models.find(
      (model) => model.name === "UsageMetricEvent",
    );

    expect(metricModel).toBeDefined();
    expect(metricModel?.dbName).toBe("usage_metric_events");

    const eventIdField = metricModel?.fields.find((f) => f.name === "eventId");
    expect(eventIdField?.dbName).toBe("event_id");
    expect(eventIdField?.isUnique).toBe(true);

    const eventCodeField = metricModel?.fields.find(
      (f) => f.name === "eventCode",
    );
    expect(eventCodeField?.dbName).toBe("event_code");

    const moduleField = metricModel?.fields.find((f) => f.name === "module");
    expect(moduleField).toBeDefined();

    const actorHashField = metricModel?.fields.find(
      (f) => f.name === "actorHash",
    );
    expect(actorHashField?.dbName).toBe("actor_hash");
    expect(actorHashField?.relationName).toBeUndefined(); // Sin FK que enlace o fuerce reidentificación

    // Prohibición terminante de campos de texto clínico, PII, respuestas y puntajes
    const forbiddenFields = [
      "userId",
      "studentName",
      "email",
      "concerns",
      "questions",
      "goals",
      "clinicalNotes",
      "diagnosis",
      "answers",
      "scores",
      "score",
      "freeText",
    ];
    for (const forbidden of forbiddenFields) {
      expect(metricModel?.fields.some((f) => f.name === forbidden)).toBe(false);
    }
  });
});
