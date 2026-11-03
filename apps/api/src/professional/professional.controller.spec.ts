import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { ProfessionalController } from "./professional.controller";

describe("ProfessionalController (CM-PSY-001 / S1)", () => {
  let controller: ProfessionalController;
  let mockService: any;

  const mockPsychologist: AuthenticatedUser = {
    id: "prof-1111-1111-1111-111111111111",
    email: "psicologo@unsch.edu.pe",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
    status: AccountStatus.ACTIVE,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockService = {
      getProfile: vi.fn(),
      checkAccess: vi.fn(),
      consultPass: vi.fn(),
      markAttended: vi.fn(),
    };

    controller = new ProfessionalController(mockService);
  });

  it("GET /professional/profile delega en getProfile pasando el usuario autenticado", async () => {
    const mockProfile = {
      id: mockPsychologist.id,
      email: mockPsychologist.email,
      fullName: "Lic. Psicólogo",
      roles: [UserRole.PSYCHOLOGIST],
      status: AccountStatus.ACTIVE,
      authorizedAt: new Date(),
    };

    mockService.getProfile.mockResolvedValue(mockProfile);

    const result = await controller.getProfile(mockPsychologist);

    expect(mockService.getProfile).toHaveBeenCalledWith(mockPsychologist);
    expect(result).toEqual(mockProfile);
  });

  it("GET /professional/status delega en checkAccess pasando el usuario autenticado", async () => {
    const mockStatus = {
      authorized: true,
      role: UserRole.PSYCHOLOGIST,
      status: AccountStatus.ACTIVE,
    };

    mockService.checkAccess.mockResolvedValue(mockStatus);

    const result = await controller.checkAccess(mockPsychologist);

    expect(mockService.checkAccess).toHaveBeenCalledWith(mockPsychologist);
    expect(result).toEqual(mockStatus);
  });

  it("POST /professional/qr-passes/consult delega en consultPass con el id del psicólogo y el DTO (CM-PSY-003 / S2)", async () => {
    const consultDto = { token: "sample-opaque-token-12345678" };
    const mockConsultResponse = {
      passId: "pass-123",
      status: "CONSULTED" as any,
      consultedAt: new Date(),
      attendedAt: null,
      projection: {},
      sharedFields: [],
      warningNotice: "Aviso confidencial",
    };

    mockService.consultPass.mockResolvedValue(mockConsultResponse);

    const result = await controller.consultQrPass(mockPsychologist, consultDto);

    expect(mockService.consultPass).toHaveBeenCalledWith(
      mockPsychologist.id,
      consultDto,
    );
    expect(result).toEqual(mockConsultResponse);
  });

  it("POST /professional/qr-passes/:id/attend delega en markAttended con el id del psicólogo, id del pase y body (CM-PSY-005 / S4)", async () => {
    const passId = "pass-1234-5678-9012-345678901234";
    const attendDto = { confirmed: true };
    const mockAttendResponse = {
      passId,
      status: "CONSULTED" as any,
      consultedAt: new Date("2026-11-03T11:00:00.000Z"),
      attendedAt: new Date("2026-11-03T11:30:00.000Z"),
      warningNotice: "Aviso confidencial",
    };

    mockService.markAttended.mockResolvedValue(mockAttendResponse);

    const result = await controller.markAttended(
      mockPsychologist,
      passId,
      attendDto,
    );

    expect(mockService.markAttended).toHaveBeenCalledWith(
      mockPsychologist.id,
      passId,
      attendDto,
    );
    expect(result).toEqual(mockAttendResponse);
  });
});

