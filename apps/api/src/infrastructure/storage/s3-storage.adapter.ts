import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Inject, Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import {
  PUBLIC_IMMUTABLE_CACHE_CONTROL,
  PrivateObjectStreamResult,
  StorageObjectSummary,
  StoragePort,
  UploadPrivateObjectInput,
  UploadPrivateObjectResult,
  UploadPublicAssetInput,
  UploadPublicAssetResult,
} from '../../core/ports/storage.port';
import { validateImageBinary } from './image-magic-bytes.validator';

export const S3_STORAGE_OPTIONS = Symbol('S3_STORAGE_OPTIONS');

export interface S3StorageOptions {
  endpoint?: string;
  region?: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  publicCdnUrl?: string;
  forcePathStyle?: boolean;
}

interface ResolvedS3Config {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicCdnUrl?: string;
  forcePathStyle: boolean;
}

const PRIVATE_NO_STORE_CACHE_CONTROL = 'private, no-store';

function trimTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

function resolveBooleanFlag(explicit?: boolean, envValue?: string): boolean {
  if (typeof explicit === 'boolean') {
    return explicit;
  }
  return envValue?.trim().toLowerCase() === 'true';
}

function hasUnsafePathSegments(rawPath: string): boolean {
  if (!rawPath || rawPath.includes('\0') || rawPath.includes('\\')) {
    return true;
  }
  const trimmed = rawPath.replace(/^\/+/, '');
  const withoutTrailing = trimmed.replace(/\/+$/, '');
  if (!withoutTrailing) {
    return true;
  }
  const segments = withoutTrailing.split('/');
  return segments.some((segment) => segment === '' || segment === '.' || segment === '..');
}

function normalizeObjectKey(rawKey: string, requiredPrefix?: 'public/' | 'private/'): string {
  const normalized = rawKey.trim().replace(/^\/+/, '');
  if (!normalized || normalized.endsWith('/') || hasUnsafePathSegments(normalized)) {
    throw new Error(`Clave de objeto S3 inválida o insegura: "${rawKey}".`);
  }
  if (requiredPrefix && !normalized.startsWith(requiredPrefix)) {
    throw new Error(
      `La clave S3 "${normalized}" debe permanecer dentro del prefijo "${requiredPrefix}".`,
    );
  }
  return normalized;
}

function normalizePrivatePrefix(rawPrefix: string): string {
  const normalized = rawPrefix.trim().replace(/^\/+/, '');
  if (!normalized || hasUnsafePathSegments(normalized)) {
    throw new Error(`Prefijo privado S3 inválido o inseguro: "${rawPrefix}".`);
  }
  if (!normalized.startsWith('private/')) {
    throw new Error(`El listado privado exige prefijo bajo "private/", recibido: "${normalized}".`);
  }
  return normalized;
}

async function collectReadableToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }
  return Buffer.concat(chunks);
}

async function normalizePrivateBody(
  body: Buffer | Uint8Array | Readable,
): Promise<Buffer | Uint8Array> {
  if (Buffer.isBuffer(body) || body instanceof Uint8Array) {
    return body;
  }
  return collectReadableToBuffer(body);
}

async function toNodeReadable(body: unknown, key: string): Promise<Readable> {
  if (!body) {
    throw new Error(`El objeto S3 "${key}" no devolvió cuerpo legible.`);
  }
  if (body instanceof Readable) {
    return body;
  }
  if (
    typeof body === 'object' &&
    'transformToByteArray' in body &&
    typeof (body as { transformToByteArray?: () => Promise<Uint8Array> }).transformToByteArray ===
      'function'
  ) {
    const bytes = await (
      body as { transformToByteArray: () => Promise<Uint8Array> }
    ).transformToByteArray();
    return Readable.from(Buffer.from(bytes));
  }
  throw new Error(`Tipo de stream no soportado al leer el objeto S3 "${key}".`);
}

/**
 * Adaptador S3 compatible con Cloudflare R2, Amazon S3 y MinIO mediante `@aws-sdk/client-s3`.
 */
@Injectable()
export class S3StorageAdapter implements StoragePort, OnModuleDestroy {
  private readonly rawOptions: S3StorageOptions;
  private client: S3Client | null = null;
  private resolvedConfig: ResolvedS3Config | null = null;

  constructor(@Optional() @Inject(S3_STORAGE_OPTIONS) options?: S3StorageOptions) {
    this.rawOptions = options ?? {};
  }

  async uploadPublicAsset(input: UploadPublicAssetInput): Promise<UploadPublicAssetResult> {
    const key = normalizeObjectKey(input.key, 'public/');
    const validated = validateImageBinary(input.body, {
      declaredContentType: input.contentType,
    });
    const cacheControl = input.cacheControl ?? PUBLIC_IMMUTABLE_CACHE_CONTROL;
    const { client, config } = this.ensureClient();

    const response = await client.send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: input.body,
        ContentType: validated.mimeType,
        CacheControl: cacheControl,
        ContentLength: validated.sizeBytes,
        Metadata: input.metadata,
      }),
    );

    return {
      key,
      publicUrl: this.buildPublicUrl(config, key),
      etag: response.ETag,
      contentType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      cacheControl,
    };
  }

  async uploadPrivateObject(input: UploadPrivateObjectInput): Promise<UploadPrivateObjectResult> {
    const key = normalizeObjectKey(input.key, 'private/');
    const contentType = input.contentType.trim();
    if (!contentType) {
      throw new Error('uploadPrivateObject requiere un Content-Type válido.');
    }

    const normalizedBody = await normalizePrivateBody(input.body);
    const sizeBytes = normalizedBody.byteLength;

    const { client, config } = this.ensureClient();
    const response = await client.send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: normalizedBody,
        ContentType: contentType,
        CacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
        ContentLength: sizeBytes,
        Metadata: input.metadata,
      }),
    );

    return {
      key,
      etag: response.ETag,
      sizeBytes,
      contentType,
    };
  }

  async getPrivateObjectStream(key: string): Promise<PrivateObjectStreamResult> {
    const normalizedKey = normalizeObjectKey(key, 'private/');
    const { client, config } = this.ensureClient();

    const response = await client.send(
      new GetObjectCommand({
        Bucket: config.bucket,
        Key: normalizedKey,
      }),
    );

    const stream = await toNodeReadable(response.Body, normalizedKey);
    return {
      key: normalizedKey,
      stream,
      contentType: response.ContentType,
      contentLength: response.ContentLength,
      etag: response.ETag,
      lastModified: response.LastModified,
      metadata: response.Metadata,
    };
  }

  async deleteObject(key: string): Promise<void> {
    const normalizedKey = normalizeObjectKey(key);
    const { client, config } = this.ensureClient();

    await client.send(
      new DeleteObjectCommand({
        Bucket: config.bucket,
        Key: normalizedKey,
      }),
    );
  }

  async listPrivateObjects(prefix: string): Promise<StorageObjectSummary[]> {
    const normalizedPrefix = normalizePrivatePrefix(prefix);
    const { client, config } = this.ensureClient();
    const results: StorageObjectSummary[] = [];
    let continuationToken: string | undefined;

    do {
      const response = await client.send(
        new ListObjectsV2Command({
          Bucket: config.bucket,
          Prefix: normalizedPrefix,
          ContinuationToken: continuationToken,
        }),
      );

      for (const entry of response.Contents ?? []) {
        if (!entry.Key) {
          continue;
        }
        results.push({
          key: entry.Key,
          sizeBytes: entry.Size ?? 0,
          lastModified: entry.LastModified,
          etag: entry.ETag,
        });
      }

      continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (continuationToken);

    return results;
  }

  async onModuleDestroy(): Promise<void> {
    this.client?.destroy();
    this.client = null;
  }

  private buildPublicUrl(config: ResolvedS3Config, key: string): string {
    if (config.publicCdnUrl) {
      return `${trimTrailingSlashes(config.publicCdnUrl)}/${key}`;
    }
    if (config.endpoint) {
      return `${trimTrailingSlashes(config.endpoint)}/${config.bucket}/${key}`;
    }
    return `https://${config.bucket}.s3.${config.region}.amazonaws.com/${key}`;
  }

  private ensureClient(): { client: S3Client; config: ResolvedS3Config } {
    if (this.client && this.resolvedConfig) {
      return { client: this.client, config: this.resolvedConfig };
    }

    const endpointRaw = (this.rawOptions.endpoint ?? process.env['S3_ENDPOINT'] ?? '').trim();
    const region = (this.rawOptions.region ?? process.env['S3_REGION'] ?? 'auto').trim() || 'auto';
    const bucket = (this.rawOptions.bucket ?? process.env['S3_BUCKET'] ?? '').trim();
    const accessKeyId = (
      this.rawOptions.accessKeyId ??
      process.env['S3_ACCESS_KEY_ID'] ??
      ''
    ).trim();
    const secretAccessKey = (
      this.rawOptions.secretAccessKey ??
      process.env['S3_SECRET_ACCESS_KEY'] ??
      ''
    ).trim();
    const publicCdnRaw = (
      this.rawOptions.publicCdnUrl ??
      process.env['S3_PUBLIC_CDN_URL'] ??
      ''
    ).trim();
    const forcePathStyle = resolveBooleanFlag(
      this.rawOptions.forcePathStyle,
      process.env['S3_FORCE_PATH_STYLE'],
    );

    if (!bucket || !accessKeyId || !secretAccessKey) {
      throw new Error(
        'Configuración S3 incompleta: S3_BUCKET, S3_ACCESS_KEY_ID y S3_SECRET_ACCESS_KEY son obligatorios.',
      );
    }

    const config: ResolvedS3Config = {
      endpoint: endpointRaw.length > 0 ? trimTrailingSlashes(endpointRaw) : undefined,
      region,
      bucket,
      accessKeyId,
      secretAccessKey,
      publicCdnUrl: publicCdnRaw.length > 0 ? trimTrailingSlashes(publicCdnRaw) : undefined,
      forcePathStyle,
    };

    this.client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: config.forcePathStyle,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    this.resolvedConfig = config;

    return { client: this.client, config };
  }
}
