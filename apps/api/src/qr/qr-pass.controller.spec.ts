import { describe, it, expect, beforeEach, vi } from "vitest";
import { QrPassController } from "./qr-pass.controller";
import {
  QrShareableField,
  QrPassStatus,
  AuthenticatedUser,
  assertNoStoreHeaders,
} from "@campusmente/contracts";

describe("QrPassController (CM-QRP-002 / S3)", () => {
  let controller: QrPassController;
  let mockService: any;

  const mockUser: AuthenticatedUser = {
    id: "11111111-1111-1111-1111-111111111111",
    email: "estudiante@unsch.edu.pe",
    role: "STUDENT" as any,
    status: "ACTIVE" as any,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockService = {
      generatePreviewFromSources: vi.fn(),
      getPreview: vi.fn(),
      getPass: vi.fn(),
      confirmPass: vi.fn(),
    };

    controller = new QrPassController(mockService);
  });

  it("POST /qr-passes/previews delega en generatePreviewFromSources con el usuario autenticado", async () => {
    const input = {
      selectedFields: [QrShareableField.GOALS],
      preparationSheetId: "22222222-2222-2222-2222-222222222222",
      consentVersion: "1.0",
    };

    const mockResponse = {
      id: "preview-123",
      userId: mockUser.id,
      selectedFields: [QrShareableField.GOALS],
      projection: { goals: "Mi objetivo" },
      policyNotice: { expiryMinutes: 10, validityDays: 7 },
    };

    mockService.generatePreviewFromSources.mockResolvedValue(mockResponse);

    const result = await controller.createPreview(mockUser, input as any);

    expect(mockService.generatePreviewFromSources).toHaveBeenCalledWith(
      mockUser.id,
      input,
    );
    expect(result).toEqual(mockResponse);
  });

  it("GET /qr-passes/previews/:id delega en getPreview con id y usuario autenticado", async () => {
    const previewId = "preview-123";
    const mockPreview = { id: previewId, userId: mockUser.id };
    mockService.getPreview.mockResolvedValue(mockPreview);

    const result = await controller.getPreview(mockUser, previewId);

    expect(mockService.getPreview).toHaveBeenCalledWith(mockUser.id, previewId);
    expect(result).toEqual(mockPreview);
  });

  it("GET /qr-passes/:id delega en getPass con id y usuario autenticado", async () => {
    const passId = "pass-456";
    const mockPass = {
      id: passId,
      userId: mockUser.id,
      status: QrPassStatus.ACTIVE,
    };
    mockService.getPass.mockResolvedValue(mockPass);

    const result = await controller.getPass(mockUser, passId);

    expect(mockService.getPass).toHaveBeenCalledWith(mockUser.id, passId);
    expect(result).toEqual(mockPass);
  });

  it("POST /qr-passes delega en confirmPass con previewId, confirmed y usuario autenticado (CM-QRP-004)", async () => {
    const input = {
      previewId: "preview-123",
      confirmed: true as const,
    };

    const mockResponse = {
      id: "pass-456",
      userId: mockUser.id,
      previewId: "preview-123",
      status: QrPassStatus.ACTIVE,
      qrToken: "opaque-token-123",
    };

    mockService.confirmPass.mockResolvedValue(mockResponse);

    const result = await controller.confirmPass(mockUser, input);

    expect(mockService.confirmPass).toHaveBeenCalledWith(mockUser.id, input);
    expect(result).toEqual(mockResponse);
  });

  it("POST /qr-passes/:id/revoke delega en revokePass con id, body de confirmación y usuario autenticado (CM-QRP-007 / S7)", async () => {
    const passId = "pass-456";
    const input = { confirmed: true as const, reason: "Ya no es necesario" };
    const mockRevokeResponse = {
      id: passId,
      status: QrPassStatus.REVOKED,
      revokedAt: new Date(),
      previousStatus: QrPassStatus.ACTIVE,
      message: "Pase QR revocado exitosamente.",
    };

    mockService.revokePass = vi.fn().mockResolvedValue(mockRevokeResponse);

    const result = await controller.revokePass(mockUser, passId, input);

    expect(mockService.revokePass).toHaveBeenCalledWith(
      mockUser.id,
      passId,
      input,
    );
    expect(result).toEqual(mockRevokeResponse);
  });

  it("GET /qr-passes/mine delega en listPasses con usuario autenticado y paginación (CM-QRP-008 / S8)", async () => {
    const mockListResponse = {
      data: [
        {
          id: "pass-123",
          status: QrPassStatus.ACTIVE,
          createdAt: new Date(),
          sharedFieldCount: 2,
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    };

    mockService.listPasses = vi.fn().mockResolvedValue(mockListResponse);

    const result = await controller.listPasses(mockUser, {
      page: 1,
      pageSize: 20,
    } as any);

    expect(mockService.listPasses).toHaveBeenCalledWith(mockUser.id, {
      page: 1,
      pageSize: 20,
    });
    expect(result).toEqual(mockListResponse);
  });

  it("GET /qr-passes/:id/image delega en getPassQrImage y fija cabeceras de no almacenamiento (CM-QRP-009 / S9)", async () => {
    const passId = "pass-789";
    const fakePngBuffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    mockService.getPassQrImage = vi.fn().mockResolvedValue(fakePngBuffer);

    const capturedHeaders: Record<string, string> = {};
    const mockRes: any = {
      setHeader: vi.fn((key: string, value: string) => {
        capturedHeaders[key] = value;
      }),
    };

    const result = await controller.getPassImage(mockUser, passId, mockRes);

    expect(mockService.getPassQrImage).toHaveBeenCalledWith(
      mockUser.id,
      passId,
    );
    expect(mockRes.setHeader).toHaveBeenCalledWith("Content-Type", "image/png");
    expect(mockRes.setHeader).toHaveBeenCalledWith(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private",
    );
    expect(mockRes.setHeader).toHaveBeenCalledWith("Pragma", "no-cache");
    expect(mockRes.setHeader).toHaveBeenCalledWith("Expires", "0");

    // S9: Cache-Control no-store comprobado con validador formal de contratos
    expect(() => assertNoStoreHeaders(capturedHeaders)).not.toThrow();

    expect(result).toBeDefined();
  });
});
