import {
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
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
 * Servicio de criptografía simétrica y gestión de tokens opacos para Pase QR (CM-QRP-003)
 * AES-256-GCM, SHA-256, tokens de 32 bytes y sanitización de canarios (DOC-22 §111, §125, S4).
 */
@Injectable()
export class QrCryptoService {
  private encryptionKey: Buffer;
  private keyId: string;

  constructor() {
    this.keyId = process.env.QR_KEY_ID || "k-default-2026";
    const rawKey = process.env.QR_ENCRYPTION_KEY || process.env.SESSION_SECRET;

    if (!rawKey) {
      this.encryptionKey = Buffer.alloc(0);
    } else if (rawKey.length === 64 && /^[a-fA-F0-9]{64}$/.test(rawKey)) {
      this.encryptionKey = Buffer.from(rawKey, "hex");
    } else if (Buffer.from(rawKey).length === 32) {
      this.encryptionKey = Buffer.from(rawKey);
    } else {
      // Derivar clave de 32 bytes de forma determinista usando SHA-256
      this.encryptionKey = crypto.createHash("sha256").update(rawKey).digest();
    }
  }

  /**
   * Permite configurar o sobrescribir la clave criptográfica activa (para rotación y pruebas).
   */
  setKey(key: Buffer | string | null, keyId = "k-override"): void {
    this.keyId = keyId;
    if (!key) {
      this.encryptionKey = Buffer.alloc(0);
    } else if (Buffer.isBuffer(key)) {
      this.encryptionKey = key;
    } else if (key.length === 64 && /^[a-fA-F0-9]{64}$/.test(key)) {
      this.encryptionKey = Buffer.from(key, "hex");
    } else if (Buffer.from(key).length === 32) {
      this.encryptionKey = Buffer.from(key);
    } else {
      this.encryptionKey = crypto.createHash("sha256").update(key).digest();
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
   */
  encryptToken(token: string): EncryptedQrPayload {
    this.assertKeyAvailable();
    assertTokenContainsNoPiiOrHealthData(token);
    return encryptAes256Gcm(token, this.encryptionKey, this.keyId);
  }

  /**
   * Descifra el token con AES-256-GCM validando autenticidad (S4).
   * Lanza excepción si la clave es inválida o el ciphertext/tag fueron manipulados.
   */
  decryptToken(encrypted: EncryptedQrPayload): string {
    this.assertKeyAvailable();
    return decryptAes256Gcm(encrypted, this.encryptionKey);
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

  private assertKeyAvailable(): void {
    if (!this.encryptionKey || this.encryptionKey.length !== 32) {
      throw new ServiceUnavailableException({
        code: "QR_CRYPTO_KEY_UNAVAILABLE",
        message:
          "El servicio de cifrado de pases QR no está disponible (DOC-22 §69: ausencia de clave: 503 seguro).",
      });
    }
  }
}
