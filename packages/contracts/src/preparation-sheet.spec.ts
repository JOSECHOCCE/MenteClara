import { describe, it, expect } from "vitest";
import {
  PreparationSheetSource,
  validatePreparationSheetInput,
  validatePreparationSheetRevision,
  assertPreparationSheetOwnership,
  assertPreparationSheetNotVisibleToProfessionalWithoutPass,
  assertDraftApplicationDoesNotAutoShare,
  sanitizePreparationSheetTexts,
} from "./preparation-sheet.js";
import { UserRole } from "./index.js";

describe("Contratos de Ficha Privada de Preparación (CM-FIC-001 / RF-QR-01, HU-QR-01, HU-QR-02, RNF-SEC-04)", () => {
  describe("Validación de Entradas y Límites de Seguridad (RF-QR-01/CA-01, DOC-22 §58)", () => {
    it("acepta una ficha válida con textos dentro del límite de 2000 caracteres y hasta 10 tópicos", () => {
      const input = {
        concerns: "Tengo problemas para conciliar el sueño antes de los exámenes.",
        questions: "¿Qué técnicas de relajación puedo aplicar durante el día?",
        goals: "Mejorar mi rendimiento académico y regular mis horarios.",
        selectedTopicIds: ["topic-ansiedad-1", "topic-estres-2"],
        source: PreparationSheetSource.MANUAL,
      };

      const result = validatePreparationSheetInput(input);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("rechaza campos de texto que superen los 2000 caracteres permitidos", () => {
      const oversizedInput = {
        concerns: "X".repeat(2001),
        questions: "Y".repeat(2001),
        goals: "Z".repeat(2001),
      };

      const result = validatePreparationSheetInput(oversizedInput);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
      expect(result.errors.some((e) => e.includes("concerns"))).toBe(true);
    });

    it("rechaza una selección de tópicos que exceda el límite máximo de 10 identificadores", () => {
      const tooManyTopics = {
        selectedTopicIds: Array.from({ length: 11 }, (_, i) => `topic-${i + 1}`),
      };

      const result = validatePreparationSheetInput(tooManyTopics);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes("máximo 10"))).toBe(true);
    });

    it("sanitiza neutralizando scripts o etiquetas HTML para prevenir ataques XSS", () => {
      const maliciousInput = {
        concerns: "<script>alert('xss')</script>Siento ansiedad",
        questions: "<img src=x onerror=alert(1)>¿Cómo manejarlo?",
        goals: "javascript:void(0)",
      };

      const sanitized = sanitizePreparationSheetTexts(maliciousInput);
      expect(sanitized.concerns).not.toContain("<script>");
      expect(sanitized.concerns).toContain("&lt;script&gt;");
      expect(sanitized.questions).not.toContain("<img");
      expect(sanitized.goals).toBe("[bloqueado]");
    });
  });

  describe("Control de Concurrencia Optimista (RF-QR-01/CA-02, S1)", () => {
    it("valida exitosamente cuando la revisión esperada coincide con la revisión actual", () => {
      const check = validatePreparationSheetRevision(2, 2);
      expect(check.match).toBe(true);
      expect(check.error).toBeUndefined();
    });

    it("detecta conflicto de concurrencia cuando la revisión esperada no coincide", () => {
      const check = validatePreparationSheetRevision(3, 2);
      expect(check.match).toBe(false);
      expect(check.error).toContain("Conflicto de concurrencia optimista");
    });
  });

  describe("Salvaguarda Anti-IDOR y Privacidad Clínica (RF-QR-01/CA-03, HU-QR-01/CA-02, RNF-SEC-04)", () => {
    it("permite el acceso exclusivamente al estudiante dueño de la ficha", () => {
      const ownerId = "student-a-uuid";
      expect(assertPreparationSheetOwnership(ownerId, ownerId)).toBe(true);
    });

    it("deniega el acceso con error Anti-IDOR cuando StudentB intenta acceder a la ficha de StudentA", () => {
      const ownerId = "student-a-uuid";
      const strangerId = "student-b-uuid";

      expect(() => assertPreparationSheetOwnership(ownerId, strangerId)).toThrowError(
        /OWNERSHIP_VIOLATION_IDOR/,
      );
    });

    it("prohíbe el acceso a profesionales y administradores si no existe un pase QR activo vinculado (RF-QR-01/CA-03)", () => {
      expect(() =>
        assertPreparationSheetNotVisibleToProfessionalWithoutPass(UserRole.PSYCHOLOGIST, false),
      ).toThrowError(/CLINICAL_PRIVACY_VIOLATION/);

      expect(() =>
        assertPreparationSheetNotVisibleToProfessionalWithoutPass(UserRole.ADMIN, false),
      ).toThrowError(/CLINICAL_PRIVACY_VIOLATION/);

      expect(
        assertPreparationSheetNotVisibleToProfessionalWithoutPass(UserRole.PSYCHOLOGIST, true),
      ).toBe(true);
    });
  });

  describe("Adopción de Borradores sin Compartición Automática (HU-QR-02/CA-01, CA-02)", () => {
    it("afirma que aplicar un borrador del copiloto mantiene la ficha como privada sin compartir automáticamente", () => {
      expect(assertDraftApplicationDoesNotAutoShare(PreparationSheetSource.LLM_DRAFT)).toBe(true);
      expect(assertDraftApplicationDoesNotAutoShare(PreparationSheetSource.MIXED)).toBe(true);
      expect(assertDraftApplicationDoesNotAutoShare(PreparationSheetSource.MANUAL)).toBe(true);
    });
  });
});
