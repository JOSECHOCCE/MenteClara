import { z } from 'zod';
import { RoleSchema } from './common.schemas';

export const UserStatusSchema = z.enum(['ACTIVE', 'SUSPENDED']);
export type UserStatus = z.infer<typeof UserStatusSchema>;

export const SchoolSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
});
export type SchoolSummary = z.infer<typeof SchoolSummarySchema>;

export const FacultyCatalogItemSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
  schools: z.array(SchoolSummarySchema),
});
export type FacultyCatalogItem = z.infer<typeof FacultyCatalogItemSchema>;

export const PublicFacultiesResponseSchema = z.object({
  faculties: z.array(FacultyCatalogItemSchema),
});
export type PublicFacultiesResponse = z.infer<typeof PublicFacultiesResponseSchema>;

export const CsrfTokenResponseSchema = z.object({
  csrfToken: z.string().min(16),
});
export type CsrfTokenResponse = z.infer<typeof CsrfTokenResponseSchema>;

export const RegisterStudentRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(255)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128),
  displayAlias: z.string().trim().min(2).max(120).optional(),
  schoolId: z.string().uuid(),
  academicCycle: z.number().int().min(1).max(12),
});
export type RegisterStudentRequest = z.infer<typeof RegisterStudentRequestSchema>;

export const LoginRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(255)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const PasswordResetRequestSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(255)
      .transform((value) => value.toLowerCase()),
  })
  .strict();
export type PasswordResetRequest = z.infer<typeof PasswordResetRequestSchema>;

export const PasswordResetConfirmRequestSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    password: z.string().min(10).max(128),
  })
  .strict();
export type PasswordResetConfirmRequest = z.infer<typeof PasswordResetConfirmRequestSchema>;

export const PasswordResetResponseSchema = z.object({ ok: z.literal(true) }).strict();
export type PasswordResetResponse = z.infer<typeof PasswordResetResponseSchema>;

export const AuthenticatedSchoolSchema = SchoolSummarySchema.extend({
  facultyCode: z.string().min(1),
  facultyName: z.string().min(1),
});
export type AuthenticatedSchool = z.infer<typeof AuthenticatedSchoolSchema>;

export const AuthenticatedUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: RoleSchema,
  displayAlias: z.string().nullable(),
  schoolId: z.string().uuid().nullable(),
  academicCycle: z.number().int().nullable(),
  school: AuthenticatedSchoolSchema.nullable(),
  status: UserStatusSchema,
  hasActiveConsent: z.boolean(),
});
export type AuthenticatedUser = z.infer<typeof AuthenticatedUserSchema>;

export const AuthSessionResponseSchema = z.object({
  user: AuthenticatedUserSchema,
  csrfToken: z.string().min(16),
  expiresAt: z.string().datetime(),
});
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;

export const StaffRoleSchema = z.enum(['PSYCHOLOGIST', 'ADMIN']);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const AdminCreateUserRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(255)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128),
  role: StaffRoleSchema,
  displayAlias: z.string().trim().min(2).max(120),
});
export type AdminCreateUserRequest = z.infer<typeof AdminCreateUserRequestSchema>;

export const AdminUpdateUserStatusRequestSchema = z.object({
  status: UserStatusSchema,
});
export type AdminUpdateUserStatusRequest = z.infer<typeof AdminUpdateUserStatusRequestSchema>;

/** Modelo administrativo estrictamente libre de indicadores clínicos individuales (`RF-ADM-02`). */
export const AdminUserItemSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: RoleSchema,
  displayAlias: z.string().nullable(),
  schoolId: z.string().uuid().nullable(),
  schoolName: z.string().nullable(),
  academicCycle: z.number().int().nullable(),
  status: UserStatusSchema,
  lastLoginAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
export type AdminUserItem = z.infer<typeof AdminUserItemSchema>;

export const AdminUsersListResponseSchema = z.object({
  users: z.array(AdminUserItemSchema),
});
export type AdminUsersListResponse = z.infer<typeof AdminUsersListResponseSchema>;
