import type { Readable } from 'node:stream';

/** Token de inyección hexagonal para el puerto de Object Storage S3/CDN. */
export const STORAGE_PORT = Symbol('STORAGE_PORT');

/** Límite máximo de subida para imágenes de la Guía Visual (`RF-GUI-03`: 5 MiB). */
export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Cabecera recomendada para activos inmutables cacheados en Cloudflare R2 + CDN (`RNF-PERF-02`). */
export const PUBLIC_IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

/** Prefijos canónicos de separación entre activos CDN públicos y respaldos privados (`ADR-005`). */
export const STORAGE_PREFIXES = {
  PUBLIC_GUIDE: 'public/guide',
  PRIVATE_BACKUPS: 'private/backups',
} as const;

export type AllowedImageMimeType = 'image/png' | 'image/jpeg' | 'image/webp';

export interface UploadPublicAssetInput {
  key: string;
  body: Buffer | Uint8Array;
  contentType?: string;
  cacheControl?: string;
  metadata?: Record<string, string>;
}

export interface UploadPublicAssetResult {
  key: string;
  publicUrl: string;
  etag?: string;
  contentType: AllowedImageMimeType;
  sizeBytes: number;
  cacheControl: string;
}

export interface UploadPrivateObjectInput {
  key: string;
  body: Buffer | Uint8Array | Readable;
  contentType: string;
  metadata?: Record<string, string>;
}

export interface UploadPrivateObjectResult {
  key: string;
  etag?: string;
  sizeBytes?: number;
  contentType: string;
}

export interface PrivateObjectStreamResult {
  key: string;
  stream: Readable;
  contentType?: string;
  contentLength?: number;
  etag?: string;
  lastModified?: Date;
  metadata?: Record<string, string>;
}

export interface StorageObjectSummary {
  key: string;
  sizeBytes: number;
  lastModified?: Date;
  etag?: string;
}

/**
 * Puerto hexagonal agnóstico de proveedor para Object Storage compatible con S3
 * (Cloudflare R2, Amazon S3 o MinIO local).
 */
export interface StoragePort {
  uploadPublicAsset(input: UploadPublicAssetInput): Promise<UploadPublicAssetResult>;
  uploadPrivateObject(input: UploadPrivateObjectInput): Promise<UploadPrivateObjectResult>;
  getPrivateObjectStream(key: string): Promise<PrivateObjectStreamResult>;
  deleteObject(key: string): Promise<void>;
  listPrivateObjects(prefix: string): Promise<StorageObjectSummary[]>;
}
