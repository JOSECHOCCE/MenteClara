import { describe, expect, it } from 'vitest';
import { Aes256GcmCryptoAdapter, CryptoError } from './aes256gcm-crypto.adapter';

const KEK_V1 = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const KEK_V2 = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';
const BACKUP_V1 = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
const BACKUP_V2 = '111122223333444455556666777788889999aaaabbbbccccddddeeeeffff0000';

describe('MC-INF-004 Aes256GcmCryptoAdapter (AES-256-GCM, Key Rotation, Argon2id & HMAC)', () => {
  it('encrypts with random 96-bit IV + version prefix and validates AAD & tampering', async () => {
    const crypto = new Aes256GcmCryptoAdapter({
      activeKeyVersion: 1,
      kekKeys: { 1: KEK_V1 },
      backupActiveKeyVersion: 1,
      backupKeys: { 1: BACKUP_V1 },
      auditHmacSecret: 'test-audit-hmac-secret-32-bytes!!',
      shortCodeHmacSecret: 'test-short-code-hmac-secret-32b!!',
    });

    const sample = 'Síntesis preclínica UNSCH: ansiedad académica + sueño irregulár 🧠';
    const cipherA = await crypto.encryptText(sample, 'context-pass:101');
    const cipherB = await crypto.encryptText(sample, 'context-pass:101');

    expect(cipherA).toMatch(/^v1:/);
    expect(cipherA).not.toBe(cipherB); // IV aleatorio por cifrado
    expect(cipherA).not.toContain('ansiedad');

    await expect(crypto.decryptText(cipherA, 'context-pass:101')).resolves.toBe(sample);
    await expect(crypto.decryptText(cipherA, 'context-pass:999')).rejects.toThrow(CryptoError);

    const parts = cipherA.split(':');
    const tamperedCipher = `${parts[0]}:${parts[1]}:${parts[2]}:${parts[3]?.slice(0, -2)}AA`;
    await expect(crypto.decryptText(tamperedCipher, 'context-pass:101')).rejects.toThrow(
      CryptoError,
    );
  });

  it('supports zero-downtime key rotation (v1 -> v2) preserving historical readability', async () => {
    const legacyCrypto = new Aes256GcmCryptoAdapter({
      activeKeyVersion: 1,
      kekKeys: { 1: KEK_V1 },
    });
    const legacyCipher = await legacyCrypto.encryptText('Dato clínico v1');

    const rotatedCrypto = new Aes256GcmCryptoAdapter({
      activeKeyVersion: 2,
      kekKeys: { 1: KEK_V1, 2: KEK_V2 },
    });
    const newCipher = await rotatedCrypto.encryptText('Dato clínico v2');

    expect(newCipher).toMatch(/^v2:/);
    await expect(rotatedCrypto.decryptText(legacyCipher)).resolves.toBe('Dato clínico v1');
    await expect(rotatedCrypto.decryptText(newCipher)).resolves.toBe('Dato clínico v2');
    await expect(rotatedCrypto.decryptText('v9:AAAA:BBBB:CCCC')).rejects.toThrow(CryptoError);
  });

  it('encrypts and verifies dedicated backup payloads (MCBK header + SHA-256 + rotation)', async () => {
    const v1Crypto = new Aes256GcmCryptoAdapter({
      kekKeys: { 1: KEK_V1 },
      backupActiveKeyVersion: 1,
      backupKeys: { 1: BACKUP_V1 },
    });

    const rawBackup = Buffer.from('SQL-GZIP-BINARY-BACKUP-CONTENT-12345', 'utf8');
    const sealed = await v1Crypto.encryptBackupPayload(rawBackup);

    expect(sealed.keyVersion).toBe(1);
    expect(sealed.encryptedBuffer.subarray(0, 4).toString('ascii')).toBe('MCBK');
    expect(sealed.checksumSha256).toBe(v1Crypto.sha256Hex(sealed.encryptedBuffer));
    expect(sealed.encryptedBuffer.includes(rawBackup)).toBe(false);

    const v2Crypto = new Aes256GcmCryptoAdapter({
      kekKeys: { 1: KEK_V1 },
      backupActiveKeyVersion: 2,
      backupKeys: { 1: BACKUP_V1, 2: BACKUP_V2 },
    });

    const restoredLegacy = await v2Crypto.decryptBackupPayload(sealed.encryptedBuffer);
    expect(restoredLegacy.equals(rawBackup)).toBe(true);

    const flipped = Buffer.from(sealed.encryptedBuffer);
    flipped[flipped.byteLength - 1] = (flipped[flipped.byteLength - 1] ?? 0) ^ 0xff;
    await expect(v2Crypto.decryptBackupPayload(flipped)).rejects.toThrow(CryptoError);
  });

  it('hashes passwords with Argon2id and signs/verifies HMAC-SHA256 digests timing-safely', async () => {
    const crypto = new Aes256GcmCryptoAdapter({
      kekKeys: { 1: KEK_V1 },
      auditHmacSecret: 'audit-secret-key-min-16',
      shortCodeHmacSecret: 'short-code-key-min-16',
    });

    const hash = await crypto.hashPassword('MenteClara#UNSCH2026');
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(crypto.verifyPassword('MenteClara#UNSCH2026', hash)).resolves.toBe(true);
    await expect(crypto.verifyPassword('WrongPassword!', hash)).resolves.toBe(false);
    await expect(crypto.verifyPassword('anything', 'not-a-valid-hash')).resolves.toBe(false);
    await expect(crypto.hashPassword('')).rejects.toThrow(CryptoError);

    const macAudit = crypto.hmacSha256('190.232.10.5', 'audit');
    const macShort = crypto.hmacSha256('190.232.10.5', 'short_code');
    expect(macAudit).toHaveLength(64);
    expect(macAudit).not.toBe(macShort);
    expect(crypto.verifyHmacSha256('190.232.10.5', macAudit, 'audit')).toBe(true);
    expect(crypto.verifyHmacSha256('190.232.10.5', macAudit, 'short_code')).toBe(false);
    expect(crypto.verifyHmacSha256('190.232.10.5', 'bad-len', 'audit')).toBe(false);
  });
});
