import { describe, it, expect, beforeEach } from "vitest";
import { RateLimiterService } from "./rate-limiter.service.js";
import { RateLimitBucket } from "@campusmente/contracts";

describe("RateLimiterService (CM-SEC-006 / RNF-SEC-06, RNF-LLM-09)", () => {
  let service: RateLimiterService;

  beforeEach(() => {
    service = new RateLimiterService();
  });

  it("debe permitir solicitudes dentro del límite configurado", () => {
    const bucket = RateLimitBucket.AUTH_LOGIN;
    const identifier = "ip-hash-test-123";

    for (let i = 0; i < 5; i++) {
      const result = service.consume(bucket, identifier);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(5 - (i + 1));
    }
  });

  it("debe bloquear la sexta solicitud consecutiva en AUTH_LOGIN (límite 5) retornando allowed=false", () => {
    const bucket = RateLimitBucket.AUTH_LOGIN;
    const identifier = "ip-hash-test-123";

    for (let i = 0; i < 5; i++) {
      service.consume(bucket, identifier);
    }

    const blockedResult = service.consume(bucket, identifier);
    expect(blockedResult.allowed).toBe(false);
    expect(blockedResult.remaining).toBe(0);
    expect(blockedResult.resetSeconds).toBeGreaterThan(0);
  });

  it("debe aislar los límites entre identificadores e IPs diferentes", () => {
    const bucket = RateLimitBucket.AUTH_LOGIN;
    const idA = "ip-hash-user-A";
    const idB = "ip-hash-user-B";

    for (let i = 0; i < 5; i++) {
      service.consume(bucket, idA);
    }

    // Usuario A bloqueado
    expect(service.consume(bucket, idA).allowed).toBe(false);

    // Usuario B no afectado
    const resultB = service.consume(bucket, idB);
    expect(resultB.allowed).toBe(true);
    expect(resultB.remaining).toBe(4);
  });

  it("debe aislar los límites entre distintos buckets para un mismo identificador", () => {
    const identifier = "user-123";

    // Agotar límite de PASSWORD_RESET (límite 3)
    for (let i = 0; i < 3; i++) {
      service.consume(RateLimitBucket.PASSWORD_RESET, identifier);
    }
    expect(
      service.consume(RateLimitBucket.PASSWORD_RESET, identifier).allowed,
    ).toBe(false);

    // El bucket de QR_SCAN o GENERAL debe seguir disponible
    const qrResult = service.consume(RateLimitBucket.QR_SCAN, identifier);
    expect(qrResult.allowed).toBe(true);
  });

  it("debe admitir políticas personalizadas por invocación", () => {
    const customPolicy = { maxRequests: 2, windowSeconds: 10 };
    const result1 = service.consume(
      RateLimitBucket.GENERAL,
      "test-custom",
      customPolicy,
    );
    const result2 = service.consume(
      RateLimitBucket.GENERAL,
      "test-custom",
      customPolicy,
    );
    const result3 = service.consume(
      RateLimitBucket.GENERAL,
      "test-custom",
      customPolicy,
    );

    expect(result1.allowed).toBe(true);
    expect(result2.allowed).toBe(true);
    expect(result3.allowed).toBe(false);
  });
});
