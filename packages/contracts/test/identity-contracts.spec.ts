import { describe, expect, it } from 'vitest';
import {
  AdminCreateUserRequestSchema,
  AdminUserItemSchema,
  LoginRequestSchema,
  PublicFacultiesResponseSchema,
  RegisterStudentRequestSchema,
  PasswordResetRequestSchema,
  PasswordResetConfirmRequestSchema,
  PasswordResetResponseSchema,
} from '../src';

describe('MC-IDN-001 Identity contracts (isomorphic Zod)', () => {
  it('validates recovery requests and rejects weak passwords, malformed tokens and extra fields', () => {
    expect(PasswordResetRequestSchema.parse({ email: ' STUDENT@EXAMPLE.COM ' })).toEqual({
      email: 'student@example.com',
    });
    expect(PasswordResetRequestSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);
    const dto = { token: 'a'.repeat(43), password: 'long-enough-password' };
    expect(PasswordResetConfirmRequestSchema.parse(dto)).toEqual(dto);
    expect(PasswordResetConfirmRequestSchema.safeParse({ ...dto, token: 'bad' }).success).toBe(
      false,
    );
    expect(PasswordResetConfirmRequestSchema.safeParse({ ...dto, password: 'short' }).success).toBe(
      false,
    );
    expect(
      PasswordResetConfirmRequestSchema.safeParse({ ...dto, password: 'a'.repeat(129) }).success,
    ).toBe(false);
    expect(
      PasswordResetRequestSchema.safeParse({
        email: 'student@example.com',
        redirect: 'https://evil.example',
      }).success,
    ).toBe(false);
    expect(PasswordResetResponseSchema.safeParse({ ok: true, token: 'secret' }).success).toBe(
      false,
    );
  });
  it('validates and normalizes student registration payloads', () => {
    const valid = RegisterStudentRequestSchema.parse({
      email: '  Alumno.UNSCH@Example.COM ',
      password: 'PasswordSegura#2026',
      displayAlias: 'Alex UNSCH',
      schoolId: '11111111-1111-4111-8111-111111111111',
      academicCycle: 7,
    });

    expect(valid.email).toBe('alumno.unsch@example.com');
    expect(valid.academicCycle).toBe(7);

    expect(
      RegisterStudentRequestSchema.safeParse({
        email: 'alumno@unsch.edu.pe',
        password: 'short',
        schoolId: '11111111-1111-4111-8111-111111111111',
        academicCycle: 7,
      }).success,
    ).toBe(false);

    expect(
      RegisterStudentRequestSchema.safeParse({
        email: 'alumno@unsch.edu.pe',
        password: 'PasswordSegura#2026',
        schoolId: '11111111-1111-4111-8111-111111111111',
        academicCycle: 13,
      }).success,
    ).toBe(false);
  });

  it('normalizes login email and limits admin user creation to PSYCHOLOGIST/ADMIN', () => {
    const login = LoginRequestSchema.parse({
      email: ' ADMIN.UNSCH@MenteClara.Local ',
      password: 'MenteClara#UNSCH2026',
    });
    expect(login.email).toBe('admin.unsch@menteclara.local');

    expect(
      AdminCreateUserRequestSchema.safeParse({
        email: 'psico2@menteclara.local',
        password: 'PasswordSegura#2026',
        role: 'PSYCHOLOGIST',
        displayAlias: 'Psicología Sede 2',
      }).success,
    ).toBe(true);

    expect(
      AdminCreateUserRequestSchema.safeParse({
        email: 'est@menteclara.local',
        password: 'PasswordSegura#2026',
        role: 'STUDENT',
        displayAlias: 'No permitido aquí',
      }).success,
    ).toBe(false);
  });

  it('exposes public faculty catalog schema and clinical-free admin user item schema', () => {
    expect(
      PublicFacultiesResponseSchema.safeParse({
        faculties: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            code: 'FIMGC',
            name: 'Ingeniería',
            schools: [
              {
                id: '22222222-2222-4222-8222-222222222222',
                code: 'IS',
                name: 'Ingeniería de Sistemas',
              },
            ],
          },
        ],
      }).success,
    ).toBe(true);

    const adminUser = AdminUserItemSchema.parse({
      id: '33333333-3333-4333-8333-333333333333',
      email: 'est@menteclara.local',
      role: 'STUDENT',
      displayAlias: 'Est',
      schoolId: '22222222-2222-4222-8222-222222222222',
      schoolName: 'Ingeniería de Sistemas',
      academicCycle: 5,
      status: 'ACTIVE',
      lastLoginAt: null,
      createdAt: new Date().toISOString(),
    });
    expect('screenings' in adminUser).toBe(false);
    expect('hasActivePass' in adminUser).toBe(false);
  });
});
