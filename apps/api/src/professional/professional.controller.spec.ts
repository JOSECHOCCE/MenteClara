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
});
