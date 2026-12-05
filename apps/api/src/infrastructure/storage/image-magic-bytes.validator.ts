import { AllowedImageMimeType, MAX_IMAGE_UPLOAD_BYTES } from '../../core/ports/storage.port';

export interface ImageValidationOptions {
  declaredContentType?: string;
  maxBytes?: number;
}

export interface ValidatedImageMetadata {
  mimeType: AllowedImageMimeType;
  extension: 'png' | 'jpg' | 'webp';
  sizeBytes: number;
}

/** Error lanzado cuando un archivo no supera la inspección binaria de firma mágica o tamaño. */
export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageValidationError';
  }
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

function hasPngSignature(bytes: Buffer): boolean {
  if (bytes.byteLength < PNG_SIGNATURE.length) {
    return false;
  }
  return PNG_SIGNATURE.every((expectedByte, index) => bytes[index] === expectedByte);
}

function hasJpegSignature(bytes: Buffer): boolean {
  if (bytes.byteLength < 4) {
    return false;
  }
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && (bytes[3] ?? 0) >= 0xc0;
}

function hasWebpSignature(bytes: Buffer): boolean {
  if (bytes.byteLength < 12) {
    return false;
  }
  return (
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function detectImageSignature(
  bytes: Buffer,
): { mimeType: AllowedImageMimeType; extension: 'png' | 'jpg' | 'webp' } | null {
  if (hasPngSignature(bytes)) {
    return { mimeType: 'image/png', extension: 'png' };
  }
  if (hasJpegSignature(bytes)) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }
  if (hasWebpSignature(bytes)) {
    return { mimeType: 'image/webp', extension: 'webp' };
  }
  return null;
}

/**
 * Valida una imagen inspeccionando exclusivamente sus bytes mágicos (PNG, JPEG o WebP)
 * y su tamaño máximo permitido, ignorando la extensión del archivo.
 */
export function validateImageBinary(
  input: Buffer | Uint8Array,
  options?: ImageValidationOptions,
): ValidatedImageMetadata {
  const bytes = Buffer.isBuffer(input)
    ? input
    : Buffer.from(input.buffer, input.byteOffset, input.byteLength);

  if (bytes.byteLength === 0) {
    throw new ImageValidationError('El archivo de imagen está vacío.');
  }

  const maxBytes = options?.maxBytes ?? MAX_IMAGE_UPLOAD_BYTES;
  if (bytes.byteLength > maxBytes) {
    throw new ImageValidationError(
      `La imagen excede el tamaño máximo permitido (${maxBytes} bytes).`,
    );
  }

  const detected = detectImageSignature(bytes);
  if (!detected) {
    throw new ImageValidationError(
      'Firma binaria no permitida. Solo se aceptan imágenes reales PNG, JPEG o WebP.',
    );
  }

  if (options?.declaredContentType) {
    const normalizedDeclared = options.declaredContentType.split(';')[0]?.trim().toLowerCase();
    if (normalizedDeclared !== detected.mimeType) {
      throw new ImageValidationError(
        `El tipo MIME declarado (${normalizedDeclared ?? ''}) no coincide con la firma binaria real (${detected.mimeType}).`,
      );
    }
  }

  return {
    mimeType: detected.mimeType,
    extension: detected.extension,
    sizeBytes: bytes.byteLength,
  };
}
