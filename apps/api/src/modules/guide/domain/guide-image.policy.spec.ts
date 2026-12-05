import { describe, expect, it } from 'vitest';
import { GuideImageValidationError, inspectGuideImageBinary } from './guide-image.policy';

const SAMPLE_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const SAMPLE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const SAMPLE_WEBP = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
]);

describe('MC-IDN-003 inspectGuideImageBinary (pure domain policy)', () => {
  it('detects authentic PNG, JPEG and WebP magic headers', () => {
    expect(inspectGuideImageBinary(SAMPLE_PNG, 'image/png')).toEqual({
      mimeType: 'image/png',
      extension: 'png',
      sizeBytes: SAMPLE_PNG.byteLength,
    });
    expect(inspectGuideImageBinary(SAMPLE_JPEG, 'image/jpeg')).toEqual({
      mimeType: 'image/jpeg',
      extension: 'jpg',
      sizeBytes: SAMPLE_JPEG.byteLength,
    });
    expect(inspectGuideImageBinary(SAMPLE_WEBP, 'image/webp')).toEqual({
      mimeType: 'image/webp',
      extension: 'webp',
      sizeBytes: SAMPLE_WEBP.byteLength,
    });
  });

  it('rejects empty buffers, spoofed headers, MIME mismatches and oversized payloads', () => {
    expect(() => inspectGuideImageBinary(Buffer.alloc(0), 'image/png')).toThrow(
      GuideImageValidationError,
    );
    expect(() => inspectGuideImageBinary(Buffer.from('MZ-fake-exe'), 'image/png')).toThrow(
      GuideImageValidationError,
    );
    expect(() => inspectGuideImageBinary(SAMPLE_PNG, 'image/jpeg')).toThrow(
      GuideImageValidationError,
    );
    expect(() =>
      inspectGuideImageBinary(SAMPLE_PNG, 'image/png', SAMPLE_PNG.byteLength - 1),
    ).toThrow(GuideImageValidationError);
  });
});
