import { describe, it, expect, beforeEach } from "vitest";
import { ServiceUnavailableException } from "@nestjs/common";
import { QrCryptoService } from "./qr-crypto.service";
import crypto from "crypto";

describe("QrCryptoService (CM-QRP-003 / S4)", () => {
  let service: QrCryptoService;
  const testKey32 = crypto.randomBytes(32);
  const differentKey32 = crypto.randomBytes(32);

  beforeEach(() => {
    service = new QrCryptoService();
    service.setKey(testKey32, "key-test-2026");
  });

  describe("Generación y verificación de tokens", () => {
    it("genera tokens opacos válidos y verifica su correspondencia con hash SHA-256", () => {
      const { token, tokenHash } = service.generateToken();

      expect(token).toBeDefined();
      expect(tokenHash).toBe(service.hashToken(token));
      expect(service.verifyTokenAgainstHash(token, tokenHash)).toBe(true);

      const fakeHash = crypto
        .createHash("sha256")
        .update("other")
        .digest("hex");
      expect(service.verifyTokenAgainstHash(token, fakeHash)).toBe(false);
    });
  });

  describe("Cifrado y descifrado AES-256-GCM", () => {
    it("cifra y descifra el token recuperando el valor original", () => {
      const { token } = service.generateToken();
      const encrypted = service.encryptToken(token);

      expect(encrypted.keyId).toBe("key-test-2026");
      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.nonce).toBeDefined();
      expect(encrypted.tag).toBeDefined();

      const decrypted = service.decryptToken(encrypted);
      expect(decrypted).toBe(token);
    });

    it("falla al descifrar si se usa una clave distinta (clave inválida rechazada / S4)", () => {
      const { token } = service.generateToken();
      const encrypted = service.encryptToken(token);

      const otherService = new QrCryptoService();
      otherService.setKey(differentKey32, "key-test-2026");

      expect(() => otherService.decryptToken(encrypted)).toThrow(/AUTH_FAILED/);
    });

    it("falla seguro con 503 si el keyId del pase no existe en el keyring (ausencia de clave / S4)", () => {
      const { token } = service.generateToken();
      const encrypted = service.encryptToken(token);

      const otherService = new QrCryptoService();
      otherService.setKey(differentKey32, "key-diff");

      expect(() => otherService.decryptToken(encrypted)).toThrow(
        ServiceUnavailableException,
      );
    });

    it("falla al descifrar si el tag fue manipulado", () => {
      const { token } = service.generateToken();
      const encrypted = service.encryptToken(token);

      const corruptedTag = Buffer.from(encrypted.tag, "hex");
      corruptedTag[0] = corruptedTag[0] ^ 0xff;

      expect(() =>
        service.decryptToken({
          ...encrypted,
          tag: corruptedTag.toString("hex"),
        }),
      ).toThrow(/AUTH_FAILED/);
    });

    it("arroja 503 ServiceUnavailableException si la clave no está disponible (DOC-22 §69)", () => {
      const unconfiguredService = new QrCryptoService();
      unconfiguredService.setKey(null);

      const { token } = service.generateToken();
      expect(() => unconfiguredService.encryptToken(token)).toThrow(
        ServiceUnavailableException,
      );
    });
  });

  describe("Sanitización de canarios y logs (S4 / RNF-SEC-01, RNF-SEC-10)", () => {
    it("enmascara canarios token y ciphertext impidiendo su filtración a logs", () => {
      const canaryToken = "CANARY_TOKEN_abc123xyz789";
      const canaryCipher = "CANARY_CIPHER_456def000";
      const logMessage = `Audit: Generated token ${canaryToken} with ciphertext ${canaryCipher}`;

      const sanitized = service.sanitizeLog(logMessage, [
        canaryToken,
        canaryCipher,
      ]);

      expect(sanitized).not.toContain(canaryToken);
      expect(sanitized).not.toContain(canaryCipher);
      expect(sanitized).toContain("[REDACTED_SECRET]");
    });
  });
});
