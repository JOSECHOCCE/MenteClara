import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { Test } from "@nestjs/testing";
import { Logger, type INestApplication } from "@nestjs/common";
import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import type { Request, Response } from "express";
import { AuthController } from "../src/identity/auth.controller.js";
import {
  AccountStatus,
  UserRole,
  RateLimitBucket,
  hashIpAddress,
} from "@campusmente/contracts";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { IdentityService } from "../src/identity/identity.service.js";
import { SessionService } from "../src/identity/session.service.js";
import { GoogleOidcService } from "../src/identity/google-oidc.service.js";
import { RateLimiterService } from "../src/common/rate-limit/rate-limiter.service.js";

// Real Nest middleware/guards/cookies with mocked identity and persistence. No DB or Google network.
describe("Google HTTP contracts (mock-backed)", () => {
  let app: INestApplication;
  let limiter: RateLimiterService;
  const user = {
    id: "owner",
    email: "student@unsch.edu.pe",
    fullName: "Estudiante",
    status: AccountStatus.ACTIVE,
    roles: [UserRole.STUDENT],
  };
  const identity = {
    resolveGoogleIdentity: vi.fn(),
    confirmGoogleLink: vi.fn(),
  };
  const google = {
    capability: vi.fn(),
    startTransaction: vi.fn(),
    completeTransaction: vi.fn(),
    pendingLinkStatus: vi.fn(),
    frontendOrigin: () => "https://campus.example",
  };
  const session = { validateSession: vi.fn() };
  const claims = {
    provider: "GOOGLE",
    issuer: "https://accounts.google.com",
    subject: "private-subject",
    email: user.email,
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $connect: vi.fn(), $disconnect: vi.fn() })
      .overrideProvider(IdentityService)
      .useValue(identity)
      .overrideProvider(GoogleOidcService)
      .useValue(google)
      .overrideProvider(SessionService)
      .useValue(session)
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.use(express.json());
    await app.init();
    limiter = module.get(RateLimiterService);
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    for (const id of [
      user.id,
      hashIpAddress("::ffff:127.0.0.1"),
      hashIpAddress("127.0.0.1"),
    ])
      limiter.reset(RateLimitBucket.AUTH_LOGIN, id);
    google.capability.mockReturnValue({ available: true });
    google.startTransaction.mockResolvedValue({
      authorizationUrl:
        "https://accounts.google.com/o/oauth2/v2/auth?state=synthetic",
      cookieValue: "transaction-cookie",
      expiresAt: new Date(Date.now() + 300000),
    });
    google.completeTransaction.mockResolvedValue(claims);
    google.pendingLinkStatus.mockResolvedValue({
      available: true,
      needsLogin: false,
      ready: true,
    });
    identity.resolveGoogleIdentity.mockResolvedValue({
      kind: "session",
      sessionToken: "synthetic-session",
      user,
    });
    identity.confirmGoogleLink.mockResolvedValue({ success: true });
    session.validateSession.mockImplementation(async (token: string) =>
      token === "owner-session" ? user : null,
    );
  });
  const cookies = (response: { headers: Record<string, any> }): string[] =>
    response.headers["set-cookie"] || [];
  it("capability is public and no-store; missing config is unavailable and start sanitized 503", async () => {
    google.capability.mockReturnValue({ available: false });
    const capability = await request(app.getHttpServer())
      .get("/auth/google/capability")
      .expect(200);
    expect(capability.body).toEqual({ available: false });
    expect(capability.headers["cache-control"]).toContain("no-store");
    const start = await request(app.getHttpServer())
      .get("/auth/google/start")
      .expect(503);
    expect(google.startTransaction).not.toHaveBeenCalled();
    expect(JSON.stringify(start.body)).not.toContain("client_secret");
    expect(start.headers["cache-control"]).toContain("no-store");
  });
  it("production sets and clears temporary cookies with identical Secure/Lax/HttpOnly paths", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const controller = new AuthController(
        identity as unknown as IdentityService,
        google as unknown as GoogleOidcService,
      );
      const res = {
        cookie: vi.fn(),
        clearCookie: vi.fn(),
        redirect: vi.fn(),
        setHeader: vi.fn(),
      };
      await controller.googleStart(res as unknown as Response);
      const options = res.cookie.mock.calls[0]![2];
      expect(options).toMatchObject({
        secure: true,
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth/google/callback",
      });
      expect(options.maxAge).toBeLessThanOrEqual(300000);
      expect(options.maxAge).toBeGreaterThan(299000);
      await controller.googleCallback(
        {
          query: { state: "synthetic", code: "synthetic" },
          cookies: { cm_google_transaction: "transaction-cookie" },
          headers: {},
        } as unknown as Request,
        res as unknown as Response,
      );
      expect(res.clearCookie).toHaveBeenCalledWith("cm_google_transaction", {
        secure: true,
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth/google/callback",
      });
      expect(res.clearCookie).toHaveBeenCalledWith("cm_google_pending_link", {
        secure: true,
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth/google/link",
      });
      expect(res.cookie).toHaveBeenCalledWith(
        "cm_session",
        "synthetic-session",
        expect.objectContaining({ secure: true, sameSite: "strict" }),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("start redirects only to provider and uses scoped browser-visible temporary HttpOnly Lax cookie", async () => {
    const response = await request(app.getHttpServer())
      .get("/auth/google/start?returnTo=https://evil.example")
      .expect(302);
    expect(response.headers.location).toMatch(
      /^https:\/\/accounts.google.com\//,
    );
    expect(response.headers["cache-control"]).toContain("no-store");
    const cookie = cookies(response).find((c) =>
      c.startsWith("cm_google_transaction="),
    )!;
    expect(cookie).toContain("Path=/api/auth/google/callback");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toMatch(/Max-Age=29[89]|Max-Age=300/);
  });
  it.each([UserRole.STUDENT, UserRole.PSYCHOLOGIST, UserRole.ADMIN])(
    "callback preserves role %s, Strict session, fixed configured origin",
    async (role) => {
      identity.resolveGoogleIdentity.mockResolvedValue({
        kind: "session",
        sessionToken: "synthetic-session",
        user: { ...user, roles: [role] },
      });
      const response = await request(app.getHttpServer())
        .get(
          "/auth/google/callback?state=state&code=code&returnTo=https://evil.example",
        )
        .set("Host", "evil.example")
        .set("Cookie", "cm_google_transaction=transaction-cookie")
        .expect(302);
      expect(response.headers.location).toBe(
        `https://campus.example/dashboard/${role.toLowerCase()}`,
      );
      expect(response.headers["cache-control"]).toContain("no-store");
      expect(google.completeTransaction).toHaveBeenCalledWith({
        state: "state",
        code: "code",
        cookieValue: "transaction-cookie",
        error: undefined,
      });
      expect(
        cookies(response).find((c) => c.startsWith("cm_session=")),
      ).toContain("SameSite=Strict");
      const cleared = cookies(response).find((c) =>
        c.startsWith("cm_google_transaction="),
      )!;
      expect(cleared).toContain("Path=/api/auth/google/callback");
      expect(cleared).toContain("SameSite=Lax");
      expect(cleared).toContain("HttpOnly");
    },
  );
  it("callback provider/state failure clears temporary cookies and uses generic fixed login error", async () => {
    google.completeTransaction.mockRejectedValue(
      new Error("private provider secret"),
    );
    const response = await request(app.getHttpServer())
      .get("/auth/google/callback?state=wrong&code=private-code")
      .expect(302);
    expect(response.headers.location).toBe(
      "https://campus.example/login?google=error",
    );
    expect(response.headers["cache-control"]).toContain("no-store");
    expect(identity.resolveGoogleIdentity).not.toHaveBeenCalled();
    expect(cookies(response).some((c) => c.startsWith("cm_session="))).toBe(
      false,
    );
    expect(JSON.stringify(response.headers)).not.toContain(
      "private provider secret",
    );
  });
  it("callback guard errors never log code/state and use the fixed generic redirect", async () => {
    const logs = vi
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => {});
    try {
      const response = await request(app.getHttpServer())
        .get(
          "/auth/google/callback?code=private-provider-code&state=private-state",
        )
        .set("Content-Type", "multipart/form-data; boundary=synthetic")
        .expect(302);
      expect(response.headers.location).toBe(
        "https://campus.example/login?google=error",
      );
      expect(response.headers["cache-control"]).toContain("no-store");
      expect(JSON.stringify(logs.mock.calls)).not.toContain(
        "private-provider-code",
      );
      expect(JSON.stringify(logs.mock.calls)).not.toContain("private-state");
    } finally {
      logs.mockRestore();
    }
  });
  it("collision redirects link-required without identity secrets; pending cookie reaches both link endpoints", async () => {
    identity.resolveGoogleIdentity.mockResolvedValue({
      kind: "link-required",
      token: "pending-token",
      expiresAt: new Date(Date.now() + 300000),
    });
    const response = await request(app.getHttpServer())
      .get("/auth/google/callback?state=state&code=code")
      .expect(302);
    expect(response.headers.location).toBe(
      "https://campus.example/login?google=link-required",
    );
    expect(cookies(response).some((c) => c.startsWith("cm_session="))).toBe(
      false,
    );
    const cookie = cookies(response).find((c) =>
      c.startsWith("cm_google_pending_link="),
    )!;
    expect(cookie).toContain("Path=/api/auth/google/link");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(response.headers.location).not.toContain(claims.email);
    expect(response.headers.location).not.toContain("pending-token");
  });
  it("pending status is public, flags only and hydrated session is forwarded as owner", async () => {
    const response = await request(app.getHttpServer())
      .get("/auth/google/link/status")
      .set(
        "Cookie",
        "cm_google_pending_link=pending-token; cm_session=owner-session",
      )
      .expect(200);
    expect(response.body).toEqual({
      available: true,
      needsLogin: false,
      ready: true,
    });
    expect(google.pendingLinkStatus).toHaveBeenCalledWith(
      "pending-token",
      user,
    );
    expect(response.headers["cache-control"]).toContain("no-store");
  });
  it("confirm requires session plus CSRF and uses no client account ID", async () => {
    await request(app.getHttpServer())
      .post("/auth/google/link/confirm")
      .send({ password: "Password2026!" })
      .expect(401);
    await request(app.getHttpServer())
      .post("/auth/google/link/confirm")
      .set(
        "Cookie",
        "cm_session=owner-session; cm_google_pending_link=pending-token",
      )
      .send({ password: "Password2026!" })
      .expect(403);
    expect(identity.confirmGoogleLink).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .post("/auth/google/link/confirm")
      .set(
        "Cookie",
        `cm_session=owner-session; cm_google_pending_link=pending-token; cm_csrf=${"a".repeat(64)}`,
      )
      .set("x-csrf-token", "a".repeat(64))
      .send({ password: "Password2026!", userId: "attacker" })
      .expect(400);
    const response = await request(app.getHttpServer())
      .post("/auth/google/link/confirm")
      .set(
        "Cookie",
        `cm_session=owner-session; cm_google_pending_link=pending-token; cm_csrf=${"a".repeat(64)}`,
      )
      .set("x-csrf-token", "a".repeat(64))
      .send({ password: "Password2026!" })
      .expect(200);
    expect(identity.confirmGoogleLink).toHaveBeenCalledWith(
      user.id,
      "pending-token",
      "Password2026!",
    );
    expect(
      cookies(response).find((c) => c.startsWith("cm_google_pending_link=")),
    ).toContain("Path=/api/auth/google/link");
    expect(response.headers["cache-control"]).toContain("no-store");
  });
  it("inactive session denies confirm before domain service", async () => {
    session.validateSession.mockResolvedValue({
      ...user,
      status: AccountStatus.DEACTIVATED,
    });
    await request(app.getHttpServer())
      .post("/auth/google/link/confirm")
      .set("Cookie", "cm_session=owner-session")
      .send({ password: "Password2026!" })
      .expect(403);
    expect(identity.confirmGoogleLink).not.toHaveBeenCalled();
  });
  it("confirm limits password brute force to five attempts per fifteen minutes", async () => {
    for (let i = 0; i < 5; i++)
      await request(app.getHttpServer())
        .post("/auth/google/link/confirm")
        .set(
          "Cookie",
          `cm_session=owner-session; cm_google_pending_link=pending-token; cm_csrf=${"a".repeat(64)}`,
        )
        .set("x-csrf-token", "a".repeat(64))
        .send({ password: "Password2026!" })
        .expect(200);
    await request(app.getHttpServer())
      .post("/auth/google/link/confirm")
      .set(
        "Cookie",
        `cm_session=owner-session; cm_google_pending_link=pending-token; cm_csrf=${"a".repeat(64)}`,
      )
      .set("x-csrf-token", "a".repeat(64))
      .send({ password: "Password2026!" })
      .expect(429);
    expect(identity.confirmGoogleLink).toHaveBeenCalledTimes(5);
  });
});
