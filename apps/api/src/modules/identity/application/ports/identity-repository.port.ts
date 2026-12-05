import type {
  AdminUserItem,
  AuthenticatedSchool,
  FacultyCatalogItem,
  Role,
  StaffRole,
  UserStatus,
} from '@campusmente/contracts';

/** Token de inyección hexagonal para persistencia de identidad, catálogo UNSCH y auditoría. */
export const IDENTITY_REPOSITORY_PORT = Symbol('IDENTITY_REPOSITORY_PORT');

export interface StoredIdentityUser {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  displayAlias: string | null;
  schoolId: string | null;
  academicCycle: number | null;
  school: AuthenticatedSchool | null;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface CreateStudentInput {
  email: string;
  passwordHash: string;
  displayAlias?: string;
  schoolId: string;
  academicCycle: number;
}

export interface CreateStaffInput {
  email: string;
  passwordHash: string;
  role: StaffRole;
  displayAlias: string;
}

export interface CreateDbSessionInput {
  userId: string;
  tokenHash: string;
  csrfSecretHash: string;
  ipHash: string;
  userAgent?: string;
  expiresAt: Date;
}

export interface AppendAuditLogInput {
  actorUserId?: string | null;
  actorRole?: Role | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome: 'SUCCESS' | 'DENIED' | 'ERROR';
  ipHash?: string | null;
  metadata?: Record<string, unknown>;
}

/** Puerto de repositorio para el bounded context Identity (`application/` 100% agnóstico a Prisma). */
export interface IdentityRepositoryPort {
  findActiveFacultiesWithSchools(): Promise<FacultyCatalogItem[]>;
  findActiveSchoolById(schoolId: string): Promise<AuthenticatedSchool | null>;
  findUserByEmail(normalizedEmail: string): Promise<StoredIdentityUser | null>;
  findUserById(userId: string): Promise<StoredIdentityUser | null>;
  hasActiveConsent(userId: string): Promise<boolean>;
  createStudentUser(input: CreateStudentInput): Promise<StoredIdentityUser>;
  createStaffUser(input: CreateStaffInput): Promise<StoredIdentityUser>;
  createDbSession(input: CreateDbSessionInput): Promise<void>;
  touchUserLastLogin(userId: string): Promise<void>;
  revokeDbSessionByTokenHash(tokenHash: string): Promise<void>;
  revokeAllDbSessionsForUser(userId: string): Promise<void>;
  listUsersForAdmin(): Promise<AdminUserItem[]>;
  updateUserStatus(userId: string, status: UserStatus): Promise<AdminUserItem | null>;
  appendAuditLog(entry: AppendAuditLogInput): Promise<void>;
}
