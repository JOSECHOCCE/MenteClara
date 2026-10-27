import { Inject, Injectable, Logger } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import {
  createRemoteJWKSet,
  jwtVerify,
  errors,
  type JWTVerifyGetKey,
} from "jose";
import type { Prisma } from "@prisma/client";
import {
  isGoogleOidcRedirectAllowed,
  type GoogleOidcConfig,
} from "@campusmente/config";
import {
  AccountStatus,
  GOOGLE_TRANSACTION_TTL_MS,
  isValidEmail,
  normalizeEmail,
  type AuthenticatedUser,
  type GoogleAuthCapability,
  type VerifiedGoogleIdentity,
} from "@campusmente/contracts";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";

export const GOOGLE_OIDC_OPTIONS = Symbol("GOOGLE_OIDC_OPTIONS");
const ISSUER = "https://accounts.google.com";
const AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const JWKS_ENDPOINT = "https://www.googleapis.com/oauth2/v3/certs";
const FAILURE = "No se pudo autenticar con Google.";
const TIMEOUT_MS = 5000;
type CallbackDiagnostic =
  | "GOOGLE_CALLBACK_INPUT"
  | "GOOGLE_CALLBACK_STATE"
  | "GOOGLE_TRANSACTION_CONSUME"
  | "GOOGLE_TRANSACTION_REJECTED"
  | "GOOGLE_TOKEN_TRANSPORT"
  | "GOOGLE_TOKEN_TIMEOUT"
  | "GOOGLE_TOKEN_STATUS"
  | "GOOGLE_TOKEN_PAYLOAD"
  | "GOOGLE_JWT_VERIFY"
  | "GOOGLE_CLAIM_AUDIENCE"
  | "GOOGLE_CLAIM_SUBJECT"
  | "GOOGLE_CLAIM_NONCE"
  | "GOOGLE_CLAIM_VERIFIED_EMAIL"
  | "GOOGLE_CLAIM_EXACT_DOMAIN";
const opaque = () => randomBytes(32).toString("base64url");
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const validOpaque = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

/** Las dependencias alternativas son exclusivamente para pruebas, nunca datos de la petición. */
export interface GoogleOidcOptions {
  config: GoogleOidcConfig | null;
  frontendUrl?: string;
  keySet?: JWTVerifyGetKey;
  fetch?: typeof fetch;
  now?: () => Date;
  timeoutMs?: number;
}

export interface GoogleTransactionStart {
  authorizationUrl: string;
  cookieValue: string;
  expiresAt: Date;
}

export interface GoogleTransactionCallback {
  state?: string;
  cookieValue?: string;
  code?: string;
  error?: string;
}

@Injectable()
export class GoogleOidcService {
  private readonly logger = new Logger(GoogleOidcService.name);
  private readonly keySet: JWTVerifyGetKey;
  private readonly fetchToken: typeof fetch;
  private readonly now: () => Date;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(GOOGLE_OIDC_OPTIONS) private readonly options: GoogleOidcOptions,
  ) {
    this.keySet =
      options.keySet ??
      createRemoteJWKSet(new URL(JWKS_ENDPOINT), {
        timeoutDuration: TIMEOUT_MS,
      });
    this.fetchToken = options.fetch ?? fetch;
    this.now = options.now ?? (() => new Date());
  }

  capability(): GoogleAuthCapability {
    return { available: !!this.options.config };
  }

  /** Destinations are rooted in trusted server configuration, never request Host/returnTo. */
  frontendOrigin(): string {
    const uri = this.options.config?.redirectUri;
    const fallback = new URL(
      "/api/auth/google/callback",
      this.options.frontendUrl ?? "http://localhost:3000",
    ).href;
    const callback = uri ?? fallback;
    if (
      !isGoogleOidcRedirectAllowed(
        callback,
        process.env.NODE_ENV ?? "development",
      )
    )
      throw new Error(FAILURE);
    return new URL(callback).origin;
  }

  async pendingLinkStatus(
    token?: string,
    user?: AuthenticatedUser,
  ): Promise<{ available: boolean; needsLogin: boolean; ready: boolean }> {
    const unavailable = { available: false, needsLogin: false, ready: false };
    if (!validOpaque(token)) return unavailable;
    const pending = await this.prisma.googlePendingLink.findUnique({
      where: { tokenHash: hash(token) },
    });
    if (!pending || pending.consumedAt || pending.expiresAt <= this.now())
      return unavailable;
    if (!user) return { available: true, needsLogin: true, ready: false };
    if (user.id !== pending.ownerUserId || user.status !== AccountStatus.ACTIVE)
      return unavailable;
    return { available: true, needsLogin: false, ready: true };
  }

  async startTransaction(): Promise<GoogleTransactionStart> {
    const config = this.options.config;
    if (!config) throw new Error("Autenticación con Google no disponible.");
    try {
      const state = opaque();
      const nonce = opaque();
      const verifier = opaque();
      const binding = opaque();
      const cookieValue = [state, nonce, verifier, binding].join(".");
      const expiresAt = new Date(
        this.now().getTime() + GOOGLE_TRANSACTION_TTL_MS,
      );
      await this.prisma.googleOidcTransaction.create({
        data: {
          stateHash: hash(state),
          cookieHash: hash(cookieValue),
          nonceHash: hash(nonce),
          verifierHash: hash(verifier),
          expiresAt,
        },
      });
      const url = new URL(AUTHORIZATION_ENDPOINT);
      url.search = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        nonce,
        code_challenge: createHash("sha256")
          .update(verifier)
          .digest("base64url"),
        code_challenge_method: "S256",
      }).toString();
      return { authorizationUrl: url.toString(), cookieValue, expiresAt };
    } catch {
      throw new Error(FAILURE);
    }
  }

  async completeTransaction(
    input: GoogleTransactionCallback,
  ): Promise<VerifiedGoogleIdentity> {
    // Invocation-local and closed over only by this callback, never by another request.
    let stage: CallbackDiagnostic = "GOOGLE_CALLBACK_INPUT";
    const setStage = (value: CallbackDiagnostic) => {
      stage = value;
    };
    try {
      const config = this.options.config;
      const { state, cookieValue, code, error } = input;
      if (
        !config ||
        error !== undefined ||
        !validOpaque(state) ||
        typeof cookieValue !== "string" ||
        cookieValue.length !== 175 ||
        typeof code !== "string" ||
        !code ||
        code.length > 4096
      )
        throw new Error();
      setStage("GOOGLE_CALLBACK_STATE");
      const [cookieState, nonce, verifier, binding] = cookieValue.split(".");
      if (
        !validOpaque(cookieState) ||
        !validOpaque(nonce) ||
        !validOpaque(verifier) ||
        !validOpaque(binding) ||
        cookieState !== state
      )
        throw new Error();
      // El hash de la cookie completa protege nonce/verifier/binding: no se confía en valores crudos del navegador.
      // updateMany ejecuta un único UPDATE condicional; solo un callback puede consumir el estado.
      setStage("GOOGLE_TRANSACTION_CONSUME");
      const consumed = await this.prisma.googleOidcTransaction.updateMany({
        where: {
          stateHash: hash(state),
          cookieHash: hash(cookieValue),
          nonceHash: hash(nonce),
          verifierHash: hash(verifier),
          consumedAt: null,
          expiresAt: { gt: this.now() },
        },
        data: { consumedAt: this.now() },
      });
      setStage("GOOGLE_TRANSACTION_REJECTED");
      if (consumed.count !== 1) throw new Error();
      return await this.exchangeAndVerify(
        code,
        verifier,
        nonce,
        config,
        setStage,
      );
    } catch {
      // Only our static whitelist reaches the logger; never forward caught errors.
      this.logger.warn(stage);
      throw new Error(FAILURE);
    }
  }

  private async exchangeAndVerify(
    code: string,
    verifier: string,
    nonce: string,
    config: GoogleOidcConfig,
    setStage: (value: CallbackDiagnostic) => void,
  ): Promise<VerifiedGoogleIdentity> {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        setStage("GOOGLE_TOKEN_TIMEOUT");
        abort.abort();
        reject(new Error());
      }, this.options.timeoutMs ?? TIMEOUT_MS);
    });
    try {
      return await Promise.race([
        timeout,
        (async () => {
          setStage("GOOGLE_TOKEN_TRANSPORT");
          const response = await this.fetchToken(TOKEN_ENDPOINT, {
            method: "POST",
            redirect: "error",
            signal: abort.signal,
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              grant_type: "authorization_code",
              code,
              redirect_uri: config.redirectUri,
              client_id: config.clientId,
              client_secret: config.clientSecret,
              code_verifier: verifier,
            }).toString(),
          });
          setStage("GOOGLE_TOKEN_STATUS");
          if (!response.ok) throw new Error();
          setStage("GOOGLE_TOKEN_PAYLOAD");
          const data: unknown = await response.json();
          if (
            !data ||
            typeof data !== "object" ||
            !("id_token" in data) ||
            typeof data.id_token !== "string" ||
            data.id_token.length > 16384
          )
            throw new Error();
          setStage("GOOGLE_JWT_VERIFY");
          const { payload } = await jwtVerify(data.id_token, this.keySet, {
            issuer: [ISSUER, "accounts.google.com"],
            audience: config.clientId,
            algorithms: ["RS256"],
            requiredClaims: ["iss", "aud", "sub", "exp", "iat", "nonce"],
            currentDate: this.now(),
          }).catch((error: unknown) => {
            // Compare a known library claim only; never interpolate its value or error.
            if (
              error instanceof errors.JWTClaimValidationFailed &&
              error.claim === "aud"
            )
              setStage("GOOGLE_CLAIM_AUDIENCE");
            throw error;
          });
          setStage("GOOGLE_CLAIM_AUDIENCE");
          if (payload.azp !== undefined && payload.azp !== config.clientId)
            throw new Error();
          if (
            Array.isArray(payload.aud) &&
            payload.aud.length > 1 &&
            payload.azp !== config.clientId
          )
            throw new Error();
          setStage("GOOGLE_CLAIM_SUBJECT");
          if (
            typeof payload.sub !== "string" ||
            !/^[\x21-\x7E]{1,255}$/.test(payload.sub)
          )
            throw new Error();
          setStage("GOOGLE_CLAIM_NONCE");
          if (payload.nonce !== nonce) throw new Error();
          setStage("GOOGLE_CLAIM_VERIFIED_EMAIL");
          if (payload.email_verified !== true) throw new Error();
          setStage("GOOGLE_CLAIM_EXACT_DOMAIN");
          if (
            typeof payload.email !== "string" ||
            payload.email.length > 255 ||
            payload.email !== payload.email.trim() ||
            !isValidEmail(payload.email, { allowedDomains: ["unsch.edu.pe"] })
          )
            throw new Error();
          // hd no autoriza; ambos emisores documentados se normalizan para evitar identidades duplicadas.
          return {
            provider: "GOOGLE" as const,
            issuer: ISSUER,
            subject: payload.sub,
            email: normalizeEmail(payload.email),
          };
        })(),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Verified claims and server-resolved target owner only; this does not link or authenticate. */
  async createPendingLink(
    ownerUserId: string,
    identity: VerifiedGoogleIdentity,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<{ token: string; expiresAt: Date }> {
    try {
      if (
        !ownerUserId ||
        identity.provider !== "GOOGLE" ||
        identity.issuer !== ISSUER ||
        typeof identity.subject !== "string" ||
        !/^[\x21-\x7E]{1,255}$/.test(identity.subject) ||
        typeof identity.email !== "string" ||
        identity.email.length > 255 ||
        !isValidEmail(identity.email, { allowedDomains: ["unsch.edu.pe"] })
      )
        throw new Error();
      const email = normalizeEmail(identity.email);
      const token = opaque();
      const expiresAt = new Date(
        this.now().getTime() + GOOGLE_TRANSACTION_TTL_MS,
      );
      await tx.googlePendingLink.create({
        data: {
          ownerUserId,
          tokenHash: hash(token),
          issuer: identity.issuer,
          subject: identity.subject,
          email,
          expiresAt,
        },
      });
      return { token, expiresAt };
    } catch {
      throw new Error(FAILURE);
    }
  }

  /** Consumir dentro de la transacción de vinculación, DESPUÉS de sesión/CSRF/contraseña confirmada. */
  async consumePendingLink(
    token: string,
    ownerUserId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<VerifiedGoogleIdentity> {
    try {
      if (!validOpaque(token) || !ownerUserId) throw new Error();
      const tokenHash = hash(token);
      const pending = await tx.googlePendingLink.findUnique({
        where: { tokenHash },
      });
      if (!pending || pending.ownerUserId !== ownerUserId) throw new Error();
      // Persisted claims must already be valid and canonical; never repair a corrupt pending row.
      if (
        pending.issuer !== ISSUER ||
        typeof pending.subject !== "string" ||
        !/^[\x21-\x7E]{1,255}$/.test(pending.subject) ||
        typeof pending.email !== "string" ||
        pending.email.length > 255 ||
        pending.email !== normalizeEmail(pending.email) ||
        !isValidEmail(pending.email, { allowedDomains: ["unsch.edu.pe"] })
      )
        throw new Error();
      const consumed = await tx.googlePendingLink.updateMany({
        where: {
          tokenHash,
          ownerUserId,
          consumedAt: null,
          expiresAt: { gt: this.now() },
        },
        data: { consumedAt: this.now() },
      });
      if (consumed.count !== 1) throw new Error();
      return {
        provider: "GOOGLE",
        issuer: pending.issuer,
        subject: pending.subject,
        email: pending.email,
      };
    } catch {
      throw new Error(FAILURE);
    }
  }
}
