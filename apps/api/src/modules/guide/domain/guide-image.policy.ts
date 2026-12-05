export type GuideAllowedImageMimeType = 'image/png' | 'image/jpeg' | 'image/webp';

export const GUIDE_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface InspectedGuideImage {
  mimeType: GuideAllowedImageMimeType;
  extension: 'png' | 'jpg' | 'webp';
  sizeBytes: number;
}

/** Error de dominio puro al rechazar firma mágica binaria, MIME o tamaño de imagen. */
export class GuideImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GuideImageValidationError';
  }
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

function hasPngSignature(bytes: Uint8Array): boolean {
  return bytes.byteLength >= PNG_MAGIC.length && PNG_MAGIC.every((b, idx) => bytes[idx] === b);
}

function hasJpegSignature(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 4 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    (bytes[3] ?? 0) >= 0xc0
  );
}

function hasWebpSignature(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) {
    return false;
  }
  const riff = String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0);
  const webp = String.fromCharCode(bytes[8] ?? 0, bytes[9] ?? 0, bytes[10] ?? 0, bytes[11] ?? 0);
  return riff === 'RIFF' && webp === 'WEBP';
}

/** Valida firma mágica real (`PNG`/`JPEG`/`WebP`) y límite de tamaño sin depender de extensiones. */
export function inspectGuideImageBinary(
  bytes: Uint8Array,
  declaredContentType?: string,
  maxBytes: number = GUIDE_MAX_IMAGE_BYTES,
): InspectedGuideImage {
  if (bytes.byteLength === 0) {
    throw new GuideImageValidationError('La imagen subida está vacía.');
  }
  if (bytes.byteLength > maxBytes) {
    throw new GuideImageValidationError(
      `La imagen excede el tamaño máximo permitido de ${maxBytes} bytes.`,
    );
  }

  let detected: { mimeType: GuideAllowedImageMimeType; extension: 'png' | 'jpg' | 'webp' } | null =
    null;
  if (hasPngSignature(bytes)) {
    detected = { mimeType: 'image/png', extension: 'png' };
  } else if (hasJpegSignature(bytes)) {
    detected = { mimeType: 'image/jpeg', extension: 'jpg' };
  } else if (hasWebpSignature(bytes)) {
    detected = { mimeType: 'image/webp', extension: 'webp' };
  }

  if (!detected) {
    throw new GuideImageValidationError(
      'Formato binario no permitido: solo se aceptan imágenes PNG, JPEG o WebP auténticas.',
    );
  }

  if (declaredContentType && declaredContentType.trim().length > 0) {
    const normalizedDeclared = declaredContentType.split(';')[0]?.trim().toLowerCase();
    if (normalizedDeclared !== detected.mimeType) {
      throw new GuideImageValidationError(
        `El tipo declarado (${normalizedDeclared}) no coincide con la firma binaria real (${detected.mimeType}).`,
      );
    }
  }

  return {
    mimeType: detected.mimeType,
    extension: detected.extension,
    sizeBytes: bytes.byteLength,
  };
}
