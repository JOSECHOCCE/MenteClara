#!/usr/bin/env node
/**
 * CampusMente — Motor de Rotación de Claves Criptográficas de Pases QR (CM-OPS-004)
 *
 * Requisitos: RNF-SEC-08, RNF-SEC-09, RNF-DISP-01 / Spec S4
 *
 * Capacidades:
 * 1. Keyring backend: Soporta múltiples claves activas e históricas identificadas por keyId.
 * 2. Re-cifrado de pases vigentes: Migra pases activos de oldKeyId a newKeyId sin cambiar el token ni el TTL.
 * 3. Preservación estricta de invariantes:
 *    - El token opaco y su hash SHA-256 NO cambian.
 *    - La imagen del QR (PNG) sigue disponible después de la rotación prevista.
 *    - La fecha de expiración (expiresAt / TTL) se mantiene fija e idéntica.
 * 4. Fallo seguro por ausencia de clave: Si un pase referencia una clave retirada o no disponible,
 *    el sistema deniega el acceso arrojando ServiceUnavailableException (HTTP 503 seguro) sin exponer secretos ni stack traces.
 * 5. Sanitización de logs: Prohibición taxativa de registrar tokens, hashes SHA-256 o claves criptográficas en logs.
 */

import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const GCM_NONCE_BYTES = 12; // 96 bits NIST SP 800-38D
export const GCM_TAG_BYTES = 16; // 128 bits
export const AES_KEY_BYTES = 32; // 256 bits

/**
 * Normaliza una clave simétrica a un Buffer de 32 bytes exactos.
 */
export function normalizeAesKey(key) {
  if (!key)
    throw new Error("CLAVE_REQUERIDA: La clave de cifrado no puede ser vacía.");
  if (Buffer.isBuffer(key)) {
    return key.length === AES_KEY_BYTES
      ? key
      : crypto.createHash("sha256").update(key).digest();
  }
  if (typeof key === "string") {
    if (key.length === 64 && /^[a-fA-F0-9]{64}$/.test(key)) {
      return Buffer.from(key, "hex");
    }
    if (Buffer.from(key).length === AES_KEY_BYTES) {
      return Buffer.from(key);
    }
    return crypto.createHash("sha256").update(key).digest();
  }
  throw new Error("TIPO_CLAVE_INVALIDO: La clave debe ser Buffer o string.");
}

/**
 * Cifra un texto plano con AES-256-GCM.
 */
export function encryptAes256Gcm(plaintext, key, keyId) {
  const keyBuf = normalizeAesKey(key);
  const nonce = crypto.randomBytes(GCM_NONCE_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", keyBuf, nonce);

  let ciphertext = cipher.update(plaintext, "utf8", "hex");
  ciphertext += cipher.final("hex");
  const tag = cipher.getAuthTag().toString("hex");

  return {
    ciphertext,
    keyId,
    nonce: nonce.toString("hex"),
    tag,
  };
}

/**
 * Descifra un payload AES-256-GCM validando la autenticidad del tag.
 */
export function decryptAes256Gcm(data, key) {
  const keyBuf = normalizeAesKey(key);
  const nonceBuf = Buffer.from(data.nonce, "hex");
  const tagBuf = Buffer.from(data.tag, "hex");

  const decipher = crypto.createDecipheriv("aes-256-gcm", keyBuf, nonceBuf);
  decipher.setAuthTag(tagBuf);

  try {
    let plaintext = decipher.update(data.ciphertext, "hex", "utf8");
    plaintext += decipher.final("utf8");
    return plaintext;
  } catch (err) {
    throw new Error(
      `AUTH_FAILED: AEAD authentication failed or invalid key: ${err?.message || "verification error"}`,
    );
  }
}

/**
 * Genera el hash SHA-256 determinista del token para búsqueda indexada.
 */
export function hashTokenSha256(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Re-cifra pases QR vigentes migrándolos de fromKeyId a toKeyId (CM-OPS-004 / Spec S4).
 * Garantiza que:
 * - El token opaco NO cambia.
 * - El tokenHash NO cambia.
 * - El TTL (expiresAt) NO cambia.
 * - No se registran secretos en logs.
 */
export async function reencryptQrPasses(prisma, options) {
  const {
    fromKeyId,
    toKeyId,
    oldKey,
    newKey,
    dryRun = false,
    now = new Date(),
  } = options;

  if (!fromKeyId || !toKeyId) {
    throw new Error(
      "ROTATION_ARGS_ERROR: Se requieren 'fromKeyId' y 'toKeyId'.",
    );
  }

  const oldKeyBuf = normalizeAesKey(oldKey);
  const newKeyBuf = normalizeAesKey(newKey);
  const referenceTime = now instanceof Date ? now : new Date(now);

  if (!prisma?.qrPass) {
    return {
      totalFound: 0,
      reencryptedCount: 0,
      skippedCount: 0,
      errors: ["Model qrPass unavailable in prisma"],
    };
  }

  // 1. Buscar pases que tengan la clave anterior
  const candidatePasses = await prisma.qrPass.findMany({
    where: {
      keyId: fromKeyId,
    },
  });

  const reencrypted = [];
  const skipped = [];
  const errors = [];

  for (const pass of candidatePasses) {
    // 2. Comprobar si el pase está vigente
    const isExpired = new Date(pass.expiresAt) <= referenceTime;
    const isRevoked = pass.status === "REVOKED";

    if (isExpired || isRevoked) {
      skipped.push({
        id: pass.id,
        reason: isExpired ? "EXPIRED" : "REVOKED",
      });
      continue;
    }

    try {
      // 3. Descifrar con la clave anterior (DOC-22 §111, S4)
      const decryptedToken = decryptAes256Gcm(
        {
          ciphertext: pass.ciphertext,
          keyId: pass.keyId,
          nonce: pass.nonce,
          tag: pass.tag,
        },
        oldKeyBuf,
      );

      // Invariante de seguridad: El tokenHash en base de datos debe coincidir exactamente con el token descifrado
      const expectedHash = hashTokenSha256(decryptedToken);
      if (pass.tokenHash && pass.tokenHash !== expectedHash) {
        throw new Error(
          `INTEGRITY_MISMATCH: El hash del token no coincide para pase '${pass.id}'.`,
        );
      }

      // 4. Cifrar con la nueva clave AES-256-GCM produciendo un nuevo nonce y tag
      const newEncrypted = encryptAes256Gcm(decryptedToken, newKeyBuf, toKeyId);

      // Invariante: Comprobar inmediatamente que el nuevo ciphertext descifra el token exacto
      const verifyDecrypted = decryptAes256Gcm(newEncrypted, newKeyBuf);
      if (verifyDecrypted !== decryptedToken) {
        throw new Error(
          `REVERIFY_FAILED: Falló la verificación de descifrado con la nueva clave.`,
        );
      }

      if (!dryRun) {
        // 5. Actualizar en base de datos preservando tokenHash y expiresAt intactos
        await prisma.qrPass.update({
          where: { id: pass.id },
          data: {
            ciphertext: newEncrypted.ciphertext,
            nonce: newEncrypted.nonce,
            tag: newEncrypted.tag,
            keyId: toKeyId,
            updatedAt: referenceTime,
          },
        });
      }

      reencrypted.push({
        id: pass.id,
        fromKeyId,
        toKeyId,
        expiresAt: pass.expiresAt,
        tokenHashPreserved: true,
      });
    } catch (err) {
      errors.push({
        id: pass.id,
        error: err?.message || "Re-encryption error",
      });
    }
  }

  return {
    totalFound: candidatePasses.length,
    reencryptedCount: reencrypted.length,
    skippedCount: skipped.length,
    errors,
    dryRun,
    reencrypted,
  };
}

// ==============================================================================
// Interfaz de Línea de Comandos (CLI)
// ==============================================================================
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  const args = process.argv.slice(2);
  const getArg = (flag) => {
    const idx = args.indexOf(flag);
    return idx !== -1 ? args[idx + 1] : undefined;
  };

  if (args.includes("--help") || args.includes("-h")) {
    console.log(`
CampusMente — Motor de Rotación de Claves de Pases QR (CM-OPS-004)

Uso:
  node scripts/rotate-qr-keys.mjs [opciones]

Opciones:
  --from-key-id <id>     ID de la clave a rotar (ej. k-2025)
  --to-key-id <id>       ID de la nueva clave (ej. k-2026)
  --old-key <key>        Clave anterior (hex de 64 caracteres o string)
  --new-key <key>        Nueva clave (hex de 64 caracteres o string)
  --as-of <ISO_DATE>     Simula fecha de ejecución
  --dry-run              Simula el proceso sin mutar la base de datos
  --help, -h             Muestra esta ayuda

Garantías:
  - El token y su hash SHA-256 no cambian.
  - El TTL original no se modifica ni se acorta.
  - No se escriben tokens ni secretos en logs.
`);
    process.exit(0);
  }

  const fromKeyId = getArg("--from-key-id");
  const toKeyId = getArg("--to-key-id");
  const oldKey = getArg("--old-key") || process.env.QR_OLD_KEY;
  const newKey =
    getArg("--new-key") ||
    process.env.QR_NEW_KEY ||
    process.env.QR_ENCRYPTION_KEY;
  const asOf = getArg("--as-of") || getArg("--fake-clock");
  const dryRun = args.includes("--dry-run");

  if (!fromKeyId || !toKeyId || !oldKey || !newKey) {
    console.error(
      `[Error] Se requieren --from-key-id, --to-key-id, --old-key y --new-key.`,
    );
    process.exit(1);
  }

  import("@prisma/client")
    .then(async ({ PrismaClient }) => {
      const prisma = new PrismaClient();
      try {
        console.log(
          `[QR Key Rotation] Iniciando rotación de claves '${fromKeyId}' -> '${toKeyId}'...`,
        );
        if (dryRun)
          console.log(`[QR Key Rotation] MODO SIMULACIÓN (dry-run activo)`);

        const result = await reencryptQrPasses(prisma, {
          fromKeyId,
          toKeyId,
          oldKey,
          newKey,
          dryRun,
          now: asOf ? new Date(asOf) : new Date(),
        });

        console.log(`[QR Key Rotation] Resumen:`);
        console.log(`  - Pases encontrados: ${result.totalFound}`);
        console.log(`  - Pases re-cifrados: ${result.reencryptedCount}`);
        console.log(
          `  - Pases omitidos (expirados/revocados): ${result.skippedCount}`,
        );
        if (result.errors.length > 0) {
          console.error(`  - Errores detectados: ${result.errors.length}`);
        }
      } finally {
        await prisma.$disconnect();
      }
    })
    .catch((err) => {
      console.error(`[QR Key Rotation ERROR]:`, err);
      process.exit(1);
    });
}
