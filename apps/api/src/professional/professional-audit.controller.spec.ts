import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
  type MinimizedQrPassAuditDto,
} from "@campusmente/contracts";
import { ProfessionalAuditController } from "./professional-audit.controller";

describe("ProfessionalAuditController (CM-PSY-004 / S3 / RF-PSY-05/CA-02)", () => {
  let controller: ProfessionalAuditController;
  let mockService: any;

  const mockAdmin: AuthenticatedUser = {
    id: "admin-1111-1111-1111-111111111111",
    email: "admin@unsch.edu.pe",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
    status: AccountStatus.ACTIVE,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockService = {
      getQrPassAuditLogs: vi.fn(),
    };

    controller = new ProfessionalAuditController(mockService);
  });

  it("GET /admin/audit/qr-passes delega en getQrPassAuditLogs pasando el usuario admin y el límite", async () => {
    const mockLogs: MinimizedQrPassAuditDto[] = [
      {
        id: "evt-1",
        action: "QR_PASS_CONSULTED",
        entityType: "QrPass",
        entityId: "pass-1",
        actorId: "prof-1",
        actorRole: "PSYCHOLOGIST",
        outcome: "SUCCESS",
        category: "SUCCESS",
        createdAt: new Date(),
      },
    ];

    mockService.getQrPassAuditLogs.mockResolvedValue(mockLogs);

    const result = await controller.getQrPassAuditLogs(mockAdmin, "25");

    expect(mockService.getQrPassAuditLogs).toHaveBeenCalledWith(mockAdmin, {
      limit: 25,
    });
    expect(result).toEqual(mockLogs);
  });
});
