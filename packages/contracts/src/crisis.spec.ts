import { describe, it, expect } from "vitest";
import {
  CrisisContactChannel,
  CrisisProtocolStatus,
  CANONICAL_CRISIS_DISCLAIMER,
  CANONICAL_EMERGENCY_CONTACTS,
  validateEmergencyContact,
  validateCrisisProtocolForPublishing,
  EmergencyContact,
  CrisisProtocolVersionDefinition,
  STATIC_HARD_FALLBACK_CRISIS_GUIDANCE,
  CANONICAL_SAFE_RETURN_RESOURCES,
  CrisisTriggerSource,
  CrisisEventStatus,
  validateCrisisEventPayload,
} from "./crisis.js";

describe("Contratos de Protocolo de Crisis y Contactos de Emergencia (CM-CRI-001 / RF-CRISIS-04, RF-CRISIS-07)", () => {
  describe("Constantes y Descargos Canónicos", () => {
    it("posee el descargo canónico formal conforme a la Ley N° 30947", () => {
      expect(CANONICAL_CRISIS_DISCLAIMER).toContain("Ley N° 30947");
      expect(CANONICAL_CRISIS_DISCLAIMER).toContain(
        "no es un servicio de emergencias",
      );
    });

    it("provee contactos oficiales peruanos con fuentes institucionales y números reales (RF-CRISIS-04/CA-01)", () => {
      expect(CANONICAL_EMERGENCY_CONTACTS.length).toBeGreaterThanOrEqual(4);

      const minsa = CANONICAL_EMERGENCY_CONTACTS.find(
        (c) => c.channelType === CrisisContactChannel.NATIONAL_HOTLINE,
      );
      expect(minsa).toBeDefined();
      expect(minsa?.phone).toBe("113");
      expect(minsa?.source).toContain("Ministerio de Salud");
      expect(minsa?.free).toBe(true);
      expect(minsa?.isDemo).toBe(false);

      const unsch = CANONICAL_EMERGENCY_CONTACTS.find(
        (c) => c.channelType === CrisisContactChannel.CAMPUS_WELLBEING,
      );
      expect(unsch).toBeDefined();
      expect(unsch?.name).toContain("Bienestar Universitario UNSCH");
      expect(unsch?.source).toContain("UNSCH");

      const samu = CANONICAL_EMERGENCY_CONTACTS.find(
        (c) => c.channelType === CrisisContactChannel.AMBULANCE,
      );
      expect(samu).toBeDefined();
      expect(samu?.phone).toBe("106");

      const pnp = CANONICAL_EMERGENCY_CONTACTS.find(
        (c) => c.channelType === CrisisContactChannel.POLICE,
      );
      expect(pnp).toBeDefined();
      expect(pnp?.phone).toBe("105");
    });

    it("todos los contactos canónicos superan la validación estricta de contactos", () => {
      for (const contact of CANONICAL_EMERGENCY_CONTACTS) {
        const val = validateEmergencyContact(contact);
        expect(val.valid).toBe(true);
        expect(val.errors).toHaveLength(0);
      }
    });
  });

  describe("Validador de Contacto de Emergencia (validateEmergencyContact)", () => {
    it("falla si el nombre está vacío", () => {
      const val = validateEmergencyContact({
        phone: "113",
        source: "MINSA",
        isDemo: true,
      });
      expect(val.valid).toBe(false);
      expect(val.errors).toContain("El nombre del contacto es obligatorio.");
    });

    it("falla si el teléfono está vacío o es un número inventado insignificante (RF-CRISIS-04/CA-01)", () => {
      const valEmpty = validateEmergencyContact({
        name: "Línea Test",
        phone: "   ",
        source: "Fuente Test",
        isDemo: true,
      });
      expect(valEmpty.valid).toBe(false);
      expect(valEmpty.errors).toContain(
        "El número de teléfono es obligatorio.",
      );

      const valShort = validateEmergencyContact({
        name: "Línea Test",
        phone: "12",
        source: "Fuente Test",
        isDemo: true,
      });
      expect(valShort.valid).toBe(false);
      expect(valShort.errors).toContain(
        "El número de teléfono no es válido o es demasiado corto.",
      );
    });

    it("exige fuente institucional/bibliográfica obligatoria (RF-CRISIS-07/CA-02)", () => {
      const val = validateEmergencyContact({
        name: "Línea Test",
        phone: "113",
        source: "",
        isDemo: true,
      });
      expect(val.valid).toBe(false);
      expect(val.errors).toContain(
        "La fuente bibliográfica o institucional del contacto es obligatoria.",
      );
    });

    it("exige fecha de validación profesional para contactos operativos no demo (RF-CRISIS-04/CA-02)", () => {
      const val = validateEmergencyContact({
        name: "Línea Test",
        phone: "113",
        source: "MINSA",
        isDemo: false,
        validatedAt: undefined,
      });
      expect(val.valid).toBe(false);
      expect(val.errors).toContain(
        "Los contactos operativos de producción requieren fecha de validación profesional.",
      );
    });

    it("acepta contacto demo con fuente aunque no tenga validación formal previa (RF-CRISIS-04/CA-03)", () => {
      const val = validateEmergencyContact({
        name: "Línea Demo de Prueba",
        phone: "0800-00000",
        source: "Directorio Simulado Demo 2026",
        isDemo: true,
        channelType: CrisisContactChannel.COMMUNITY_CENTER,
        availability: "24h",
        free: true,
        priorityOrder: 1,
        isActive: true,
      });
      expect(val.valid).toBe(true);
      expect(val.errors).toHaveLength(0);
    });
  });

  describe("Validador de Publicación de Protocolo (validateCrisisProtocolForPublishing)", () => {
    const validContact: EmergencyContact = {
      name: "Línea 113 MINSA",
      phone: "113",
      source: "MINSA 2026",
      isDemo: false,
      validatedAt: "2026-01-01T00:00:00.000Z",
      channelType: CrisisContactChannel.NATIONAL_HOTLINE,
      availability: "24h",
      free: true,
      priorityOrder: 1,
      isActive: true,
    };

    it("impide publicar un protocolo en estado DRAFT sin revisión previa (RF-CRISIS-07/CA-01)", () => {
      const version: Partial<CrisisProtocolVersionDefinition> = {
        status: CrisisProtocolStatus.DRAFT,
        title: "Protocolo de Emergencia",
        generalGuidance: "Orientación inmediata...",
        immediateSteps: ["Paso 1"],
        sourceReference: "MINSA / UNSCH",
        contacts: [validContact],
      };
      const val = validateCrisisProtocolForPublishing(version);
      expect(val.valid).toBe(false);
      expect(val.errors).toContain(
        "Un protocolo en estado de borrador (DRAFT) no puede publicarse sin revisión previa.",
      );
    });

    it("falla si faltan campos esenciales (título, guía, pasos, fuente)", () => {
      const version: Partial<CrisisProtocolVersionDefinition> = {
        status: CrisisProtocolStatus.APPROVED,
        title: "",
        generalGuidance: "",
        immediateSteps: [],
        sourceReference: "",
        contacts: [validContact],
      };
      const val = validateCrisisProtocolForPublishing(version);
      expect(val.valid).toBe(false);
      expect(val.errors).toContain("El título del protocolo es obligatorio.");
      expect(val.errors).toContain(
        "La guía de orientación general inmediata es obligatoria.",
      );
      expect(val.errors).toContain(
        "El protocolo debe contener al menos un paso secuencial inmediato.",
      );
      expect(val.errors).toContain(
        "La referencia o fuente institucional del protocolo es obligatoria.",
      );
    });

    it("falla si no se incluye ningún contacto de emergencia", () => {
      const version: Partial<CrisisProtocolVersionDefinition> = {
        status: CrisisProtocolStatus.APPROVED,
        title: "Protocolo de Crisis",
        generalGuidance: "Orientación...",
        immediateSteps: ["Respira y busca ayuda"],
        sourceReference: "MINSA 2026",
        contacts: [],
      };
      const val = validateCrisisProtocolForPublishing(version);
      expect(val.valid).toBe(false);
      expect(val.errors).toContain(
        "El protocolo debe incluir al menos un contacto de auxilio de emergencia.",
      );
    });

    it("valida exitosamente un protocolo completo y aprobado con contactos válidos", () => {
      const version: Partial<CrisisProtocolVersionDefinition> = {
        status: CrisisProtocolStatus.APPROVED,
        title: "Protocolo Institucional de Crisis y Seguridad Inmediata",
        generalGuidance: "Tu bienestar es nuestra prioridad. No estás solo.",
        immediateSteps: [
          "1. Respira profundo y ponte en un lugar seguro.",
          "2. Llama a la Línea 113 opción 5 de salud mental.",
          "3. Acude a la Dirección de Bienestar Universitario.",
        ],
        sourceReference: "Lineamientos de Salud Mental UNSCH / MINSA 2026",
        contacts: [validContact],
      };
      const val = validateCrisisProtocolForPublishing(version);
      expect(val.valid).toBe(true);
      expect(val.errors).toHaveLength(0);
    });
  });

  describe("Fallback Estático Incondicional y Recursos Seguros (CM-CRI-003 / RF-CRISIS-03, RNF-DISP-01)", () => {
    it("provee un fallback estático a prueba de caídas de red o base de datos (RNF-DISP-01/CA-01)", () => {
      expect(STATIC_HARD_FALLBACK_CRISIS_GUIDANCE).toBeDefined();
      expect(STATIC_HARD_FALLBACK_CRISIS_GUIDANCE.fallbackMode).toBe(
        "HARD_STATIC_FALLBACK",
      );
      expect(
        STATIC_HARD_FALLBACK_CRISIS_GUIDANCE.contacts.length,
      ).toBeGreaterThanOrEqual(4);
    });

    it("no afirma diagnósticos clínicos patologizantes en el fallback (RF-CRISIS-03/CA-01)", () => {
      const text = `${STATIC_HARD_FALLBACK_CRISIS_GUIDANCE.title} ${STATIC_HARD_FALLBACK_CRISIS_GUIDANCE.generalGuidance}`;
      expect(text).not.toMatch(
        /\b(usted padece|diagnóstico de|trastorno depresivo mayor|patología mental)\b/i,
      );
      expect(text).toContain("no realiza diagnósticos clínicos");
    });

    it("evita consejos improvisados y provee pasos estructurados inmutables (RF-CRISIS-03/CA-02)", () => {
      expect(
        STATIC_HARD_FALLBACK_CRISIS_GUIDANCE.immediateSteps.length,
      ).toBeGreaterThanOrEqual(3);
      expect(STATIC_HARD_FALLBACK_CRISIS_GUIDANCE.immediateSteps[0]).toContain(
        "Mantente a salvo",
      );
      expect(
        STATIC_HARD_FALLBACK_CRISIS_GUIDANCE.immediateSteps.some((s) =>
          s.includes("113"),
        ),
      ).toBe(true);
    });

    it("incorpora rutas y recursos seguros de retorno para el estudiante (RF-CRISIS-03/CA-03)", () => {
      expect(
        STATIC_HARD_FALLBACK_CRISIS_GUIDANCE.safeResources.length,
      ).toBeGreaterThanOrEqual(2);
      expect(
        CANONICAL_SAFE_RETURN_RESOURCES.some(
          (r) => r.route === "/content/library",
        ),
      ).toBe(true);
      expect(
        CANONICAL_SAFE_RETURN_RESOURCES.some((r) =>
          r.route.includes("wellbeing"),
        ),
      ).toBe(true);
    });
  });

  describe("Registro Mínimo de Eventos de Crisis y Acknowledgement (CM-CRI-004 / RF-CRISIS-06, HU-CRISIS-04)", () => {
    it("valida payload mínimo correcto con fecha, tipo de regla y protocolo sin contenido innecesario (RF-CRISIS-06/CA-01)", () => {
      const val = validateCrisisEventPayload({
        triggerSource: CrisisTriggerSource.STRUCTURED_PHQ9_ITEM9,
        ruleCode: "PHQ9_ITEM9_CRITICAL",
        protocolCode: "UNSCH_EMERGENCY_2026",
        protocolVersion: 1,
      });

      expect(val.valid).toBe(true);
      expect(val.errors).toHaveLength(0);
    });

    it("falla si faltan campos técnicos esenciales", () => {
      const val = validateCrisisEventPayload({
        triggerSource: undefined,
        ruleCode: "",
        protocolCode: "",
        protocolVersion: 0,
      });

      expect(val.valid).toBe(false);
      expect(val.errors).toContain(
        "La fuente de activación (triggerSource) es obligatoria y debe ser un valor válido.",
      );
      expect(val.errors).toContain(
        "El código de regla (ruleCode) es obligatorio.",
      );
      expect(val.errors).toContain(
        "El código de protocolo (protocolCode) es obligatorio.",
      );
      expect(val.errors).toContain(
        "La versión de protocolo (protocolVersion) debe ser un entero positivo.",
      );
    });

    it("rechaza estrictamente payloads que intenten almacenar narrativa o texto libre sensible (RF-CRISIS-06/CA-01, RNF-PRI-04)", () => {
      const payloadWithNarrative = {
        triggerSource: CrisisTriggerSource.FREE_TEXT_INTERCEPTION,
        ruleCode: "TEXT_CRITICAL_LEXICON",
        protocolCode: "HARD_STATIC_EMERGENCY_FALLBACK",
        protocolVersion: 1,
        narrative: "El usuario escribió que no quiere seguir viviendo...",
        freeText: "texto sensible",
      };

      const val = validateCrisisEventPayload(payloadWithNarrative as any);
      expect(val.valid).toBe(false);
      expect(val.errors).toContain(
        "El campo 'narrative' está prohibido por política de minimización de datos (RF-CRISIS-06).",
      );
      expect(val.errors).toContain(
        "El campo 'freeText' está prohibido por política de minimización de datos (RF-CRISIS-06).",
      );
    });

    it("define estados técnicos diferenciados distinguiendo activación de confirmación (DEC-P02)", () => {
      expect(CrisisEventStatus.TRIGGERED).toBe("TRIGGERED");
      expect(CrisisEventStatus.ACKNOWLEDGED).toBe("ACKNOWLEDGED");
      expect(CrisisEventStatus.SAFE_RESOURCE_ROUTED).toBe(
        "SAFE_RESOURCE_ROUTED",
      );
    });
  });
});
