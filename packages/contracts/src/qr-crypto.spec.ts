import { describe, it, expect } from "vitest";
import crypto from "crypto";
import {
  QR_TOKEN_BYTES,
  QR_GCM_NONCE_BYTES,
  QR_GCM_TAG_BYTES,
  generateQrToken,
  hashQrToken,
  assertTokenContainsNoPiiOrHealthData,
  assertValidQrKey,
  encryptAes256Gcm,
  decryptAes256Gcm,
  sanitizeLogString,
} from "./qr-crypto";

describe("QR Cryptography Contracts (CM-QRP-003 / S4)", () => {
  const validKey32 = crypto.randomBytes(32);
  const differentKey32 = crypto.randomBytes(32);
  const keyId = "key-prod-2026";

  describe("Generación y validación de Token Opaco (RF-QR-04, RNF-SEC-08)", () => {
    it("genera tokens de 32 bytes de entropía con codificación segura para URL", () => {
      const { token, tokenHash } = generateQrToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe("string");
      // 32 bytes en base64url tiene 43 caracteres
      expect(token.length).toBeGreaterThanOrEqual(43);
      expect(tokenHash).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex
      expect(tokenHash).toBe(hashQrToken(token));
    });

    it("produce tokens impredecibles e independientes en llamadas consecutivas", () => {
      const tokenA = generateQrToken();
      const tokenB = generateQrToken();

      expect(tokenA.token).not.toBe(tokenB.token);
      expect(tokenA.tokenHash).not.toBe(tokenB.tokenHash);
    });

    it("certifica que el token opaco no contiene PII ni datos de salud (S4 / RF-QR-04/CA-01)", () => {
      const { token } = generateQrToken();
      expect(() => assertTokenContainsNoPiiOrHealthData(token)).not.toThrow();
    });

    it("rechaza si una cadena pretende pasar como token conteniendo correos, nombres o síntomas", () => {
      expect(() =>
        assertTokenContainsNoPiiOrHealthData("estudiante@unsch.edu.pe"),
      ).toThrow(/TOKEN_PII_LEAK/);

      expect(() =>
        assertTokenContainsNoPiiOrHealthData("token_con_ansiedad_moderada"),
      ).toThrow(/TOKEN_PII_LEAK/);

      expect(() =>
        assertTokenContainsNoPiiOrHealthData(
          "https://campusmente.unsch.edu.pe/qr/123",
        ),
      ).toThrow(/TOKEN_PII_LEAK/);
    });
  });

  describe("Cifrado Autenticado AES-256-GCM (DOC-22 §111, §125, S4)", () => {
    it("valida que la clave simétrica tenga exactamente 32 bytes (256 bits)", () => {
      expect(() => assertValidQrKey(validKey32)).not.toThrow();
      expect(() => assertValidQrKey(Buffer.from("short-key"))).toThrow(
        /INVALID_KEY_LENGTH/,
      );
      expect(() => assertValidQrKey("too-short-string-key")).toThrow(
        /INVALID_KEY_LENGTH/,
      );
    });

    it("cifra y descifra el token exitosamente recuperando el valor original", () => {
      const { token } = generateQrToken();
      const encrypted = encryptAes256Gcm(token, validKey32, keyId);

      expect(encrypted.keyId).toBe(keyId);
      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.nonce).toBeDefined();
      expect(encrypted.tag).toBeDefined();

      const decrypted = decryptAes256Gcm(encrypted, validKey32);
      expect(decrypted).toBe(token);
    });

    it("genera nonces únicos en cada operación de cifrado (nunca reutiliza nonce)", () => {
      const { token } = generateQrToken();
      const enc1 = encryptAes256Gcm(token, validKey32, keyId);
      const enc2 = encryptAes256Gcm(token, validKey32, keyId);

      expect(enc1.nonce).not.toBe(enc2.nonce);
      expect(enc1.ciphertext).not.toBe(enc2.ciphertext);
    });

    it("rechaza el descifrado si se utiliza una clave distinta (clave inválida rechazada / S4)", () => {
      const { token } = generateQrToken();
      const encrypted = encryptAes256Gcm(token, validKey32, keyId);

      expect(() => decryptAes256Gcm(encrypted, differentKey32)).toThrow(
        /AUTH_FAILED|Unsupported state or unable to authenticate data/,
      );
    });

    it("rechaza el descifrado si el auth tag fue alterado o corrompido (integridad GCM)", () => {
      const { token } = generateQrToken();
      const encrypted = encryptAes256Gcm(token, validKey32, keyId);

      // Corrompemos el tag
      const corruptedTag = Buffer.from(encrypted.tag, "hex");
      corruptedTag[0] = corruptedTag[0] ^ 0xff;
      const corruptedEnc = {
        ...encrypted,
        tag: corruptedTag.toString("hex"),
      };

      expect(() => decryptAes256Gcm(corruptedEnc, validKey32)).toThrow(
        /AUTH_FAILED|Unsupported state or unable to authenticate data/,
      );
    });

    it("rechaza el descifrado si el ciphertext fue manipulado", () => {
      const { token } = generateQrToken();
      const encrypted = encryptAes256Gcm(token, validKey32, keyId);

      const corruptedCiphertext = Buffer.from(encrypted.ciphertext, "hex");
      corruptedCiphertext[0] = corruptedCiphertext[0] ^ 0xff;
      const corruptedEnc = {
        ...encrypted,
        ciphertext: corruptedCiphertext.toString("hex"),
      };

      expect(() => decryptAes256Gcm(corruptedEnc, validKey32)).toThrow(
        /AUTH_FAILED|Unsupported state or unable to authenticate data/,
      );
    });
  });

  describe("Salvaguarda de no-logueado de canarios y secretos (S4 / RNF-SEC-01, RNF-SEC-10)", () => {
    it("enmascara tokens y ciphertexts canario en cadenas de texto para logs", () => {
      const canaryToken = "CANARY_TOKEN_9a8b7c6d5e4f3a2b1c0d";
      const canaryCiphertext = "CANARY_CIPHER_fe4d3c2b1a0f9e8d7c";
      const logLine = `Operación QR completada para token=${canaryToken} con payload=${canaryCiphertext}`;

      const sanitized = sanitizeLogString(logLine, [
        canaryToken,
        canaryCiphertext,
      ]);

      expect(sanitized).not.toContain(canaryToken);
      expect(sanitized).not.toContain(canaryCiphertext);
      expect(sanitized).toContain("[REDACTED_SECRET]");
    });
  });
});
