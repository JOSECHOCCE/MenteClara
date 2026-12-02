import { describe, it, expect, vi, beforeEach } from "vitest";
import { Reflector } from "@nestjs/core";
import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from "@nestjs/common";
import {
  ConsentCode,
  UserRole,
  AccountStatus,
  ApiErrorCode,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { ConsentGuard } from "./consent.guard.js";
import { ConsentService } from "../../../identity/consent.service.js";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator.js";
import { REQUIRE_CONSENT_KEY } from "../decorators/require-consent.decorator.js";

describe("ConsentGuard (CM-IDN-010 / RF-AUTH-06, RF-LLM-01, RNF-PRI-10, HU-AUTH-04)", () => {
  let reflector: Reflector;
  let consentService: ConsentService;
  let guard: ConsentGuard;

  const mockUser: AuthenticatedUser = {
    id: "user-test-uuid-001",
    email: "estudiante@unsch.edu.pe",
    roles: [UserRole.STUDENT],
    status: AccountStatus.ACTIVE,
  };

  beforeEach(() => {
    reflector = new Reflector();
    consentService = {
      getUserConsentSummary: vi.fn(),
    } as unknown as ConsentService;
    guard = new ConsentGuard(reflector, consentService);
  });

  function createMockExecutionContext(
    user?: AuthenticatedUser,
    metadata: { isPublic?: boolean; requiredConsents?: ConsentCode[] } = {},
  ): ExecutionContext {
    vi.spyOn(reflector, "getAllAndOverride").mockImplementation(
      (key: string) => {
        if (key === IS_PUBLIC_KEY) return metadata.isPublic;
        if (key === REQUIRE_CONSENT_KEY) return metadata.requiredConsents;
        return undefined;
      },
    );

    return {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  it("debe permitir acceso si la ruta es pública (@Public()), aun sin usuario ni consentimientos", async () => {
    const context = createMockExecutionContext(undefined, {
      isPublic: true,
      requiredConsents: [ConsentCode.GENERAL_PRIVACY],
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(consentService.getUserConsentSummary).not.toHaveBeenCalled();
  });

  it("debe permitir acceso si la ruta no exige ningún consentimiento (@RequireConsent no presente)", async () => {
    const context = createMockExecutionContext(mockUser, {
      requiredConsents: undefined,
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(consentService.getUserConsentSummary).not.toHaveBeenCalled();
  });

  it("debe lanzar UnauthorizedException si la ruta exige consentimiento pero no hay usuario autenticado", async () => {
    const context = createMockExecutionContext(undefined, {
      requiredConsents: [ConsentCode.GENERAL_PRIVACY],
    });

    await expect(guard.canActivate(context)).rejects.toThrowError(
      UnauthorizedException,
    );
  });

  it("debe permitir acceso si el usuario tiene aceptado el consentimiento requerido (GENERAL_PRIVACY)", async () => {
    const context = createMockExecutionContext(mockUser, {
      requiredConsents: [ConsentCode.GENERAL_PRIVACY],
    });

    vi.mocked(consentService.getUserConsentSummary).mockResolvedValue({
      generalAccepted: true,
      llmAccepted: false,
      qrSharingAccepted: false,
      consents: [
        {
          code: ConsentCode.GENERAL_PRIVACY,
          version: "1.0",
          title: "Privacidad",
          contentMarkdown: "...",
          requiredFor: ["EVALUATION"],
          accepted: true,
          acceptedAt: new Date(),
        },
      ],
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(consentService.getUserConsentSummary).toHaveBeenCalledWith(
      mockUser.id,
    );
  });

  it("debe lanzar HttpException con 422 CONSENT_REQUIRED si falta GENERAL_PRIVACY", async () => {
    const context = createMockExecutionContext(mockUser, {
      requiredConsents: [ConsentCode.GENERAL_PRIVACY],
    });

    vi.mocked(consentService.getUserConsentSummary).mockResolvedValue({
      generalAccepted: false,
      llmAccepted: false,
      qrSharingAccepted: false,
      consents: [
        {
          code: ConsentCode.GENERAL_PRIVACY,
          version: "1.0",
          title: "Privacidad",
          contentMarkdown: "...",
          requiredFor: ["EVALUATION"],
          accepted: false,
          acceptedAt: null,
        },
      ],
    });

    try {
      await guard.canActivate(context);
      expect.fail("Debería haber lanzado HttpException");
    } catch (error: any) {
      expect(error).toBeInstanceOf(HttpException);
      expect(error.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      const res = error.getResponse();
      expect(res.error.code).toBe(ApiErrorCode.CONSENT_REQUIRED);
      expect(res.data.requiredConsents).toEqual([ConsentCode.GENERAL_PRIVACY]);
    }
  });

  it("debe lanzar 422 indicando múltiples consentimientos faltantes si se requieren varios", async () => {
    const context = createMockExecutionContext(mockUser, {
      requiredConsents: [ConsentCode.GENERAL_PRIVACY, ConsentCode.LLM_LIMITS],
    });

    // Usuario solo aceptó GENERAL_PRIVACY, pero le falta LLM_LIMITS
    vi.mocked(consentService.getUserConsentSummary).mockResolvedValue({
      generalAccepted: true,
      llmAccepted: false,
      qrSharingAccepted: false,
      consents: [
        {
          code: ConsentCode.GENERAL_PRIVACY,
          version: "1.0",
          title: "Privacidad",
          contentMarkdown: "...",
          requiredFor: ["EVALUATION"],
          accepted: true,
          acceptedAt: new Date(),
        },
        {
          code: ConsentCode.LLM_LIMITS,
          version: "1.0",
          title: "Límites LLM",
          contentMarkdown: "...",
          requiredFor: ["LLM_ORIENTATION"],
          accepted: false,
          acceptedAt: null,
        },
      ],
    });

    try {
      await guard.canActivate(context);
      expect.fail("Debería haber lanzado HttpException");
    } catch (error: any) {
      expect(error).toBeInstanceOf(HttpException);
      expect(error.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      const res = error.getResponse();
      expect(res.error.code).toBe(ApiErrorCode.CONSENT_REQUIRED);
      expect(res.data.requiredConsents).toEqual([ConsentCode.LLM_LIMITS]);
    }
  });

  it("debe permitir acceso cuando todos los consentimientos requeridos están aceptados", async () => {
    const context = createMockExecutionContext(mockUser, {
      requiredConsents: [ConsentCode.GENERAL_PRIVACY, ConsentCode.QR_SHARING],
    });

    vi.mocked(consentService.getUserConsentSummary).mockResolvedValue({
      generalAccepted: true,
      llmAccepted: false,
      qrSharingAccepted: true,
      consents: [
        {
          code: ConsentCode.GENERAL_PRIVACY,
          version: "1.0",
          title: "Privacidad",
          contentMarkdown: "...",
          requiredFor: ["EVALUATION"],
          accepted: true,
          acceptedAt: new Date(),
        },
        {
          code: ConsentCode.QR_SHARING,
          version: "1.0",
          title: "QR Sharing",
          contentMarkdown: "...",
          requiredFor: ["QR_GENERATION"],
          accepted: true,
          acceptedAt: new Date(),
        },
      ],
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
  });
});
