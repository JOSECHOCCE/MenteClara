import {
  ACTIVE_CONSENT_VERSION,
  AcceptConsentRequestSchema,
  AuthenticatedUserSchema,
  LoginRequestSchema,
  RegisterStudentRequestSchema,
  PasswordResetRequestSchema,
  PasswordResetConfirmRequestSchema,
} from '@campusmente/contracts';
import { z } from 'zod';
import { type Context, fail, json, token } from './runtime';

const V = ACTIVE_CONSENT_VERSION;
const base = '/api/v1/auth/';
const disclaimer = {
  preventiveOrientationOnly:
    'MenteClara realiza orientación preventiva. La evaluación no es un diagnóstico médico.',
  aiSafeProcessing:
    'La orientación asistida requiere tu autorización y excluye las evaluaciones con alerta de crisis.',
  anonymizedStatsOptional: 'La participación en estadísticas anonimizadas es opcional.',
};
const profile = RegisterStudentRequestSchema.pick({
  displayAlias: true,
  schoolId: true,
  academicCycle: true,
})
  .required()
  .strict();
const professional = z
  .object({
    displayAlias: z.string().trim().min(2).max(120),
    professionalLicense: z
      .string()
      .trim()
      .regex(/^\d{1,24}$/)
      .nullable(),
  })
  .strict();
const change = z
  .object({ currentPassword: z.string().min(1).max(128), password: z.string().min(10).max(128) })
  .strict()
  .refine((d) => d.currentPassword !== d.password);

export const cookie = (name: string, value: string, ttl: number) =>
  name + '=' + value + '; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=' + ttl;

export async function current(ctx: Context, id = ctx.userId) {
  const result = await ctx.db.query(
    `SELECT u.id,u.email,u.role,u.status,u.display_alias AS "displayAlias",
      u.school_id AS "schoolId",u.academic_cycle AS "academicCycle",
      CASE WHEN s.id IS NOT NULL THEN json_build_object('id',s.id,'code',s.code,'name',s.name,
        'facultyCode',f.code,'facultyName',f.name) END AS school,
      EXISTS(SELECT 1 FROM consents WHERE user_id=u.id AND version=$2 AND accepted_screening
        AND accepted_ai_processing AND revoked_at IS NULL) AS "hasActiveConsent"
      FROM users u LEFT JOIN schools s ON s.id=u.school_id LEFT JOIN faculties f ON f.id=s.faculty_id
      WHERE u.id=$1 AND u.status='ACTIVE'`,
    [id, V],
  );
  if (!result.rowCount) fail(401, 'UNAUTHENTICATED', 'Cuenta no disponible.');
  return AuthenticatedUserSchema.parse(result.rows[0]);
}

async function school(ctx: Context, id: string) {
  const valid = await ctx.db.query(
    `SELECT s.id FROM schools s JOIN faculties f ON s.faculty_id=f.id
    WHERE s.id=$1 AND s.is_active AND f.is_active`,
    [id],
  );
  if (!valid.rowCount) fail(400, 'VALIDATION_ERROR', 'Selecciona una escuela activa.');
}

// Neon demo credentials are versioned separately. The Worker never rewrites Nest Argon2id hashes.
const passwordInput = (ctx: Context, plain: string) => ctx.hmac(plain, 'password-v1');
const digest = (n: number) => "'mc1:' || crypt($" + n + "::text, gen_salt('bf',12))";
const matches = (n: number) =>
  "password_hash LIKE 'mc1:$2a$%' AND substring(password_hash from 5) = crypt($" +
  n +
  '::text,substring(password_hash from 5))';

export type Mail = { BREVO_API_KEY?: string; BREVO_FROM?: string; APP_URL?: string };

export async function recovery(
  ctx: Context,
  mail: Mail,
  queue: (task: () => Promise<void>) => void,
) {
  const { db } = ctx;
  if (ctx.path.endsWith('/confirm')) {
    const input = PasswordResetConfirmRequestSchema.parse(ctx.body);
    const key = ctx.hmac(input.token, 'reset');
    const result = await db.query(
      `SELECT u.id FROM users u JOIN password_reset_tokens t ON t.user_id=u.id
      WHERE t.token_hash=$1 AND t.expires_at>now() AND u.status='ACTIVE'
      AND u.role IN ('STUDENT','PSYCHOLOGIST') FOR UPDATE OF u`,
      [key],
    );
    const id = result.rows[0]?.id;
    if (
      !id ||
      !(
        await db.query(
          'DELETE FROM password_reset_tokens WHERE user_id=$1 AND token_hash=$2 AND expires_at>now()',
          [id, key],
        )
      ).rowCount
    ) {
      fail(400, 'VALIDATION_ERROR', 'El enlace es inválido o ha vencido.');
    }
    await db.query('DELETE FROM password_reset_tokens WHERE user_id=$1', [id]);
    await db.query(`UPDATE users SET password_hash=${digest(1)},updated_at=now() WHERE id=$2`, [
      passwordInput(ctx, input.password),
      id,
    ]);
    await db.query('UPDATE sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL', [
      id,
    ]);
    await ctx.audit('AUTH_PASSWORD_RESET', 'User', id);
    return json({ ok: true });
  }
  const { email } = PasswordResetRequestSchema.parse(ctx.body);
  const { BREVO_API_KEY: apiKey, BREVO_FROM: from, APP_URL: url } = mail;
  if (!apiKey || !from || !url || new URL(url).protocol !== 'https:')
    fail(503, 'INTERNAL_ERROR', 'Correo aún no configurado.');
  const result = await db.query(
    `SELECT id FROM users WHERE email=$1 AND status='ACTIVE'
    AND role IN ('STUDENT','PSYCHOLOGIST') FOR UPDATE`,
    [email],
  );
  if (result.rowCount) {
    const id = result.rows[0].id;
    const raw = token();
    await db.query('DELETE FROM password_reset_tokens WHERE user_id=$1', [id]);
    await db.query(
      `INSERT INTO password_reset_tokens(id,user_id,token_hash,expires_at)
      VALUES(gen_random_uuid(),$1,$2,now()+interval '15 minutes')`,
      [id, ctx.hmac(raw, 'reset')],
    );
    const link = new URL(url).origin + '/recuperar-contrasena/restablecer#token=' + raw;
    queue(async () => {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers: { 'content-type': 'application/json', 'api-key': apiKey },
        body: JSON.stringify({
          sender: { name: 'MenteClara UNSCH', email: from },
          to: [{ email }],
          subject: 'Restablece tu contraseña de MenteClara',
          textContent:
            'Abre este enlace en los próximos 15 minutos para cambiar tu contraseña. Si no lo solicitaste, ignora el mensaje.\n' +
            link,
        }),
      });
      if (!res.ok) throw Error('MAIL_TRANSPORT_UNAVAILABLE');
    });
  }
  return json({ ok: true });
}

export async function openSession(ctx: Context, register: boolean) {
  const { db, body } = ctx;
  let id: string;
  if (register) {
    const data = RegisterStudentRequestSchema.strict().parse(body);
    await school(ctx, data.schoolId);
    const result = await db.query(
      `INSERT INTO users(id,email,password_hash,role,display_alias,school_id,academic_cycle,updated_at)
      VALUES(gen_random_uuid(),$1,${digest(2)},'STUDENT',$3,$4,$5,now())
      ON CONFLICT(email) DO NOTHING RETURNING id`,
      [
        data.email,
        passwordInput(ctx, data.password),
        data.displayAlias ?? null,
        data.schoolId,
        data.academicCycle,
      ],
    );
    if (!result.rowCount) fail(409, 'VALIDATION_ERROR', 'No se pudo registrar esta cuenta.');
    id = result.rows[0].id;
  } else {
    const data = LoginRequestSchema.parse(body);
    const result = await db.query(
      `SELECT id FROM users WHERE email=$1 AND status='ACTIVE'
      AND role IN ('STUDENT','PSYCHOLOGIST') AND ${matches(2)} FOR UPDATE`,
      [data.email, passwordInput(ctx, data.password)],
    );
    if (!result.rowCount) fail(401, 'UNAUTHENTICATED', 'Credenciales inválidas.');
    id = result.rows[0].id;
  }
  const user = await current(ctx, id);
  const raw = token();
  const csrfToken = ctx.hmac(raw, 'csrf');
  const ttl = user.role === 'STUDENT' ? 604800 : 43200;
  const session = await db.query(
    `INSERT INTO sessions(id,user_id,token_hash,csrf_secret_hash,ip_hash,user_agent,expires_at)
    VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,now()+$6::int*interval '1 second') RETURNING expires_at`,
    [
      id,
      ctx.hash(raw),
      ctx.hash(csrfToken),
      ctx.ipHash,
      ctx.request.headers.get('user-agent')?.slice(0, 512) ?? null,
      ttl,
    ],
  );
  await db.query('UPDATE users SET last_login_at=now(), updated_at=now() WHERE id=$1', [id]);
  await db.query(
    `INSERT INTO audit_logs(id,actor_user_id,actor_role,action,resource_type,resource_id,outcome,ip_hash)
    VALUES(gen_random_uuid(),$1,$2,$3,'User',$4,'SUCCESS',$5)`,
    [id, user.role, register ? 'AUTH_REGISTER' : 'AUTH_LOGIN', id, ctx.ipHash],
  );
  const res = json(
    { user, csrfToken, expiresAt: session.rows[0].expires_at },
    register ? 201 : 200,
  );
  res.headers.append('Set-Cookie', cookie('mc_session', raw, ttl));
  res.headers.append('Set-Cookie', cookie('mc_csrf_sid', '', 0));
  return res;
}

async function consent(ctx: Context, action: string) {
  const { db, userId } = ctx;
  if (action === 'accept') {
    const d = AcceptConsentRequestSchema.strict().parse(ctx.body);
    if (d.version !== undefined && d.version !== V)
      fail(400, 'VALIDATION_ERROR', 'Versión de consentimiento inválida.');
    await db.query('UPDATE consents SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL', [
      userId,
    ]);
    await db.query(
      `INSERT INTO consents(id,user_id,version,accepted_screening,accepted_ai_processing,accepted_anonymized_stats,ip_hash)
      VALUES(gen_random_uuid(),$1,$2,true,true,$3,$4)`,
      [userId, V, d.acceptedAnonymizedStats, ctx.ipHash],
    );
    await ctx.audit('CONSENT_ACCEPTED', 'User', userId);
  }
  if (action === 'revoke') {
    const c = await db.query(
      'UPDATE consents SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL RETURNING revoked_at',
      [userId],
    );
    const p = await db.query(
      "UPDATE context_passes SET status='REVOKED', revoked_at=now() WHERE user_id=$1 AND status='ACTIVE' RETURNING revoked_at",
      [userId],
    );
    await ctx.audit('CONSENT_REVOKED', 'User', userId);
    return json({
      revoked: !!(c.rowCount || p.rowCount),
      revokedConsentsCount: c.rowCount,
      revokedPassesCount: p.rowCount,
      revokedAt: c.rows[0]?.revoked_at ?? p.rows[0]?.revoked_at ?? null,
    });
  }
  const row =
    (
      await db.query(
        `SELECT id,version,accepted_screening AS "acceptedScreening",
    accepted_ai_processing AS "acceptedAiProcessing",accepted_anonymized_stats AS "acceptedAnonymizedStats",
    accepted_at AS "acceptedAt",revoked_at AS "revokedAt" FROM consents WHERE user_id=$1
    ORDER BY accepted_at DESC LIMIT 1`,
        [userId],
      )
    ).rows[0] ?? null;
  return json({
    currentVersion: V,
    disclaimers: disclaimer,
    consent: row,
    hasActiveConsent: !!(
      row &&
      row.version === V &&
      !row.revokedAt &&
      row.acceptedScreening &&
      row.acceptedAiProcessing
    ),
  });
}

export async function identity(ctx: Context, sessionHash: string) {
  const { path, userId, db, body, role } = ctx;
  const post = ctx.request.method === 'POST';
  if (!post && path === base + 'me') return json(await current(ctx));
  if (post && (path === base + 'logout' || path === base + 'logout-all')) {
    const all = path.endsWith('logout-all');
    const revoked = await db.query(
      'UPDATE sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL AND ($2 OR token_hash=$3)',
      [userId, all, sessionHash],
    );
    await ctx.audit(all ? 'AUTH_LOGOUT_ALL' : 'AUTH_LOGOUT', 'User', userId);
    const res = json(all ? { ok: true, revokedSessions: revoked.rowCount } : { ok: true });
    res.headers.append('Set-Cookie', cookie('mc_session', '', 0));
    return res;
  }
  if (path.startsWith('/api/v1/consents/') && role === 'STUDENT') {
    const action = path.slice('/api/v1/consents/'.length);
    if (post ? ['accept', 'revoke'].includes(action) : action === 'current')
      return consent(ctx, action);
  }
  if (post && path === base + 'profile' && role === 'STUDENT') {
    const d = profile.parse(body);
    await school(ctx, d.schoolId);
    await db.query(
      'UPDATE users SET display_alias=$1,school_id=$2,academic_cycle=$3,updated_at=now() WHERE id=$4',
      [d.displayAlias, d.schoolId, d.academicCycle, userId],
    );
    return json(await current(ctx));
  }
  if (role === 'PSYCHOLOGIST' && path === base + 'professional') {
    const fields = 'display_alias AS "displayAlias",professional_license AS "professionalLicense"';
    if (!post)
      return json(
        (await db.query('SELECT ' + fields + ' FROM users WHERE id=$1', [userId])).rows[0],
      );
    const d = professional.parse(body);
    return json(
      (
        await db.query(
          'UPDATE users SET display_alias=$1,professional_license=$2,updated_at=now() WHERE id=$3 RETURNING ' +
            fields,
          [d.displayAlias, d.professionalLicense, userId],
        )
      ).rows[0],
    );
  }
  if (post && role === 'PSYCHOLOGIST' && path === base + 'professional/password') {
    const d = change.parse(body);
    const changed = await db.query(
      `UPDATE users SET password_hash=${digest(1)},updated_at=now() WHERE id=$2 AND ${matches(3)}`,
      [passwordInput(ctx, d.password), userId, passwordInput(ctx, d.currentPassword)],
    );
    if (!changed.rowCount) fail(400, 'VALIDATION_ERROR', 'Revisa la contraseña actual.');
    await db.query('UPDATE sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL', [
      userId,
    ]);
    await db.query('DELETE FROM password_reset_tokens WHERE user_id=$1', [userId]);
    await ctx.audit('AUTH_PASSWORD_CHANGED', 'User', userId);
    const res = json({ ok: true });
    res.headers.append('Set-Cookie', cookie('mc_session', '', 0));
    return res;
  }
  fail(403, 'INSUFFICIENT_ROLE', 'Acceso no permitido.');
}
