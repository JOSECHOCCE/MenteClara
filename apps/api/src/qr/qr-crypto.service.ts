import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import {
  generateQrToken,
  hashQrToken,
  encryptAes256Gcm,
  decryptAes256Gcm,
  assertTokenContainsNoPiiOrHealthData,
  sanitizeLogString,
  EncryptedQrPayload,
} from "@campusmente/contracts";
import crypto from "crypto";

/**
 * Servicio de criptografía simétrica y gestión de tokens opacos para Pase QR (CM-QRP-003 / CM-OPS-004)
 * AES-256-GCM, SHA-256, tokens de 32 bytes, Keyring backend y sanitización de canarios (DOC-22 §111, §125, S4).
 */
@Injectable()
export class QrCryptoService {
  private keyring: Map<string, Buffer> = new Map();
  private primaryKeyId: string;

  constructor() {
    this.primaryKeyId = process.env.QR_KEY_ID || "k-default-2026";

    // 1. Soporte de keyring estructurado en formato JSON (ej. QR_KEYRING='{"k-2025":"hex...","k-2026":"hex..."}')
    if (process.env.QR_KEYRING) {
      try {
        const parsed = JSON.parse(process.env.QR_KEYRING);
        for (const [kId, val] of Object.entries(parsed)) {
          if (typeof val === "string") {
            this.addKey(kId, val, kId === this.primaryKeyId);
          }
        }
      } catch {
        // Fallback a clave individual
      }
    }

    // 2. Soporte para clave individual predeterminada (retrocompatibilidad)
    const rawKey = process.env.QR_ENCRYPTION_KEY || process.env.SESSION_SECRET;
    if (rawKey && !this.keyring.has(this.primaryKeyId)) {
      this.addKey(this.primaryKeyId, rawKey, true);
    }
  }

  /**
   * Normaliza una clave en Buffer de 32 bytes para AES-256-GCM.
   */
  private normalizeKey(key: Buffer | string): Buffer {
    if (Buffer.isBuffer(key)) {
      return key.length === 32
        ? key
        : crypto.createHash("sha256").update(key).digest();
    }
    if (typeof key === "string") {
      if (key.length === 64 && /^[a-fA-F0-9]{64}$/.test(key)) {
        return Buffer.from(key, "hex");
      }
      if (Buffer.from(key).length === 32) {
        return Buffer.from(key);
      }
      return crypto.createHash("sha256").update(key).digest();
    }
    return Buffer.alloc(0);
  }

  /**
   * Obtiene la clave del keyring para un keyId específico, o falla seguro con 503 (S4 / DOC-22 §69).
   */
  private getKeyOrThrow(keyId: string): Buffer {
    if (!keyId || !this.keyring.has(keyId)) {
      throw new ServiceUnavailableException({
        code: "QR_CRYPTO_KEY_UNAVAILABLE",
        message: `El servicio de cifrado de pases QR no tiene disponible la clave requerida '${keyId || "UNSPECIFIED"}' (DOC-22 §69: ausencia de clave: 503 seguro).`,
      });
    }
    const key = this.keyring.get(keyId)!;
    if (!key || key.length !== 32) {
      throw new ServiceUnavailableException({
        code: "QR_CRYPTO_KEY_UNAVAILABLE",
        message: `La clave '${keyId}' no es válida para AES-256-GCM (debe tener 32 bytes) (DOC-22 §69: ausencia de clave: 503 seguro).`,
      });
    }
    return key;
  }

  /**
   * Agrega o actualiza una clave en el keyring criptográfico (CM-OPS-004 / S4).
   */
  addKey(keyId: string, key: Buffer | string, isPrimary = false): void {
    const keyBuf = this.normalizeKey(key);
    this.keyring.set(keyId, keyBuf);
    if (isPrimary || !this.primaryKeyId) {
      this.primaryKeyId = keyId;
    }
  }

  /**
   * Establece el ID de clave primaria activa para nuevos cifrados.
   */
  setPrimaryKey(keyId: string): void {
    if (!this.keyring.has(keyId)) {
      throw new ServiceUnavailableException({
        code: "QR_CRYPTO_KEY_UNAVAILABLE",
        message: `La clave '${keyId}' no existe en el keyring activo.`,
      });
    }
    this.primaryKeyId = keyId;
  }

  /**
   * Retira una clave del keyring (old-key retiro para verificar fallo seguro / Spec S4).
   */
  removeKey(keyId: string): void {
    this.keyring.delete(keyId);
    if (this.primaryKeyId === keyId) {
      const remaining = Array.from(this.keyring.keys());
      this.primaryKeyId = remaining[0] || "";
    }
  }

  /**
   * Verifica si una clave específica está presente en el keyring.
   */
  hasKey(keyId: string): boolean {
    return this.keyring.has(keyId);
  }

  /**
   * Retorna todos los identificadores de claves registrados en el keyring.
   */
  getKeyIds(): string[] {
    return Array.from(this.keyring.keys());
  }

  /**
   * Retorna el identificador de la clave primaria activa.
   */
  getPrimaryKeyId(): string {
    return this.primaryKeyId;
  }

  /**
   * Permite configurar o sobrescribir la clave criptográfica activa (para rotación y pruebas).
   */
  setKey(key: Buffer | string | null, keyId = "k-override"): void {
    if (!key) {
      this.keyring.delete(keyId);
      if (this.primaryKeyId === keyId) {
        this.primaryKeyId = "";
      }
    } else {
      this.addKey(keyId, key, true);
    }
  }

  /**
   * Genera un nuevo token opaco impredecible de 32 bytes de entropía y su hash SHA-256 (RF-QR-04/CA-02, CA-03).
   */
  generateToken(): { token: string; tokenHash: string } {
    return generateQrToken();
  }

  /**
   * Cifra el token con AES-256-GCM produciendo ciphertext, nonce, tag y keyId (S4).
   * Siempre utiliza la clave primaria activa a menos que se especifique un keyId objetivo.
   */
  encryptToken(token: string, targetKeyId?: string): EncryptedQrPayload {
    const keyId = targetKeyId || this.primaryKeyId;
    const key = this.getKeyOrThrow(keyId);
    assertTokenContainsNoPiiOrHealthData(token);
    return encryptAes256Gcm(token, key, keyId);
  }

  /**
   * Descifra el token con AES-256-GCM validando autenticidad (S4).
   * Si la clave indicada en encrypted.keyId no está en el keyring, falla de forma segura con 503.
   * Lanza excepción si el ciphertext/tag fueron manipulados.
   */
  decryptToken(encrypted: EncryptedQrPayload): string {
    const key = this.getKeyOrThrow(encrypted.keyId);
    return decryptAes256Gcm(encrypted, key);
  }

  /**
   * Genera el hash SHA-256 de búsqueda para indexación en base de datos.
   */
  hashToken(token: string): string {
    return hashQrToken(token);
  }

  /**
   * Verifica la correspondencia entre un token y su hash con comparación en tiempo constante.
   */
  verifyTokenAgainstHash(token: string, tokenHash: string): boolean {
    const computed = hashQrToken(token);
    if (computed.length !== tokenHash.length) return false;
    return crypto.timingSafeEqual(
      Buffer.from(computed, "hex"),
      Buffer.from(tokenHash, "hex"),
    );
  }

  /**
   * Sanitiza cualquier mensaje para logs impidiendo la filtración de canarios o secretos (S4).
   */
  sanitizeLog(message: string, secrets: string[]): string {
    return sanitizeLogString(message, secrets);
  }
}
