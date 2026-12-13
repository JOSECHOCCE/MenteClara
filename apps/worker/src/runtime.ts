import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import type { Client } from 'pg';

export type Role = 'STUDENT' | 'PSYCHOLOGIST';
export type Context = ReturnType<typeof context>;
export class RequestFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
export function fail(status: number, code: string, message: string): never {
  throw new RequestFailure(status, code, message);
}
export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}
export const token = () => randomBytes(32).toString('base64url');
export const hash = (text: string) => createHash('sha256').update(text).digest('hex');
export function equal(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function context(
  db: Client,
  request: Request,
  body: unknown,
  secret: string,
  actor: { userId: string; role: Role },
  throttle: (scope: string, max: number, windowSeconds: number) => Promise<void>,
) {
  const url = new URL(request.url);
  const key = (purpose: string) =>
    createHmac('sha256', secret)
      .update('mc:v1:' + purpose)
      .digest();
  const hmac = (text: string, purpose = 'audit') =>
    createHmac('sha256', key('mac:' + purpose))
      .update(text)
      .digest('hex');
  const ipHash = hmac(request.headers.get('cf-connecting-ip') || 'unknown', 'ip');
  const encrypt = (text: string, aad = '') => {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key('text'), iv);
    cipher.setAAD(Buffer.from('mc-text:v1:' + aad));
    const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return 'v1:' + [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join(':');
  };
  const decrypt = (text: string, aad = '') => {
    const [version, iv, tag, data, extra] = text.split(':');
    if (version !== 'v1' || !iv || !tag || data === undefined || extra !== undefined)
      throw Error('Invalid envelope');
    const cipher = createDecipheriv('aes-256-gcm', key('text'), Buffer.from(iv, 'base64url'), {
      authTagLength: 16,
    });
    cipher.setAAD(Buffer.from('mc-text:v1:' + aad));
    cipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([cipher.update(Buffer.from(data, 'base64url')), cipher.final()]).toString(
      'utf8',
    );
  };
  const denied: unknown[][] = [];
  const record = async (values: unknown[]) => {
    await db.query(
      `INSERT INTO audit_logs(id,actor_user_id,actor_role,action,resource_type,resource_id,outcome,ip_hash)
      VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6,$7)`,
      values,
    );
  };
  const audit = async (
    action: string,
    resourceType: string,
    resourceId: string | null,
    outcome: 'SUCCESS' | 'DENIED' | 'ERROR' | 'FAILURE' = 'SUCCESS',
  ) => {
    const values = [
      actor.userId || null,
      actor.userId ? actor.role : null,
      action,
      resourceType,
      resourceId,
      outcome === 'FAILURE' ? 'ERROR' : outcome,
      ipHash,
    ];
    if (outcome === 'DENIED') denied.push(values);
    await record(values);
  };
  return {
    db,
    request,
    path: url.pathname,
    url,
    body,
    hash,
    hmac,
    encrypt,
    decrypt,
    ipHash,
    audit,
    get userId() {
      return actor.userId;
    },
    get role() {
      return actor.role;
    },
    replayDenied: async () => {
      for (const row of denied) await record(row);
    },
    limit: (scope: string, max: number, seconds: number) =>
      throttle(hmac(scope + ':' + (actor.userId || ipHash), 'rate'), max, seconds),
  };
}
