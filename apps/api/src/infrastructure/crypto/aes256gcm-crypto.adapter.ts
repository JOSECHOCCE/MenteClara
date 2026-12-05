import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { hash as hashArgon2, verify as verifyArgon2 } from '@node-rs/argon2';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { CryptoPort, HmacPurpose, SealedBackupPayload } from '../../core/ports/crypto.port';

export const CRYPTO_ADAPTER_OPTIONS = Symbol('CRYPTO_ADAPTER_OPTIONS');

export interface CryptoAdapterOptions {
  activeKeyVersion?: number;
  kekKeys?: Readonly<Record<number, string>>;
  backupActiveKeyVersion?: number;
  backupKeys?: Readonly<Record<number, string>>;
  auditHmacSecret?: string;
  shortCodeHmacSecret?: string;
}

/** Error lanzado ante fallos de configuración de claves, autenticación GCM o payload alterado. */
export class CryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CryptoError';
  }
}

const KEY_BYTES = 32;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const HEX_KEY_PATTERN = /^[0-9a-fA-F]{64}$/;
const HEX_SHA256_PATTERN = /^[0-9a-fA-F]{64}$/;
const BACKUP_MAGIC = Buffer.from('MCBK', 'ascii');
const BACKUP_HEADER_BYTES = 6; // 4 bytes magic + 2 bytes uint16BE keyVersion
const ARGON2ID_ALGORITHM = 2; // @node-rs/argon2 Argon2id numeric const enum

function parseAes256Key(rawKey: string, label: string): Buffer {
  const trimmed = rawKey.trim();
  if (!HEX_KEY_PATTERN.test(trimmed)) {
    throw new CryptoError(
      `La clave "${label}" debe tener exactamente 64 caracteres hexadecimales (32 bytes AES-256).`,
    );
  }
  return Buffer.from(trimmed, 'hex');
}

function parsePositiveVersion(explicit?: number, envKey?: string): number {
  if (explicit !== undefined) {
    if (!Number.isInteger(explicit) || explicit < 1) {
      throw new CryptoError('La versión activa de clave criptográfica debe ser un entero >= 1.');
    }
    return explicit;
  }
  const rawEnv = envKey ? process.env[envKey] : undefined;
  if (!rawEnv || rawEnv.trim().length === 0) {
    return 1;
  }
  const parsed = Number(rawEnv.trim());
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new CryptoError(`Variable ${envKey} inválida: "${rawEnv}".`);
  }
  return parsed;
}

function resolveVersionedKeyFromConfig(
  version: number,
  explicitMap: Readonly<Record<number, string>> | undefined,
  envPrefix: string,
): Buffer {
  const explicit = explicitMap?.[version];
  const envName = `${envPrefix}${version}`;
  const rawValue = explicit ?? process.env[envName];
  if (!rawValue || rawValue.trim().length === 0) {
    throw new CryptoError(`No existe clave configurada para ${envName} (versión ${version}).`);
  }
  const key = parseAes256Key(rawValue, envName);
  if (key.byteLength !== KEY_BYTES) {
    throw new CryptoError(`Tamaño de clave inválido para ${envName}.`);
  }
  return key;
}

/**
 * Adaptador criptográfico hexagonal con `AES-256-GCM`, versionado `v{N}:...`,
 * keyring separado para respaldos `MCBK`, `Argon2id` y `HMAC-SHA256`.
 */
@Injectable()
export class Aes256GcmCryptoAdapter implements CryptoPort {
  private readonly rawOptions: CryptoAdapterOptions;

  constructor(@Optional() @Inject(CRYPTO_ADAPTER_OPTIONS) options?: CryptoAdapterOptions) {
    this.rawOptions = options ?? {};
  }

  getActiveKeyVersion(): number {
    return parsePositiveVersion(this.rawOptions.activeKeyVersion, 'CRYPTO_ACTIVE_KEY_VERSION');
  }

  getActiveBackupKeyVersion(): number {
    if (this.rawOptions.backupActiveKeyVersion !== undefined) {
      return parsePositiveVersion(this.rawOptions.backupActiveKeyVersion);
    }
    if (process.env['BACKUP_ACTIVE_KEY_VERSION']) {
      return parsePositiveVersion(undefined, 'BACKUP_ACTIVE_KEY_VERSION');
    }
    return this.getActiveKeyVersion();
  }

  async encryptText(plaintext: string, aad?: string): Promise<string> {
    const version = this.getActiveKeyVersion();
    const key = resolveVersionedKeyFromConfig(version, this.rawOptions.kekKeys, 'CRYPTO_KEK_V');
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: AUTH_TAG_BYTES });
    cipher.setAAD(this.buildTextAad(version, aad));

    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return `v${version}:${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
  }

  async decryptText(payload: string, aad?: string): Promise<string> {
    const segments = payload.split(':');
    if (segments.length !== 4) {
      throw new CryptoError('Formato de payload cifrado inválido; se espera "vN:iv:tag:cipher".');
    }

    const versionMatch = /^v(\d+)$/.exec(segments[0] ?? '');
    if (!versionMatch) {
      throw new CryptoError(`Prefijo de versión criptográfica inválido: "${segments[0] ?? ''}".`);
    }

    const version = Number(versionMatch[1]);
    if (!Number.isInteger(version) || version < 1) {
      throw new CryptoError(`Versión criptográfica fuera de rango: ${version}.`);
    }

    const iv = Buffer.from(segments[1] ?? '', 'base64url');
    const authTag = Buffer.from(segments[2] ?? '', 'base64url');
    const ciphertext = Buffer.from(segments[3] ?? '', 'base64url');

    if (iv.byteLength !== IV_BYTES || authTag.byteLength !== AUTH_TAG_BYTES) {
      throw new CryptoError('Longitud de IV o AuthTag inválida para AES-256-GCM.');
    }

    const key = resolveVersionedKeyFromConfig(version, this.rawOptions.kekKeys, 'CRYPTO_KEK_V');

    try {
      const decipher = createDecipheriv('aes-256-gcm', key, iv, {
        authTagLength: AUTH_TAG_BYTES,
      });
      decipher.setAAD(this.buildTextAad(version, aad));
      decipher.setAuthTag(authTag);

      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      throw new CryptoError('Fallo al descifrar o autenticar el payload AES-256-GCM.');
    }
  }

  async encryptBackupPayload(plaintext: Buffer | Uint8Array): Promise<SealedBackupPayload> {
    const version = this.getActiveBackupKeyVersion();
    const key = resolveVersionedKeyFromConfig(
      version,
      this.rawOptions.backupKeys,
      'BACKUP_ENCRYPTION_KEY_V',
    );
    const header = Buffer.alloc(BACKUP_HEADER_BYTES);
    BACKUP_MAGIC.copy(header, 0);
    header.writeUInt16BE(version, 4);

    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: AUTH_TAG_BYTES });
    cipher.setAAD(header);

    const inputBuffer = Buffer.isBuffer(plaintext)
      ? plaintext
      : Buffer.from(plaintext.buffer, plaintext.byteOffset, plaintext.byteLength);

    const ciphertext = Buffer.concat([cipher.update(inputBuffer), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const encryptedBuffer = Buffer.concat([header, iv, authTag, ciphertext]);

    return {
      encryptedBuffer,
      keyVersion: version,
      checksumSha256: this.sha256Hex(encryptedBuffer),
    };
  }

  async decryptBackupPayload(encryptedBuffer: Buffer | Uint8Array): Promise<Buffer> {
    const buf = Buffer.isBuffer(encryptedBuffer)
      ? encryptedBuffer
      : Buffer.from(encryptedBuffer.buffer, encryptedBuffer.byteOffset, encryptedBuffer.byteLength);

    const minSize = BACKUP_HEADER_BYTES + IV_BYTES + AUTH_TAG_BYTES;
    if (buf.byteLength < minSize) {
      throw new CryptoError('Archivo de respaldo cifrado truncado o demasiado corto.');
    }

    const magic = buf.subarray(0, 4);
    if (!magic.equals(BACKUP_MAGIC)) {
      throw new CryptoError('Cabecera mágica de respaldo cifrado inválida (esperado MCBK).');
    }

    const header = buf.subarray(0, BACKUP_HEADER_BYTES);
    const version = buf.readUInt16BE(4);
    const ivStart = BACKUP_HEADER_BYTES;
    const tagStart = ivStart + IV_BYTES;
    const cipherStart = tagStart + AUTH_TAG_BYTES;

    const iv = buf.subarray(ivStart, tagStart);
    const authTag = buf.subarray(tagStart, cipherStart);
    const ciphertext = buf.subarray(cipherStart);
    const key = resolveVersionedKeyFromConfig(
      version,
      this.rawOptions.backupKeys,
      'BACKUP_ENCRYPTION_KEY_V',
    );

    try {
      const decipher = createDecipheriv('aes-256-gcm', key, iv, {
        authTagLength: AUTH_TAG_BYTES,
      });
      decipher.setAAD(header);
      decipher.setAuthTag(authTag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    } catch {
      throw new CryptoError('Fallo al autenticar o descifrar el respaldo AES-256-GCM.');
    }
  }

  async hashPassword(plain: string): Promise<string> {
    if (!plain || plain.length === 0) {
      throw new CryptoError('La contraseña no puede estar vacía.');
    }
    return hashArgon2(plain, {
      algorithm: ARGON2ID_ALGORITHM,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
  }

  async verifyPassword(plain: string, hashed: string): Promise<boolean> {
    if (!plain || !hashed || !hashed.startsWith('$argon2id$')) {
      return false;
    }
    try {
      return await verifyArgon2(hashed, plain);
    } catch {
      return false;
    }
  }

  hmacSha256(value: string, purpose: HmacPurpose = 'audit'): string {
    const secret = this.resolveHmacSecret(purpose);
    return createHmac('sha256', secret).update(value, 'utf8').digest('hex');
  }

  verifyHmacSha256(value: string, expectedHex: string, purpose: HmacPurpose = 'audit'): boolean {
    if (!HEX_SHA256_PATTERN.test(expectedHex)) {
      return false;
    }
    const actualHex = this.hmacSha256(value, purpose);
    return timingSafeEqual(
      Buffer.from(actualHex, 'hex'),
      Buffer.from(expectedHex.toLowerCase(), 'hex'),
    );
  }

  sha256Hex(data: string | Buffer | Uint8Array): string {
    if (typeof data === 'string') {
      return createHash('sha256').update(data, 'utf8').digest('hex');
    }
    return createHash('sha256').update(data).digest('hex');
  }

  private buildTextAad(version: number, aad?: string): Buffer {
    return Buffer.from(`mc-text:v${version}:${aad ?? ''}`, 'utf8');
  }

  private resolveHmacSecret(purpose: HmacPurpose): string {
    const candidate =
      purpose === 'short_code'
        ? (this.rawOptions.shortCodeHmacSecret ?? process.env['SHORT_CODE_HMAC_SECRET'])
        : (this.rawOptions.auditHmacSecret ?? process.env['AUDIT_HMAC_SECRET']);

    const trimmed = candidate?.trim() ?? '';
    if (trimmed.length < 16) {
      throw new CryptoError(
        `Secreto HMAC insuficiente o no configurado para propósito "${purpose}".`,
      );
    }
    return trimmed;
  }
}
