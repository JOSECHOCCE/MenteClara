import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  CrisisContactChannel,
  CrisisProtocolStatus,
  CANONICAL_EMERGENCY_CONTACTS,
} from "@campusmente/contracts";
import {
  createCrisisProtocolDtoSchema,
  createCrisisProtocolVersionDtoSchema,
  emergencyContactDtoSchema,
} from "../src/crisis/dto/crisis.dto.js";

describe("Modelo y Contratos de Protocolos de Crisis (CM-CRI-001 / RF-CRISIS-04, RF-CRISIS-07)", () => {
  describe("Mapeo Físico en Prisma DMMF (DOC-09 / DOC-22 §6)", () => {
    it("mapea el modelo CrisisProtocol a la tabla crisis_protocols", () => {
      const model = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "CrisisProtocol",
      );
      expect(model).toBeDefined();
      expect(model?.dbName).toBe("crisis_protocols");

      const code = model?.fields.find((f) => f.name === "code");
      expect(code).toBeDefined();
      expect(code?.isUnique).toBe(true);

      const versionsRel = model?.fields.find((f) => f.name === "versions");
      expect(versionsRel).toBeDefined();
      expect(versionsRel?.type).toBe("CrisisProtocolVersion");
    });

    it("mapea el modelo CrisisProtocolVersion a la tabla crisis_protocol_versions con índices y constraints", () => {
      const model = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "CrisisProtocolVersion",
      );
      expect(model).toBeDefined();
      expect(model?.dbName).toBe("crisis_protocol_versions");

      const generalGuidance = model?.fields.find(
        (f) => f.name === "generalGuidance",
      );
      expect(generalGuidance?.dbName).toBe("general_guidance");

      const immediateSteps = model?.fields.find(
        (f) => f.name === "immediateSteps",
      );
      expect(immediateSteps?.type).toBe("Json");

      const sourceRef = model?.fields.find((f) => f.name === "sourceReference");
      expect(sourceRef?.dbName).toBe("source_reference");
      expect(sourceRef?.isRequired).toBe(true); // RF-CRISIS-07/CA-02

      const status = model?.fields.find((f) => f.name === "status");
      expect(status?.default).toBe("DRAFT");

      const uniqueIdx = model?.uniqueIndexes.find(
        (idx) =>
          idx.fields.includes("protocolId") &&
          idx.fields.includes("versionNumber"),
      );
      expect(uniqueIdx).toBeDefined();
    });

    it("mapea el modelo EmergencyContact a la tabla emergency_contacts con fuente obligatoria", () => {
      const model = Prisma.dmmf.datamodel.models.find(
        (m) => m.name === "EmergencyContact",
      );
      expect(model).toBeDefined();
      expect(model?.dbName).toBe("emergency_contacts");

      const source = model?.fields.find((f) => f.name === "source");
      expect(source).toBeDefined();
      expect(source?.isRequired).toBe(true); // RF-CRISIS-07/CA-02

      const phone = model?.fields.find((f) => f.name === "phone");
      expect(phone?.isRequired).toBe(true);

      const channelType = model?.fields.find((f) => f.name === "channelType");
      expect(channelType?.dbName).toBe("channel_type");
    });

    it("mapea las relaciones inversas en el modelo User", () => {
      const user = Prisma.dmmf.datamodel.models.find((m) => m.name === "User");
      expect(user).toBeDefined();

      const createdProtocols = user?.fields.find(
        (f) => f.name === "createdCrisisProtocolVersions",
      );
      expect(createdProtocols).toBeDefined();

      const approvedProtocols = user?.fields.find(
        (f) => f.name === "approvedCrisisProtocolVersions",
      );
      expect(approvedProtocols).toBeDefined();

      const validatedContacts = user?.fields.find(
        (f) => f.name === "validatedEmergencyContacts",
      );
      expect(validatedContacts).toBeDefined();
    });
  });

  describe("Validación de DTOs con Zod", () => {
    it("valida exitosamente un DTO de creación de contacto de emergencia", () => {
      const parsed = emergencyContactDtoSchema.safeParse({
        name: "Línea 113 Salud",
        phone: "113",
        secondaryPhone: "Opción 5",
        channelType: CrisisContactChannel.NATIONAL_HOTLINE,
        availability: "24h",
        free: true,
        source: "MINSA 2026",
        isDemo: false,
      });
      expect(parsed.success).toBe(true);
    });

    it("rechaza DTO de contacto sin fuente institucional obligatoria (RF-CRISIS-07/CA-02)", () => {
      const parsed = emergencyContactDtoSchema.safeParse({
        name: "Línea Test",
        phone: "113",
        channelType: CrisisContactChannel.NATIONAL_HOTLINE,
        availability: "24h",
        source: "",
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.errors[0]?.message).toContain(
          "fuente institucional",
        );
      }
    });

    it("valida DTO de creación de protocolo con pasos inmediatos y contactos", () => {
      const parsed = createCrisisProtocolDtoSchema.safeParse({
        code: "UNSCH_CRISIS_V1",
        title: "Protocolo Institucional de Crisis",
        generalGuidance: "Orientación inmediata y contención segura.",
        immediateSteps: [
          "1. Respira hondo y busca un lugar seguro.",
          "2. Llama a la Línea 113 opción 5.",
        ],
        sourceReference: "Bienestar Universitario UNSCH / MINSA 2026",
        isDemo: false,
        contacts: [
          {
            name: "Línea 113",
            phone: "113",
            channelType: CrisisContactChannel.NATIONAL_HOTLINE,
            availability: "24h",
            source: "MINSA",
          },
        ],
      });
      expect(parsed.success).toBe(true);
    });

    it("rechaza creación de protocolo sin pasos inmediatos", () => {
      const parsed = createCrisisProtocolDtoSchema.safeParse({
        code: "UNSCH_CRISIS_V1",
        title: "Protocolo",
        generalGuidance: "Orientación...",
        immediateSteps: [],
        sourceReference: "MINSA",
      });
      expect(parsed.success).toBe(false);
    });
  });
});
