import crypto from "crypto";

// ==============================================================================
// Dominio QR / Criptografía Simétrica y Token Opaco (Bloque F5 / CM-QRP-003)
// AES-256-GCM, SHA-256, entropía de 32 bytes y aislamiento de PII (DOC-22 §111, §125)
// ==============================================================================

/**
 * Entropía criptográfica del token opaco del pase QR (32 bytes = 256 bits).
 */
export const QR_TOKEN_BYTES = 32;

/**
 * Longitud del Vector de Inicialización (Nonce) para AES-256-GCM (12 bytes = 96 bits, NIST SP 800-38D).
 */
export const QR_GCM_NONCE_BYTES = 12;

/**
 * Longitud de la etiqueta de autenticación (Tag) para AES-256-GCM (16 bytes = 128 bits).
 */
export const QR_GCM_TAG_BYTES = 16;

/**
 * Palabras clave y patrones prohibidos en tokens para prevenir filtración de datos de salud o identidad.
 */
const PROHIBITED_TOKEN_PATTERNS = [
  "@",
  "http://",
  "https://",
  "ansiedad",
  "depresion",
  "estres",
  "phq",
  "gad",
  "diagnostico",
  "sintoma",
  "score",
  "puntaje",
];

export interface QrTokenGenerationResult {
  token: string;
  tokenHash: string;
}

export interface EncryptedQrPayload {
  ciphertext: string;
  keyId: string;
  nonce: string;
  tag: string;
}

/**
 * Genera un token criptográficamente seguro y su hash SHA-256 para búsqueda indexada (RF-QR-04/CA-02, CA-03).
 */
export function generateQrToken(): QrTokenGenerationResult {
  let token = "";
  let isValid = false;
  // Bucle de resiliencia: garantiza que el token aleatorio generado no coincida por azar
  // con subcadenas prohibidas como 'gad' o 'phq' (RF-QR-04/CA-01, RNF-SEC-08/CA-01).
  while (!isValid) {
    const tokenBuffer = crypto.randomBytes(QR_TOKEN_BYTES);
    token = tokenBuffer.toString("base64url");
    try {
      assertTokenContainsNoPiiOrHealthData(token);
      isValid = true;
    } catch {
      isValid = false;
    }
  }
  const tokenHash = hashQrToken(token);
  return { token, tokenHash };
}

/**
 * Genera el hash SHA-256 determinista para indexación y búsqueda profesional del pase (DOC-22 §125).
 */
export function hashQrToken(token: string): string {
  return crypto.createHash("sha256").update(token.trim()).digest("hex");
}

/**
 * Certifica que el token opaco no contiene datos personales ni clínicos en texto plano (RF-QR-04/CA-01, RNF-SEC-08/CA-01).
 */
export function assertTokenContainsNoPiiOrHealthData(token: string): void {
  if (!token || typeof token !== "string") {
    throw new Error("TOKEN_PII_LEAK: Token must be a non-empty string");
  }

  const lower = token.toLowerCase();
  for (const pattern of PROHIBITED_TOKEN_PATTERNS) {
    if (lower.includes(pattern)) {
      throw new Error(
        `TOKEN_PII_LEAK: Token contains prohibited pattern or keyword "${pattern}"`,
      );
    }
  }

  // Comprobar que solo contenga caracteres válidos de base64url o hexadecimal (sin espacios ni símbolos de consulta)
  if (!/^[a-zA-Z0-9_\-]+$/.test(token)) {
    throw new Error(
      "TOKEN_PII_LEAK: Token contains invalid or suspicious characters outside safe URL format",
    );
  }
}

/**
 * Valida que la clave de cifrado simétrico tenga exactamente 32 bytes (256 bits).
 */
export function assertValidQrKey(key: Buffer | string): Buffer {
  let keyBuf: Buffer;
  if (Buffer.isBuffer(key)) {
    keyBuf = key;
  } else if (typeof key === "string") {
    // Si es un hex de 64 caracteres, lo convertimos a 32 bytes
    if (/^[a-fA-F0-9]{64}$/.test(key)) {
      keyBuf = Buffer.from(key, "hex");
    } else {
      keyBuf = Buffer.from(key, "utf8");
    }
  } else {
    throw new Error(
      "INVALID_KEY_LENGTH: Encryption key must be a Buffer or string",
    );
  }

  if (keyBuf.length !== 32) {
    throw new Error(
      `INVALID_KEY_LENGTH: QR symmetric encryption key must be exactly 32 bytes (256 bits), received ${keyBuf.length} bytes`,
    );
  }

  return keyBuf;
}

/**
 * Cifra el token con AES-256-GCM retornando ciphertext, nonce, tag y keyId (DOC-22 §111, S4).
 */
export function encryptAes256Gcm(
  plaintext: string,
  key: Buffer | string,
  keyId: string,
): EncryptedQrPayload {
  const keyBuf = assertValidQrKey(key);
  const nonce = crypto.randomBytes(QR_GCM_NONCE_BYTES);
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
 * Descifra un payload cifrado con AES-256-GCM verificando su autenticidad e integridad (S4).
 */
export function decryptAes256Gcm(
  data: EncryptedQrPayload,
  key: Buffer | string,
): string {
  const keyBuf = assertValidQrKey(key);
  const nonceBuf = Buffer.from(data.nonce, "hex");
  const tagBuf = Buffer.from(data.tag, "hex");

  const decipher = crypto.createDecipheriv("aes-256-gcm", keyBuf, nonceBuf);
  decipher.setAuthTag(tagBuf);

  try {
    let plaintext = decipher.update(data.ciphertext, "hex", "utf8");
    plaintext += decipher.final("utf8");
    return plaintext;
  } catch (err: any) {
    throw new Error(
      `AUTH_FAILED: AEAD authentication failed or invalid key: ${err?.message || "verification error"}`,
    );
  }
}

/**
 * Sanitiza mensajes de registro para evitar fuga de tokens canarios o ciphertexts (S4 / RNF-SEC-01, RNF-SEC-10).
 */
export function sanitizeLogString(
  text: string,
  knownSecrets: string[] = [],
): string {
  if (!text || typeof text !== "string") return "";

  let result = text;
  for (const secret of knownSecrets) {
    if (secret && typeof secret === "string" && secret.trim().length >= 8) {
      result = result.split(secret).join("[REDACTED_SECRET]");
    }
  }

  return result;
}
