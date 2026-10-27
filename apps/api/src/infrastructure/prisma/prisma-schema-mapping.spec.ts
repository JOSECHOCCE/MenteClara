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
});
