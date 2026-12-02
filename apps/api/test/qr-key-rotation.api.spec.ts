import { describe, it, expect, beforeEach, vi } from "vitest";
import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import { ServiceUnavailableException } from "@nestjs/common";
import { QrCryptoService } from "../src/qr/qr-crypto.service";
import {
  reencryptQrPasses,
  normalizeAesKey,
} from "../../../scripts/rotate-qr-keys.mjs";
import { hashQrToken } from "@campusmente/contracts";

const MONOREPO_ROOT = path.resolve(__dirname, "../../..");

describe("Rotación de Claves QR y Keyring Backend (CM-OPS-004 / Spec S4)", () => {
  let qrCryptoService: QrCryptoService;

  const keyOldId = "k-2025-q4";
  const keyNewId = "k-2026-q1";
  const keyOld32 = crypto.randomBytes(32);
  const keyNew32 = crypto.randomBytes(32);

  // Almacén simulado en memoria para prisma.qrPass
  let inMemoryQrPasses: Map<string, any>;
  let mockPrisma: any;

  beforeEach(() => {
    inMemoryQrPasses = new Map();

    qrCryptoService = new QrCryptoService();
    qrCryptoService.addKey(keyOldId, keyOld32, true);

    mockPrisma = {
      qrPass: {
        findMany: vi.fn(async ({ where }) => {
          const list = Array.from(inMemoryQrPasses.values());
          return list.filter((p) => {
            if (where.keyId && p.keyId !== where.keyId) return false;
            return true;
          });
        }),
        update: vi.fn(async ({ where, data }) => {
          const p = inMemoryQrPasses.get(where.id);
          if (p) {
            Object.assign(p, data);
            return p;
          }
          return null;
        }),
      },
    };
  });

  describe("1. Keyring Multiclave y Gestión de Claves Primarias", () => {
    it("S4/CA-01: Permite registrar múltiples claves en el keyring y descifrar pases de distintas generaciones", () => {
      // 1. Cifrar token con clave vieja
      const tokenOld = qrCryptoService.generateToken().token;
      const encryptedOld = qrCryptoService.encryptToken(tokenOld, keyOldId);
      expect(encryptedOld.keyId).toBe(keyOldId);

      // 2. Agregar clave nueva y establecerla como primaria
      qrCryptoService.addKey(keyNewId, keyNew32, true);
      expect(qrCryptoService.getPrimaryKeyId()).toBe(keyNewId);
      expect(qrCryptoService.getKeyIds()).toContain(keyOldId);
      expect(qrCryptoService.getKeyIds()).toContain(keyNewId);

      // 3. Cifrar token con clave nueva
      const tokenNew = qrCryptoService.generateToken().token;
      const encryptedNew = qrCryptoService.encryptToken(tokenNew); // usa la primaria keyNewId
      expect(encryptedNew.keyId).toBe(keyNewId);

      // 4. Descifrado transparente de ambos tokens en el mismo keyring
      expect(qrCryptoService.decryptToken(encryptedOld)).toBe(tokenOld);
      expect(qrCryptoService.decryptToken(encryptedNew)).toBe(tokenNew);
    });

    it("S4/CA-02: normalizeAesKey normaliza buffers y strings hex o derivables de 32 bytes", () => {
      const hexKey = crypto.randomBytes(32).toString("hex");
      const normalized = normalizeAesKey(hexKey);
      expect(normalized.length).toBe(32);

      const rawString = "clave-super-secreta-de-prueba";
      const derived = normalizeAesKey(rawString);
      expect(derived.length).toBe(32);

      expect(() => normalizeAesKey("")).toThrow(/CLAVE_REQUERIDA/);
    });
  });

  describe("2. Re-cifrado en Caliente de Pases Vigentes (reencryptQrPasses)", () => {
    it("S4/CA-03: Re-cifra pases vigentes: token y tokenHash se preservan intactos, TTL (expiresAt) es fijo", async () => {
      const passId = "pass-active-001";
      const { token, tokenHash } = qrCryptoService.generateToken();
      const encrypted = qrCryptoService.encryptToken(token, keyOldId);

      const originalExpiresAt = new Date("2026-11-15T12:00:00.000Z");
      const originalIssuedAt = new Date("2026-11-04T12:00:00.000Z");

      inMemoryQrPasses.set(passId, {
        id: passId,
        userId: "student-1",
        status: "ACTIVE",
        tokenHash,
        ciphertext: encrypted.ciphertext,
        nonce: encrypted.nonce,
        tag: encrypted.tag,
        keyId: keyOldId,
        expiresAt: originalExpiresAt,
        issuedAt: originalIssuedAt,
      });

      // Añadir la nueva clave al keyring del servicio
      qrCryptoService.addKey(keyNewId, keyNew32, true);

      // Ejecutar re-cifrado
      const rotationResult = await reencryptQrPasses(mockPrisma, {
        fromKeyId: keyOldId,
        toKeyId: keyNewId,
        oldKey: keyOld32,
        newKey: keyNew32,
        now: new Date("2026-11-04T13:00:00.000Z"),
      });

      expect(rotationResult.totalFound).toBe(1);
      expect(rotationResult.reencryptedCount).toBe(1);
      expect(rotationResult.errors.length).toBe(0);

      // Comprobar estado en base de datos
      const updatedPass = inMemoryQrPasses.get(passId);
      expect(updatedPass.keyId).toBe(keyNewId);
      expect(updatedPass.ciphertext).not.toBe(encrypted.ciphertext); // Cifrado con nueva clave y nonce

      // INVARIANTE 1: El token recuperado post-rotación es idéntico
      const recoveredToken = qrCryptoService.decryptToken({
        ciphertext: updatedPass.ciphertext,
        keyId: updatedPass.keyId,
        nonce: updatedPass.nonce,
        tag: updatedPass.tag,
      });
      expect(recoveredToken).toBe(token);

      // INVARIANTE 2: El tokenHash en base de datos NO cambia
      expect(updatedPass.tokenHash).toBe(tokenHash);

      // INVARIANTE 3: El TTL (expiresAt) se mantiene estrictamente fijo
      expect(updatedPass.expiresAt).toEqual(originalExpiresAt);
    });

    it("S4/CA-04: Omite de forma segura pases expirados o revocados sin re-cifrarlos inútilmente", async () => {
      const now = new Date("2026-11-04T12:00:00.000Z");

      // Pase expirado
      inMemoryQrPasses.set("pass-expired", {
        id: "pass-expired",
        status: "ACTIVE",
        keyId: keyOldId,
        expiresAt: new Date("2026-11-03T12:00:00.000Z"), // Ayer
        ciphertext: "cipher_exp",
      });

      // Pase revocado
      inMemoryQrPasses.set("pass-revoked", {
        id: "pass-revoked",
        status: "REVOKED",
        keyId: keyOldId,
        expiresAt: new Date("2026-11-10T12:00:00.000Z"),
        ciphertext: "cipher_rev",
      });

      const result = await reencryptQrPasses(mockPrisma, {
        fromKeyId: keyOldId,
        toKeyId: keyNewId,
        oldKey: keyOld32,
        newKey: keyNew32,
        now,
      });

      expect(result.totalFound).toBe(2);
      expect(result.reencryptedCount).toBe(0);
      expect(result.skippedCount).toBe(2);
    });

    it("S4/CA-05: El modo dry-run reporta los candidatos sin mutar la base de datos", async () => {
      const { token, tokenHash } = qrCryptoService.generateToken();
      const encrypted = qrCryptoService.encryptToken(token, keyOldId);

      inMemoryQrPasses.set("pass-dry-run", {
        id: "pass-dry-run",
        status: "ACTIVE",
        tokenHash,
        ciphertext: encrypted.ciphertext,
        nonce: encrypted.nonce,
        tag: encrypted.tag,
        keyId: keyOldId,
        expiresAt: new Date("2026-11-10T00:00:00.000Z"),
      });

      const result = await reencryptQrPasses(mockPrisma, {
        fromKeyId: keyOldId,
        toKeyId: keyNewId,
        oldKey: keyOld32,
        newKey: keyNew32,
        dryRun: true,
        now: new Date("2026-11-04T12:00:00.000Z"),
      });

      expect(result.dryRun).toBe(true);
      expect(result.reencryptedCount).toBe(1);

      // Comprobar que en memoria la base de datos NO fue mutada
      const record = inMemoryQrPasses.get("pass-dry-run");
      expect(record.keyId).toBe(keyOldId);
      expect(record.ciphertext).toBe(encrypted.ciphertext);
    });
  });

  describe("3. Disponibilidad Continua de la Imagen QR PNG (Spec S4)", () => {
    it("S4/CA-06: La imagen PNG generada antes y después de la rotación prevista es válida y contiene el mismo token", async () => {
      const { token } = qrCryptoService.generateToken();

      // 1. Imagen renderizada antes de rotación
      const pngBufferBefore = await QRCode.toBuffer(token, { type: "png" });
      expect(pngBufferBefore).toBeInstanceOf(Buffer);
      expect(pngBufferBefore.length).toBeGreaterThan(100);

      // 2. Re-cifrar token con nueva clave
      qrCryptoService.addKey(keyNewId, keyNew32, true);
      const reencrypted = qrCryptoService.encryptToken(token, keyNewId);

      // 3. Descifrar con nueva clave
      const recoveredToken = qrCryptoService.decryptToken(reencrypted);
      expect(recoveredToken).toBe(token);

      // 4. Imagen renderizada después de la rotación
      const pngBufferAfter = await QRCode.toBuffer(recoveredToken, {
        type: "png",
      });
      expect(pngBufferAfter).toBeInstanceOf(Buffer);

      // Ambas imágenes son generadas con el token idéntico y tienen contenido idéntico
      expect(Buffer.compare(pngBufferBefore, pngBufferAfter)).toBe(0);
    });
  });

  describe("4. Retiro de Clave Antigua y Fallo Seguro (Spec S4 / DOC-22 §69)", () => {
    it("S4/CA-07: Ausencia de clave falla seguro con 503 ServiceUnavailableException sin exponer secretos", () => {
      const token = qrCryptoService.generateToken().token;
      qrCryptoService.addKey("k-retired-key", crypto.randomBytes(32));
      const encryptedWithRetiredKey = qrCryptoService.encryptToken(
        token,
        "k-retired-key",
      );

      // Retirar la clave del keyring
      qrCryptoService.removeKey("k-retired-key");
      expect(qrCryptoService.hasKey("k-retired-key")).toBe(false);

      // Intento de descifrado con clave ausente/retirada
      expect(() =>
        qrCryptoService.decryptToken(encryptedWithRetiredKey),
      ).toThrow(ServiceUnavailableException);

      try {
        qrCryptoService.decryptToken(encryptedWithRetiredKey);
      } catch (err: any) {
        expect(err.getStatus()).toBe(503);
        const response = err.getResponse();
        expect(response.code).toBe("QR_CRYPTO_KEY_UNAVAILABLE");
        // No expone el token ni la clave
        expect(JSON.stringify(response)).not.toContain(token);
        expect(JSON.stringify(response)).not.toContain(
          keyOld32.toString("hex"),
        );
      }
    });

    it("S4/CA-08: Procedimiento operacional documentado existe en docs/operacion/", () => {
      const docPath = path.resolve(
        MONOREPO_ROOT,
        "docs/operacion/procedimiento-rotacion-claves-qr.md",
      );
      expect(fs.existsSync(docPath)).toBe(true);
      const content = fs.readFileSync(docPath, "utf-8");
      expect(content).toContain("PROC-OPS-004-KEY");
      expect(content).toContain("Keyring");
      expect(content).toContain("Re-cifrado en Caliente");
      expect(content).toContain("Old-Key");
      expect(content).toContain("503");
    });
  });
});
