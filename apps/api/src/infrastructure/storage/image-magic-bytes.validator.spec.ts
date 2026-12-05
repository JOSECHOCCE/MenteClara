import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_UPLOAD_BYTES } from '../../core/ports/storage.port';
import { ImageValidationError, validateImageBinary } from './image-magic-bytes.validator';

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

const VALID_WEBP = Buffer.from([
  0x52,
  0x49,
  0x46,
  0x46, // RIFF
  0x24,
  0x00,
  0x00,
  0x00, // chunk size
  0x57,
  0x45,
  0x42,
  0x50, // WEBP
  0x56,
  0x50,
  0x38,
  0x20, // VP8
]);

describe('MC-INF-003 validateImageBinary (magic bytes guard)', () => {
  it('accepts valid PNG, JPEG and WebP signatures without relying on extension', () => {
    expect(validateImageBinary(VALID_PNG)).toEqual({
      mimeType: 'image/png',
      extension: 'png',
      sizeBytes: VALID_PNG.byteLength,
    });

    expect(validateImageBinary(VALID_JPEG, { declaredContentType: 'image/jpeg' })).toEqual({
      mimeType: 'image/jpeg',
      extension: 'jpg',
      sizeBytes: VALID_JPEG.byteLength,
    });

    expect(validateImageBinary(VALID_WEBP, { declaredContentType: 'image/webp' })).toEqual({
      mimeType: 'image/webp',
      extension: 'webp',
      sizeBytes: VALID_WEBP.byteLength,
    });
  });

  it('rejects PE/ELF executables, scripts and SVG payloads spoofed as images', () => {
    const peExecutable = Buffer.from('MZ\x90\x00This program cannot be run in DOS mode');
    const elfBinary = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00]);
    const svgPayload = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    const fakeRiffAvi = Buffer.from('RIFF\x24\x00\x00\x00AVI LIST');

    for (const malicious of [peExecutable, elfBinary, svgPayload, fakeRiffAvi]) {
      expect(() => validateImageBinary(malicious, { declaredContentType: 'image/png' })).toThrow(
        ImageValidationError,
      );
    }
  });

  it('rejects MIME spoofing when declaredContentType mismatches binary header', () => {
    expect(() => validateImageBinary(VALID_JPEG, { declaredContentType: 'image/png' })).toThrow(
      ImageValidationError,
    );
  });

  it('rejects empty buffers and files larger than 5 MB', () => {
    expect(() => validateImageBinary(Buffer.alloc(0))).toThrow(ImageValidationError);

    const oversized = Buffer.alloc(MAX_IMAGE_UPLOAD_BYTES + 1);
    VALID_PNG.copy(oversized, 0);
    expect(() => validateImageBinary(oversized)).toThrow(ImageValidationError);
  });
});
