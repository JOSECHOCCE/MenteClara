import {
  ACTIVE_CONSENT_VERSION,
  type AdminUserItem,
  type AuthenticatedSchool,
  type FacultyCatalogItem,
  type UserStatus,
} from '@campusmente/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { AuditOutcome, Prisma, UserRole, UserStatus as PrismaUserStatus } from '@prisma/client';
import { DomainHttpException } from '../../core/http/domain-http.exception';
import {
  AppendAuditLogInput,
  CreateDbSessionInput,
  CreateStaffInput,
  CreateStudentInput,
  IdentityRepositoryPort,
  StoredIdentityUser,
} from '../../modules/identity/application/ports/identity-repository.port';
import { PrismaService } from '../database/prisma.service';

type UserWithSchool = Prisma.UserGetPayload<{
  include: { school: { include: { faculty: true } } };
}>;

function mapUserToStored(user: UserWithSchool): StoredIdentityUser {
  const school: AuthenticatedSchool | null = user.school
    ? {
        id: user.school.id,
        code: user.school.code,
        name: user.school.name,
        facultyCode: user.school.faculty.code,
        facultyName: user.school.faculty.name,
      }
    : null;

  return {
    id: user.id,
    email: user.email,
    passwordHash: user.passwordHash,
    role: user.role,
    displayAlias: user.displayAlias,
    schoolId: user.schoolId,
    academicCycle: user.academicCycle,
    school,
    status: user.status,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

function mapUserToAdminItem(user: UserWithSchool): AdminUserItem {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    displayAlias: user.displayAlias,
    schoolId: user.schoolId,
    schoolName: user.school ? user.school.name : null,
    academicCycle: user.academicCycle,
    status: user.status,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

function mapUniqueViolation(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new DomainHttpException(
      409,
      'VALIDATION_ERROR',
      'Ya existe una cuenta registrada con este correo electrónico.',
    );
  }
  throw error;
}

@Injectable()
export class PrismaIdentityRepository implements IdentityRepositoryPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findActiveFacultiesWithSchools(): Promise<FacultyCatalogItem[]> {
    const faculties = await this.prisma.faculty.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        schools: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
      },
    });

    return faculties.map((faculty) => ({
      id: faculty.id,
      code: faculty.code,
      name: faculty.name,
      schools: faculty.schools.map((school) => ({
        id: school.id,
        code: school.code,
        name: school.name,
      })),
    }));
  }

  async findActiveSchoolById(schoolId: string): Promise<AuthenticatedSchool | null> {
    const school = await this.prisma.school.findFirst({
      where: { id: schoolId, isActive: true, faculty: { isActive: true } },
      include: { faculty: true },
    });
    if (!school) {
      return null;
    }
    return {
      id: school.id,
      code: school.code,
      name: school.name,
      facultyCode: school.faculty.code,
      facultyName: school.faculty.name,
    };
  }

  async findUserByEmail(normalizedEmail: string): Promise<StoredIdentityUser | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { school: { include: { faculty: true } } },
    });
    return user ? mapUserToStored(user) : null;
  }

  async findUserById(userId: string): Promise<StoredIdentityUser | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { school: { include: { faculty: true } } },
    });
    return user ? mapUserToStored(user) : null;
  }

  async hasActiveConsent(userId: string): Promise<boolean> {
    const active = await this.prisma.consent.findFirst({
      where: {
        userId,
        version: ACTIVE_CONSENT_VERSION,
        acceptedScreening: true,
        acceptedAiProcessing: true,
        revokedAt: null,
      },
      select: { id: true },
    });
    return active !== null;
  }

  async createStudentUser(input: CreateStudentInput): Promise<StoredIdentityUser> {
    try {
      const created = await this.prisma.user.create({
        data: {
          email: input.email,
          passwordHash: input.passwordHash,
          role: UserRole.STUDENT,
          displayAlias: input.displayAlias ?? null,
          schoolId: input.schoolId,
          academicCycle: input.academicCycle,
          status: PrismaUserStatus.ACTIVE,
        },
        include: { school: { include: { faculty: true } } },
      });
      return mapUserToStored(created);
    } catch (error) {
      mapUniqueViolation(error);
    }
  }

  async createStaffUser(input: CreateStaffInput): Promise<StoredIdentityUser> {
    try {
      const created = await this.prisma.user.create({
        data: {
          email: input.email,
          passwordHash: input.passwordHash,
          role: input.role === 'ADMIN' ? UserRole.ADMIN : UserRole.PSYCHOLOGIST,
          displayAlias: input.displayAlias,
          schoolId: null,
          academicCycle: null,
          status: PrismaUserStatus.ACTIVE,
        },
        include: { school: { include: { faculty: true } } },
      });
      return mapUserToStored(created);
    } catch (error) {
      mapUniqueViolation(error);
    }
  }

  async createDbSession(input: CreateDbSessionInput): Promise<void> {
    await this.prisma.session.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        csrfSecretHash: input.csrfSecretHash,
        ipHash: input.ipHash,
        userAgent: input.userAgent?.slice(0, 512) ?? null,
        expiresAt: input.expiresAt,
      },
    });
  }

  async touchUserLastLogin(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
    });
  }

  async revokeDbSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllDbSessionsForUser(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async listUsersForAdmin(): Promise<AdminUserItem[]> {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: { school: { include: { faculty: true } } },
    });
    return users.map(mapUserToAdminItem);
  }

  async updateUserStatus(userId: string, status: UserStatus): Promise<AdminUserItem | null> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!existing) {
      return null;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        status: status === 'SUSPENDED' ? PrismaUserStatus.SUSPENDED : PrismaUserStatus.ACTIVE,
      },
      include: { school: { include: { faculty: true } } },
    });
    return mapUserToAdminItem(updated);
  }

  async appendAuditLog(entry: AppendAuditLogInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorUserId: entry.actorUserId ?? null,
        actorRole: entry.actorRole ?? null,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId ?? null,
        outcome:
          entry.outcome === 'DENIED'
            ? AuditOutcome.DENIED
            : entry.outcome === 'ERROR'
              ? AuditOutcome.ERROR
              : AuditOutcome.SUCCESS,
        ipHash: entry.ipHash ?? null,
        metadata: (entry.metadata as Prisma.InputJsonValue | undefined) ?? Prisma.JsonNull,
      },
    });
  }
}
