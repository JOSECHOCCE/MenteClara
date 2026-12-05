import { createHash } from 'node:crypto';
import http from 'node:http';
import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import {
  PUBLIC_IMMUTABLE_CACHE_CONTROL,
  STORAGE_PORT,
  StoragePort,
} from '../../src/core/ports/storage.port';
import { ImageValidationError } from '../../src/infrastructure/storage/image-magic-bytes.validator';
import { S3StorageAdapter } from '../../src/infrastructure/storage/s3-storage.adapter';

interface StoredS3Object {
  body: Buffer;
  contentType: string;
  cacheControl?: string;
  etag: string;
  lastModified: Date;
  metadata: Record<string, string>;
}

interface RecordedWireRequest {
  method: string;
  url: string;
  authorization?: string;
  cacheControl?: string;
  contentType?: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function readStreamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }
  return Buffer.concat(chunks);
}

class EphemeralS3HttpServer {
  readonly objects = new Map<string, StoredS3Object>();
  readonly requests: RecordedWireRequest[] = [];
  private server: http.Server | null = null;
  private endpointUrl = '';

  constructor(private readonly expectedBucket: string) {}

  get endpoint(): string {
    return this.endpointUrl;
  }

  async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });

    await new Promise<void>((resolve) => {
      this.server?.listen(0, '127.0.0.1', () => resolve());
    });

    const address = this.server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to bind ephemeral S3 test server');
    }
    this.endpointUrl = `http://127.0.0.1:${address.port}`;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => {
      this.server?.close(() => resolve());
    });
    this.server = null;
  }

  reset(): void {
    this.objects.clear();
    this.requests.length = 0;
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    this.requests.push({
      method: req.method ?? 'GET',
      url: parsedUrl.pathname + parsedUrl.search,
      authorization:
        typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
      cacheControl:
        typeof req.headers['cache-control'] === 'string' ? req.headers['cache-control'] : undefined,
      contentType:
        typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : undefined,
    });

    const segments = parsedUrl.pathname.replace(/^\/+/, '').split('/');
    const bucket = decodeURIComponent(segments[0] ?? '');
    const key = segments.slice(1).map(decodeURIComponent).join('/');

    if (bucket !== this.expectedBucket) {
      res.writeHead(404, { 'content-type': 'application/xml' });
      res.end('<Error><Code>NoSuchBucket</Code></Error>');
      return;
    }

    if (req.method === 'GET' && key === '' && parsedUrl.searchParams.get('list-type') === '2') {
      const prefix = parsedUrl.searchParams.get('prefix') ?? '';
      const token = parsedUrl.searchParams.get('continuation-token');
      const maxKeys = Math.min(2, Number(parsedUrl.searchParams.get('max-keys') ?? '1000'));
      const matching = [...this.objects.entries()]
        .filter(([objKey]) => objKey.startsWith(prefix))
        .sort(([a], [b]) => a.localeCompare(b));

      const startIndex = token ? Number(token) : 0;
      const slice = matching.slice(startIndex, startIndex + maxKeys);
      const nextIndex = startIndex + slice.length;
      const isTruncated = nextIndex < matching.length;

      const contentsXml = slice
        .map(
          ([objKey, obj]) => `<Contents>
  <Key>${escapeXml(objKey)}</Key>
  <LastModified>${obj.lastModified.toISOString()}</LastModified>
  <ETag>${escapeXml(obj.etag)}</ETag>
  <Size>${obj.body.byteLength}</Size>
</Contents>`,
        )
        .join('');

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <Name>${escapeXml(bucket)}</Name>
  <Prefix>${escapeXml(prefix)}</Prefix>
  <KeyCount>${slice.length}</KeyCount>
  <MaxKeys>${maxKeys}</MaxKeys>
  <IsTruncated>${isTruncated}</IsTruncated>
  ${isTruncated ? `<NextContinuationToken>${nextIndex}</NextContinuationToken>` : ''}
  ${contentsXml}
</ListBucketResult>`;

      res.writeHead(200, { 'content-type': 'application/xml' });
      res.end(xml);
      return;
    }

    if (req.method === 'PUT' && key.length > 0) {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
      }
      const body = Buffer.concat(chunks);
      const md5 = createHash('md5').update(body).digest('hex');
      const etag = `"${md5}"`;

      const metadata: Record<string, string> = {};
      for (const [headerName, headerValue] of Object.entries(req.headers)) {
        if (headerName.startsWith('x-amz-meta-') && typeof headerValue === 'string') {
          metadata[headerName.slice('x-amz-meta-'.length)] = headerValue;
        }
      }

      this.objects.set(key, {
        body,
        contentType:
          typeof req.headers['content-type'] === 'string'
            ? req.headers['content-type']
            : 'application/octet-stream',
        cacheControl:
          typeof req.headers['cache-control'] === 'string'
            ? req.headers['cache-control']
            : undefined,
        etag,
        lastModified: new Date(),
        metadata,
      });

      res.writeHead(200, { ETag: etag });
      res.end();
      return;
    }

    if (req.method === 'GET' && key.length > 0) {
      const stored = this.objects.get(key);
      if (!stored) {
        res.writeHead(404, { 'content-type': 'application/xml' });
        res.end(`<Error><Code>NoSuchKey</Code><Key>${escapeXml(key)}</Key></Error>`);
        return;
      }

      const headers: Record<string, string | number> = {
        'content-type': stored.contentType,
        'content-length': stored.body.byteLength,
        etag: stored.etag,
        'last-modified': stored.lastModified.toUTCString(),
      };
      if (stored.cacheControl) {
        headers['cache-control'] = stored.cacheControl;
      }
      for (const [metaKey, metaValue] of Object.entries(stored.metadata)) {
        headers[`x-amz-meta-${metaKey}`] = metaValue;
      }

      res.writeHead(200, headers);
      res.end(stored.body);
      return;
    }

    if (req.method === 'DELETE' && key.length > 0) {
      this.objects.delete(key);
      res.writeHead(204);
      res.end();
      return;
    }

    res.writeHead(400);
    res.end();
  }
}

const PNG_SAMPLE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0xca, 0xfe, 0xba, 0xbe,
]);

const WEBP_SAMPLE = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x1c, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

const JPEG_SAMPLE = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xaa, 0xbb,
]);

describe('MC-INF-003 S3StorageAdapter (StoragePort real HTTP + AWS SDK S3)', () => {
  const bucket = 'menteclara-unsch-test';
  const s3Server = new EphemeralS3HttpServer(bucket);
  let adapter: S3StorageAdapter;

  beforeAll(async () => {
    await s3Server.start();
    adapter = new S3StorageAdapter({
      endpoint: s3Server.endpoint,
      region: 'auto',
      bucket,
      accessKeyId: 'test-r2-access-key',
      secretAccessKey: 'test-r2-secret-key',
      publicCdnUrl: 'https://cdn.menteclara.unsch.pe/',
      forcePathStyle: true,
    });
  });

  beforeEach(() => {
    s3Server.reset();
  });

  afterAll(async () => {
    await adapter.onModuleDestroy();
    await s3Server.stop();
  });

  it('uploads valid public assets via @aws-sdk/client-s3 with Cache-Control: immutable and clean CDN URL', async () => {
    const result = await adapter.uploadPublicAsset({
      key: '/public/guide/paso-1-bienestar.png',
      body: PNG_SAMPLE,
      metadata: { step: '1' },
    });

    expect(result.key).toBe('public/guide/paso-1-bienestar.png');
    expect(result.publicUrl).toBe(
      'https://cdn.menteclara.unsch.pe/public/guide/paso-1-bienestar.png',
    );
    expect(result.contentType).toBe('image/png');
    expect(result.cacheControl).toBe(PUBLIC_IMMUTABLE_CACHE_CONTROL);
    expect(result.sizeBytes).toBe(PNG_SAMPLE.byteLength);
    expect(result.etag).toBeTruthy();

    const stored = s3Server.objects.get('public/guide/paso-1-bienestar.png');
    expect(stored).toBeDefined();
    expect(stored?.body.equals(PNG_SAMPLE)).toBe(true);
    expect(stored?.cacheControl).toBe('public, max-age=31536000, immutable');
    expect(stored?.contentType).toBe('image/png');
    expect(stored?.metadata['step']).toBe('1');

    const putReq = s3Server.requests.find((r) => r.method === 'PUT');
    expect(putReq?.authorization).toMatch(/^AWS4-HMAC-SHA256 /);

    const webpRes = await adapter.uploadPublicAsset({
      key: 'public/guide/paso-2.webp',
      body: WEBP_SAMPLE,
      contentType: 'image/webp',
    });
    expect(webpRes.contentType).toBe('image/webp');

    const jpegRes = await adapter.uploadPublicAsset({
      key: 'public/guide/paso-3.jpg',
      body: JPEG_SAMPLE,
      contentType: 'image/jpeg',
    });
    expect(jpegRes.contentType).toBe('image/jpeg');
  });

  it('rejects spoofed executables renamed to .png and illegal keys before touching S3', async () => {
    const spoofedExe = Buffer.from('MZ\x90\x00fake-executable-renamed-as-png');

    await expect(
      adapter.uploadPublicAsset({
        key: 'public/guide/malware.png',
        body: spoofedExe,
        contentType: 'image/png',
      }),
    ).rejects.toThrow(ImageValidationError);

    await expect(
      adapter.uploadPublicAsset({
        key: 'private/backups/secret.png',
        body: PNG_SAMPLE,
      }),
    ).rejects.toThrow(/public\//);

    await expect(
      adapter.uploadPublicAsset({
        key: 'public/guide/../escape.png',
        body: PNG_SAMPLE,
      }),
    ).rejects.toThrow();

    expect(s3Server.requests).toHaveLength(0);
    expect(s3Server.objects.size).toBe(0);
  });

  it('uploads, streams, paginates lists and deletes encrypted private backup objects', async () => {
    const payload1 = Buffer.from('AES-GCM-CIPHERTEXT-DAY-1');
    const payload2 = Buffer.from('AES-GCM-CIPHERTEXT-DAY-2');
    const payload3 = Buffer.from('AES-GCM-CIPHERTEXT-DAY-3');

    await adapter.uploadPrivateObject({
      key: 'private/backups/postgres/2026-12-01.sql.gz.enc',
      body: payload1,
      contentType: 'application/octet-stream',
      metadata: { sha256: 'abc123' },
    });
    await adapter.uploadPrivateObject({
      key: 'private/backups/postgres/2026-12-02.sql.gz.enc',
      body: payload2,
      contentType: 'application/octet-stream',
    });
    const streamUploadRes = await adapter.uploadPrivateObject({
      key: 'private/backups/postgres/2026-12-03.sql.gz.enc',
      body: Readable.from([payload3]),
      contentType: 'application/octet-stream',
    });
    expect(streamUploadRes.sizeBytes).toBe(payload3.byteLength);

    const putReq = s3Server.requests.find((r) => r.method === 'PUT');
    expect(putReq?.cacheControl).toBe('private, no-store');

    const streamResult = await adapter.getPrivateObjectStream(
      'private/backups/postgres/2026-12-01.sql.gz.enc',
    );
    expect(streamResult.contentType).toBe('application/octet-stream');
    expect(streamResult.contentLength).toBe(payload1.byteLength);
    expect(streamResult.metadata?.['sha256']).toBe('abc123');

    const downloaded = await readStreamToBuffer(streamResult.stream);
    expect(downloaded.equals(payload1)).toBe(true);

    const downloadedStreamUpload = await readStreamToBuffer(
      (await adapter.getPrivateObjectStream('private/backups/postgres/2026-12-03.sql.gz.enc'))
        .stream,
    );
    expect(downloadedStreamUpload.equals(payload3)).toBe(true);

    // El servidor de prueba pagina de a 2 objetos; debe recuperar los 3 vía ContinuationToken
    const listed = await adapter.listPrivateObjects('private/backups/postgres/');
    expect(listed.map((item) => item.key)).toEqual([
      'private/backups/postgres/2026-12-01.sql.gz.enc',
      'private/backups/postgres/2026-12-02.sql.gz.enc',
      'private/backups/postgres/2026-12-03.sql.gz.enc',
    ]);
    expect(listed[0]?.sizeBytes).toBe(payload1.byteLength);

    await adapter.deleteObject('private/backups/postgres/2026-12-02.sql.gz.enc');
    await expect(
      adapter.getPrivateObjectStream('private/backups/postgres/2026-12-02.sql.gz.enc'),
    ).rejects.toThrow();

    await expect(adapter.listPrivateObjects('public/guide/')).rejects.toThrow(/private\//);
  });

  it('wires STORAGE_PORT through NestJS AppModule DI without opening connections on boot', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();

    const injectedStorage: StoragePort = moduleRef.get<StoragePort>(STORAGE_PORT);
    expect(injectedStorage).toBeDefined();

    await moduleRef.close();
  });
});
