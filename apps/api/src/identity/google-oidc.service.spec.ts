import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { Logger } from "@nestjs/common";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTPayload,
} from "jose";
import {
  GoogleOidcService,
  type GoogleOidcOptions,
} from "./google-oidc.service.js";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  AccountStatus,
  UserRole,
  buildGoogleTransactionCookieOptions,
} from "@campusmente/contracts";

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const config = {
  clientId: "fixture-client",
  clientSecret: "fixture-secret",
  redirectUri: "http://localhost:3000/api/auth/google/callback",
};
const now = new Date("2026-10-09T18:00:00Z");
let keys: Awaited<ReturnType<typeof generateKeyPair>>;
let otherKeys: Awaited<ReturnType<typeof generateKeyPair>>;
let jwks: ReturnType<typeof createLocalJWKSet>;
let row: Record<string, any> | undefined;
let pending: Record<string, any> | undefined;
const matches = (
  record: Record<string, any> | undefined,
  where: Record<string, any>,
) =>
  !!record &&
  Object.entries(where).every(([key, value]) => {
    if (value && typeof value === "object" && "gt" in value)
      return record[key] > value.gt;
    return record[key] === value;
  });
const db = {
  googleOidcTransaction: {
    create: vi.fn(async ({ data }) => {
      row = { id: "transaction-id", consumedAt: null, ...data };
      return row;
    }),
    findUnique: vi.fn(async ({ where }) => (matches(row, where) ? row : null)),
    updateMany: vi.fn(async ({ where, data }) => {
      if (!matches(row, where)) return { count: 0 };
      Object.assign(row!, data);
      return { count: 1 };
    }),
  },
  googlePendingLink: {
    create: vi.fn(async ({ data }) => {
      pending = { id: "pending-id", consumedAt: null, ...data };
      return pending;
    }),
    findUnique: vi.fn(async ({ where }) =>
      matches(pending, where) ? pending : null,
    ),
    updateMany: vi.fn(async ({ where, data }) => {
      if (!matches(pending, where)) return { count: 0 };
      Object.assign(pending!, data);
      return { count: 1 };
    }),
  },
};
let fetchToken: ReturnType<typeof vi.fn>;
let options: GoogleOidcOptions;
let service: GoogleOidcService;

beforeAll(async () => {
  keys = await generateKeyPair("RS256");
  otherKeys = await generateKeyPair("RS256");
  jwks = createLocalJWKSet({
    keys: [
      { ...(await exportJWK(keys.publicKey)), kid: "fixture", alg: "RS256" },
    ],
  });
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Logger.prototype, "warn").mockImplementation(() => {});
  row = undefined;
  pending = undefined;
  fetchToken = vi.fn();
  options = {
    config,
    keySet: jwks,
    fetch: fetchToken,
    now: () => now,
    timeoutMs: 150,
  };
  service = new GoogleOidcService(db as unknown as PrismaService, options);
});

async function fixture(
  nonce: string,
  overrides: JWTPayload = {},
  invalidSignature = false,
) {
  const issuedAt = Math.floor(now.getTime() / 1000);
  return new SignJWT({
    iss: "https://accounts.google.com",
    aud: config.clientId,
    sub: "google-subject",
    iat: issuedAt,
    exp: issuedAt + 120,
    nonce,
    email: "student@unsch.edu.pe",
    email_verified: true,
    ...overrides,
  })
    .setProtectedHeader({ alg: "RS256", kid: "fixture" })
    .sign(invalidSignature ? otherKeys.privateKey : keys.privateKey);
}
async function prepare(overrides: JWTPayload = {}, invalidSignature = false) {
  const started = await service.startTransaction();
  const url = new URL(started.authorizationUrl);
  fetchToken.mockResolvedValue(
    new Response(
      JSON.stringify({
        id_token: await fixture(
          url.searchParams.get("nonce")!,
          overrides,
          invalidSignature,
        ),
      }),
      { status: 200 },
    ),
  );
  return { started, state: url.searchParams.get("state")! };
}

describe("Google OIDC foundation", () => {
  it.each([
    ["input", "GOOGLE_CALLBACK_INPUT"],
    ["state", "GOOGLE_CALLBACK_STATE"],
    ["consume", "GOOGLE_TRANSACTION_CONSUME"],
    ["replay", "GOOGLE_TRANSACTION_REJECTED"],
    ["transport", "GOOGLE_TOKEN_TRANSPORT"],
    ["timeout", "GOOGLE_TOKEN_TIMEOUT"],
    ["status", "GOOGLE_TOKEN_STATUS"],
    ["payload", "GOOGLE_TOKEN_PAYLOAD"],
    ["jwt", "GOOGLE_JWT_VERIFY"],
    ["jwt-key", "GOOGLE_JWT_VERIFY"],
    ["audience", "GOOGLE_CLAIM_AUDIENCE"],
    ["jwt-audience", "GOOGLE_CLAIM_AUDIENCE"],
    ["nonce", "GOOGLE_CLAIM_NONCE"],
    ["subject", "GOOGLE_CLAIM_SUBJECT"],
    ["verified", "GOOGLE_CLAIM_VERIFIED_EMAIL"],
    ["domain", "GOOGLE_CLAIM_EXACT_DOMAIN"],
  ])("logs only static diagnostic for %s", async (kind, diagnostic) => {
    const secret = "synthetic-secret-token-email-state";
    const overrides =
      kind === "jwt-audience"
        ? { aud: secret }
        : kind === "audience"
          ? { azp: secret }
          : kind === "nonce"
            ? { nonce: secret }
            : kind === "subject"
              ? { sub: "" }
              : kind === "verified"
                ? { email_verified: false }
                : kind === "domain"
                  ? { email: "private@example.com" }
                  : {};
    const { started, state } = await prepare(overrides, kind === "jwt");
    const input = { state, cookieValue: started.cookieValue, code: secret };
    if (kind === "input") input.code = "";
    if (kind === "state") input.state = "a".repeat(43);
    if (kind === "consume")
      db.googleOidcTransaction.updateMany.mockRejectedValueOnce(
        new Error(secret),
      );
    if (kind === "replay") row!.consumedAt = now;
    if (kind === "jwt-key")
      service = new GoogleOidcService(db as unknown as PrismaService, {
        ...options,
        keySet: async () => {
          throw new Error(secret, { cause: { token: secret } });
        },
      });
    if (kind === "transport") fetchToken.mockRejectedValue(new Error(secret));
    if (kind === "timeout")
      fetchToken.mockImplementation(() => new Promise(() => {}));
    if (kind === "status")
      fetchToken.mockResolvedValue(new Response(secret, { status: 400 }));
    if (kind === "payload") fetchToken.mockResolvedValue(new Response(secret));
    await expect(service.completeTransaction(input)).rejects.toThrow(
      "No se pudo autenticar con Google.",
    );
    expect(Logger.prototype.warn).toHaveBeenCalledExactlyOnceWith(diagnostic);
    expect(
      JSON.stringify(vi.mocked(Logger.prototype.warn).mock.calls),
    ).not.toContain(secret);
  });

  it("keeps concurrent callback diagnostics independent and emits no success log", async () => {
    const { started, state } = await prepare();
    let rejectFetch!: (error: Error) => void;
    fetchToken.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectFetch = reject;
        }),
    );
    const first = service.completeTransaction({
      state,
      cookieValue: started.cookieValue,
      code: "synthetic-secret",
    });
    await Promise.resolve();
    await expect(service.completeTransaction({})).rejects.toThrow(
      "No se pudo autenticar con Google.",
    );
    rejectFetch(new Error("synthetic-secret"));
    await expect(first).rejects.toThrow("No se pudo autenticar con Google.");
    expect(vi.mocked(Logger.prototype.warn).mock.calls).toEqual([
      ["GOOGLE_CALLBACK_INPUT"],
      ["GOOGLE_TOKEN_TRANSPORT"],
    ]);
    vi.mocked(Logger.prototype.warn).mockClear();
    const next = await prepare();
    await service.completeTransaction({
      state: next.state,
      cookieValue: next.started.cookieValue,
      code: "fixture-code",
    });
    expect(Logger.prototype.warn).not.toHaveBeenCalled();
  });
  it("uses configured callback origin only for fixed frontend destinations", () => {
    expect(service.frontendOrigin()).toBe("http://localhost:3000");
    const missing = new GoogleOidcService(db as unknown as PrismaService, {
      config: null,
      frontendUrl: "https://campus.example",
    });
    expect(missing.frontendOrigin()).toBe("https://campus.example");
  });
  it("pending status returns flags only, requires target owner's active session for ready", async () => {
    const { token } = await service.createPendingLink("owner", {
      provider: "GOOGLE",
      issuer: "https://accounts.google.com",
      subject: "google-subject",
      email: "student@unsch.edu.pe",
    });
    const owner = {
      id: "owner",
      email: "student@unsch.edu.pe",
      fullName: "Estudiante",
      status: AccountStatus.ACTIVE,
      roles: [UserRole.STUDENT],
    };
    expect(await service.pendingLinkStatus(token)).toEqual({
      available: true,
      needsLogin: true,
      ready: false,
    });
    expect(await service.pendingLinkStatus(token, owner)).toEqual({
      available: true,
      needsLogin: false,
      ready: true,
    });
    expect(
      await service.pendingLinkStatus(token, { ...owner, id: "other" }),
    ).toEqual({ available: false, needsLogin: false, ready: false });
    expect(
      await service.pendingLinkStatus(token, {
        ...owner,
        status: AccountStatus.SUSPENDED,
      }),
    ).toEqual({ available: false, needsLogin: false, ready: false });
    pending!.expiresAt = now;
    expect(await service.pendingLinkStatus(token, owner)).toEqual({
      available: false,
      needsLogin: false,
      ready: false,
    });
  });
  it("consumed, malformed and missing pending cookies expose no claims", async () => {
    expect(await service.pendingLinkStatus(undefined)).toEqual({
      available: false,
      needsLogin: false,
      ready: false,
    });
    expect(await service.pendingLinkStatus("malformed")).toEqual({
      available: false,
      needsLogin: false,
      ready: false,
    });
    const { token } = await service.createPendingLink("owner", {
      provider: "GOOGLE",
      issuer: "https://accounts.google.com",
      subject: "google-subject",
      email: "student@unsch.edu.pe",
    });
    await service.consumePendingLink(token, "owner");
    expect(await service.pendingLinkStatus(token)).toEqual({
      available: false,
      needsLogin: false,
      ready: false,
    });
  });
  it("reports absent and partial config disabled without endpoints or secrets", async () => {
    const disabled = new GoogleOidcService(db as unknown as PrismaService, {
      config: null,
    });
    expect(disabled.capability()).toEqual({ available: false });
    await expect(disabled.startTransaction()).rejects.toThrow(
      "Autenticación con Google no disponible.",
    );
    expect(service.capability()).toEqual({ available: true });
    expect(JSON.stringify(service.capability())).not.toContain(
      config.clientSecret,
    );
  });

  it("generates fresh state, nonce and S256 PKCE, persists only hashes and uses safe cookies", async () => {
    const started = await service.startTransaction();
    const url = new URL(started.authorizationUrl);
    const [state, nonce, verifier] = started.cookieValue.split(".");
    expect(url.origin + url.pathname).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(url.searchParams.get("state")).toBe(state);
    expect(url.searchParams.get("nonce")).toBe(nonce);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBe(
      createHash("sha256").update(verifier).digest("base64url"),
    );
    expect(url.searchParams.get("redirect_uri")).toBe(config.redirectUri);
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(row!.stateHash).toBe(hash(state));
    expect(row!.cookieHash).toBe(hash(started.cookieValue));
    expect(row!.nonceHash).toBe(hash(nonce));
    expect(row!.verifierHash).toBe(hash(verifier));
    expect(row!.expiresAt.getTime() - now.getTime()).toBe(300000);
    expect(JSON.stringify(row)).not.toContain(verifier);
    const another = await service.startTransaction();
    expect(another.cookieValue).not.toBe(started.cookieValue);
    expect(buildGoogleTransactionCookieOptions(true)).toEqual({
      name: "cm_google_transaction",
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      maxAge: 300000,
      path: "/api/auth/google/callback",
    });
    expect(buildGoogleTransactionCookieOptions(false)).toMatchObject({
      path: "/api/auth/google/callback",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 300000,
    });
    expect(buildGoogleTransactionCookieOptions(false).secure).toBe(false);
  });

  it.each(["https://accounts.google.com", "accounts.google.com"])(
    "verifies signed claims for trusted issuer %s and canonicalizes identity",
    async (iss) => {
      const { started, state } = await prepare({
        iss,
        email: "Student@UNSCH.EDU.PE",
        hd: "irrelevant.example",
      });
      expect(
        await service.completeTransaction({
          state,
          cookieValue: started.cookieValue,
          code: "fixture-code",
        }),
      ).toEqual({
        provider: "GOOGLE",
        issuer: "https://accounts.google.com",
        subject: "google-subject",
        email: "student@unsch.edu.pe",
      });
      const [endpoint, request] = fetchToken.mock.calls[0];
      expect(endpoint).toBe("https://oauth2.googleapis.com/token");
      expect(request.redirect).toBe("error");
      expect(request.signal).toBeInstanceOf(AbortSignal);
      expect(new URLSearchParams(request.body).get("code_verifier")).toBe(
        started.cookieValue.split(".")[2],
      );
      expect(row!.consumedAt).toEqual(now);
    },
  );

  it.each([
    { email: "student@sub.unsch.edu.pe" },
    { email: "student@example.com", hd: "unsch.edu.pe" },
    { email: " student@unsch.edu.pe" },
    { email: "bad@@unsch.edu.pe" },
    { email: "a".repeat(256) + "@unsch.edu.pe" },
    { email_verified: false },
    { email_verified: "true" },
    { email: null },
    { iss: "https://attacker.example" },
    { aud: "other-client" },
    { aud: [config.clientId, "another"] },
    { azp: "other-client" },
    { exp: Math.floor(now.getTime() / 1000) - 1 },
    { nonce: "incorrect" },
    { sub: "" },
    { sub: "x".repeat(256) },
    { sub: "invalid subject" },
    { sub: undefined },
    { exp: undefined },
    { iss: undefined },
    { aud: undefined },
    { iat: undefined },
    { nonce: undefined },
    { nbf: Math.floor(now.getTime() / 1000) + 120 },
  ])("rejects signed invalid claims generically: %j", async (claims) => {
    const { started, state } = await prepare(claims);
    await expect(
      service.completeTransaction({
        state,
        cookieValue: started.cookieValue,
        code: "fixture-code",
      }),
    ).rejects.toThrow("No se pudo autenticar con Google.");
  });

  it("accepts multiple audiences only with the correct authorized party", async () => {
    const { started, state } = await prepare({
      aud: [config.clientId, "another"],
      azp: config.clientId,
    });
    await expect(
      service.completeTransaction({
        state,
        cookieValue: started.cookieValue,
        code: "fixture-code",
      }),
    ).resolves.toMatchObject({ subject: "google-subject" });
  });

  it("rejects an invalid signature using real jose verification", async () => {
    const { started, state } = await prepare({}, true);
    await expect(
      service.completeTransaction({
        state,
        cookieValue: started.cookieValue,
        code: "fixture-code",
      }),
    ).rejects.toThrow("No se pudo autenticar con Google.");
  });

  it.each([
    "missing-cookie",
    "wrong-cookie",
    "tampered-nonce",
    "tampered-verifier",
    "tampered-binding",
    "wrong-state",
    "expired",
    "cancelled",
    "missing-code",
  ])("rejects %s before token exchange", async (kind) => {
    const { started, state } = await prepare();
    const input = {
      state,
      cookieValue: started.cookieValue,
      code: "fixture-code",
      error: undefined as string | undefined,
    };
    if (kind === "missing-cookie") input.cookieValue = "";
    if (kind === "wrong-cookie")
      input.cookieValue = (await service.startTransaction()).cookieValue;
    if (kind === "tampered-nonce")
      input.cookieValue = input.cookieValue.replace(
        input.cookieValue.split(".")[1],
        "a".repeat(43),
      );
    if (kind === "tampered-verifier")
      input.cookieValue = input.cookieValue.replace(
        input.cookieValue.split(".")[2],
        "a".repeat(43),
      );
    if (kind === "tampered-binding")
      input.cookieValue = input.cookieValue.replace(
        input.cookieValue.split(".")[3],
        "a".repeat(43),
      );
    if (kind === "wrong-state") input.state = "a".repeat(43);
    if (kind === "expired") row!.expiresAt = now;
    if (kind === "cancelled") input.error = "access_denied";
    if (kind === "missing-code") input.code = "";
    await expect(service.completeTransaction(input)).rejects.toThrow(
      "No se pudo autenticar con Google.",
    );
    expect(fetchToken).not.toHaveBeenCalled();
  });

  it("conditionally consumes state once under concurrent callbacks (atomic mock, not DB evidence)", async () => {
    const { started, state } = await prepare();
    const input = {
      state,
      cookieValue: started.cookieValue,
      code: "fixture-code",
    };
    const results = await Promise.allSettled([
      service.completeTransaction(input),
      service.completeTransaction(input),
    ]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(fetchToken).toHaveBeenCalledTimes(1);
    await expect(service.completeTransaction(input)).rejects.toThrow();
    expect(
      db.googleOidcTransaction.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      consumedAt: null,
      expiresAt: { gt: now },
      cookieHash: hash(started.cookieValue),
    });
  });

  it.each(["provider-error", "malformed-json", "missing-token", "timeout"])(
    "redacts %s and burns consumed state",
    async (kind) => {
      const { started, state } = await prepare();
      if (kind === "provider-error")
        fetchToken.mockResolvedValue(
          new Response("secret-code-token", { status: 400 }),
        );
      if (kind === "malformed-json")
        fetchToken.mockResolvedValue(new Response("secret-code-token"));
      if (kind === "missing-token")
        fetchToken.mockResolvedValue(new Response("{}"));
      if (kind === "timeout")
        fetchToken.mockImplementation(() => new Promise(() => {}));
      await expect(
        service.completeTransaction({
          state,
          cookieValue: started.cookieValue,
          code: "secret-code-token",
        }),
      ).rejects.toThrow("No se pudo autenticar con Google.");
      expect(row!.consumedAt).toEqual(now);
    },
  );

  it("persists canonical email when approved pending-link claims use uppercase", async () => {
    const claims = {
      provider: "GOOGLE" as const,
      issuer: "https://accounts.google.com",
      subject: "google-subject",
      email: "Student@UNSCH.EDU.PE",
    };
    const { token } = await service.createPendingLink("owner-id", claims);
    expect(pending!.email).toBe("student@unsch.edu.pe");
    expect(db.googlePendingLink.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "student@unsch.edu.pe",
          issuer: claims.issuer,
          subject: claims.subject,
        }),
      }),
    );
    expect(await service.consumePendingLink(token, "owner-id")).toEqual({
      ...claims,
      email: "student@unsch.edu.pe",
    });
  });

  it.each([
    { email: "Student@UNSCH.EDU.PE" },
    { email: " student@unsch.edu.pe" },
    { email: "student@unsch.edu.pe " },
    { email: "bad@@unsch.edu.pe" },
    { email: "student@example.com" },
    { email: "student@sub.unsch.edu.pe" },
    { email: "a".repeat(256) + "@unsch.edu.pe" },
    { email: null },
    { issuer: "accounts.google.com" },
    { issuer: "https://attacker.example" },
    { subject: "" },
    { subject: "invalid subject" },
    { subject: "x".repeat(256) },
    { subject: null },
  ])(
    "rejects corrupt/noncanonical persisted pending claims before consumption (mock persistence): %j",
    async (corruption) => {
      const claims = {
        provider: "GOOGLE" as const,
        issuer: "https://accounts.google.com",
        subject: "google-subject",
        email: "student@unsch.edu.pe",
      };
      const { token } = await service.createPendingLink("owner-id", claims);
      Object.assign(pending!, corruption);
      const storedClaims = {
        issuer: pending!.issuer,
        subject: pending!.subject,
        email: pending!.email,
      };
      await expect(
        service.consumePendingLink(token, "owner-id"),
      ).rejects.toThrow("No se pudo autenticar con Google.");
      expect(db.googlePendingLink.updateMany).not.toHaveBeenCalled();
      expect(pending!.consumedAt).toBeNull();
      // Never silently repair legacy/corrupt claims into a linkable identity.
      expect(pending).toMatchObject(storedClaims);
    },
  );

  it.each([
    { provider: "OTHER" },
    { issuer: "accounts.google.com" },
    { subject: "invalid subject" },
    { email: "student@example.com" },
    { email: "student@sub.unsch.edu.pe" },
    { email: "bad@@unsch.edu.pe" },
  ])(
    "creation still rejects invalid provider claims before persistence: %j",
    async (invalid) => {
      const claims = {
        provider: "GOOGLE" as const,
        issuer: "https://accounts.google.com",
        subject: "google-subject",
        email: "student@unsch.edu.pe",
        ...invalid,
      };
      await expect(
        service.createPendingLink("owner-id", claims as any),
      ).rejects.toThrow("No se pudo autenticar con Google.");
      expect(db.googlePendingLink.create).not.toHaveBeenCalled();
    },
  );

  it("binds pending links to owner, expiry and a single-use hashed handle", async () => {
    const claims = {
      provider: "GOOGLE" as const,
      issuer: "https://accounts.google.com",
      subject: "google-subject",
      email: "student@unsch.edu.pe",
    };
    const link = await service.createPendingLink("owner-id", claims);
    expect(pending!.tokenHash).toBe(hash(link.token));
    expect(JSON.stringify(pending)).not.toContain(link.token);
    await expect(
      service.consumePendingLink(link.token, "other-owner"),
    ).rejects.toThrow();
    expect(await service.consumePendingLink(link.token, "owner-id")).toEqual(
      claims,
    );
    await expect(
      service.consumePendingLink(link.token, "owner-id"),
    ).rejects.toThrow();
    const expired = await service.createPendingLink("owner-id", claims);
    pending!.expiresAt = now;
    await expect(
      service.consumePendingLink(expired.token, "owner-id"),
    ).rejects.toThrow();
  });
});
