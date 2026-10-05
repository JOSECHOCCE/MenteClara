import { describe, it, expect } from "vitest";
import {
  UserRole,
  AccountStatus,
  InstrumentCode,
  OrientationLevel,
  CopilotTaskCode,
  QrPassStatus,
  QrShareableField,
  SYNTHETIC_SEED_TAG,
  SeedModuleId,
} from "./index.js";

describe("@campusmente/contracts - Contratos de Dominio Puros", () => {
  it("debe contener los roles de usuario esperados para el sistema", () => {
    expect(UserRole.STUDENT).toBe("STUDENT");
    expect(UserRole.PSYCHOLOGIST).toBe("PSYCHOLOGIST");
    expect(UserRole.ADMIN).toBe("ADMIN");
    expect(UserRole.CLINICAL_REVIEWER).toBe("CLINICAL_REVIEWER");
  });

  it("debe contener los estados de cuenta y del pase QR", () => {
    expect(AccountStatus.ACTIVE).toBe("ACTIVE");
    expect(AccountStatus.PENDING_VERIFICATION).toBe("PENDING_VERIFICATION");
    expect(QrPassStatus.ACTIVE).toBe("ACTIVE");
    expect(QrPassStatus.REVOKED).toBe("REVOKED");
    expect(QrPassStatus.EXPIRED).toBe("EXPIRED");
  });

  it("debe contener los instrumentos psicométricos autorizados", () => {
    expect(InstrumentCode.PHQ9).toBe("PHQ9");
    expect(InstrumentCode.GAD7).toBe("GAD7");
  });

  it("debe contener los niveles de orientación definidos en la especificación", () => {
    expect(OrientationLevel.MINIMAL).toBe("MINIMAL");
    expect(OrientationLevel.MILD).toBe("MILD");
    expect(OrientationLevel.MODERATE).toBe("MODERATE");
    expect(OrientationLevel.HIGH).toBe("HIGH");
    expect(OrientationLevel.CRITICAL).toBe("CRITICAL");
  });

  it("debe contener los seis únicos códigos autorizados para el copiloto LLM", () => {
    const copilotCodes = Object.values(CopilotTaskCode);
    expect(copilotCodes).toHaveLength(6);
    expect(copilotCodes).toContain("UNDERSTAND_ORIENTATION");
    expect(copilotCodes).toContain("KNOW_VISIT_PROCESS");
    expect(copilotCodes).toContain("PREPARE_VISIT");
    expect(copilotCodes).toContain("ORGANIZE_QUESTIONS");
    expect(copilotCodes).toContain("EXPLORE_RESOURCE");
    expect(copilotCodes).toContain("GUIDED_BASIC_EXERCISE");
  });

  it("debe definir los campos autorizados para compartir en el pase QR", () => {
    const fields = Object.values(QrShareableField);
    expect(fields).toContain("ORIENTATION_LEVEL");
    expect(fields).toContain("SELECTED_TOPICS");
    expect(fields).toContain("CONCERNS");
    expect(fields).toContain("QUESTIONS");
    expect(fields).toContain("GOALS");
  });

  it("debe definir el marcador explícito para datos sintéticos y los módulos de seed", () => {
    expect(SYNTHETIC_SEED_TAG).toBe("DEMO_SYNTHETIC_UNSCH_2026");
    const moduleIds = Object.values(SeedModuleId);
    expect(moduleIds).toContain(SeedModuleId.F0_FOUNDATIONS);
    expect(moduleIds).toContain(SeedModuleId.F1_IDENTITY);
    expect(moduleIds).toContain(SeedModuleId.F2_EVALUATIONS);
  });
});
