/** Token de inyección hexagonal para el puerto criptográfico y hashing. */
export const CRYPTO_PORT = Symbol('CRYPTO_PORT');

export type HmacPurpose = 'audit' | 'short_code' | 'ip';

export interface SealedBackupPayload {
  encryptedBuffer: Buffer;
  keyVersion: number;
  checksumSha256: string;
}

/**
 * Puerto hexagonal agnóstico para cifrado autenticado `AES-256-GCM` con rotación de claves,
 * hashing de contraseñas `Argon2id` y firmas `HMAC-SHA256`.
 */
export interface CryptoPort {
  getActiveKeyVersion(): number;
  getActiveBackupKeyVersion(): number;
  encryptText(plaintext: string, aad?: string): Promise<string>;
  decryptText(payload: string, aad?: string): Promise<string>;
  encryptBackupPayload(plaintext: Buffer | Uint8Array): Promise<SealedBackupPayload>;
  decryptBackupPayload(encryptedBuffer: Buffer | Uint8Array): Promise<Buffer>;
  hashPassword(plain: string): Promise<string>;
  verifyPassword(plain: string, hashed: string): Promise<boolean>;
  hmacSha256(value: string, purpose?: HmacPurpose): string;
  verifyHmacSha256(value: string, expectedHex: string, purpose?: HmacPurpose): boolean;
  sha256Hex(data: string | Buffer | Uint8Array): string;
}
