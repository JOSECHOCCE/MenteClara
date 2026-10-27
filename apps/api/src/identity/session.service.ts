import { Injectable, Inject } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  hashSessionToken,
  isSessionExpired,
  SESSION_CONSTRAINTS,
  type AuthenticatedUser,
  UserRole,
} from "@campusmente/contracts";

export interface CreateSessionParams {
  userId: string;
  userAgent?: string;
  ipHash?: string;
  durationMs?: number;
}

export interface CreateSessionResult {
  sessionToken: string;
  sessionId: string;
  expiresAt: Date;
}

/**
 * Servicio de gestión de sesiones de autenticación persistentes (CM-IDN-003 / RNF-SEC-05)
 * Persiste únicamente el hash SHA-256 del token en la base de datos para protección anti-filtraciones.
 */
@Injectable()
export class SessionService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Crea una nueva sesión persistente y retorna el token en texto plano para la cookie HttpOnly
   */
  async createSession(
    params: CreateSessionParams,
  ): Promise<CreateSessionResult> {
    const rawToken = randomBytes(SESSION_CONSTRAINTS.TOKEN_BYTES).toString(
      "hex",
    );
    const tokenHash = hashSessionToken(rawToken);

    const duration =
      params.durationMs || SESSION_CONSTRAINTS.DEFAULT_DURATION_MS;
    const expiresAt = new Date(Date.now() + duration);

    const session = await this.prisma.session.create({
      data: {
        userId: params.userId,
        tokenHash,
        userAgent: params.userAgent || null,
        ipHash: params.ipHash || null,
        isValid: true,
        expiresAt,
      },
    });

    return {
      sessionToken: rawToken,
      sessionId: session.id,
      expiresAt,
    };
  }

  /**
   * Valida un token de sesión recibido en la cookie HttpOnly y retorna el usuario autenticado
   * Si la sesión ha expirado o ha sido revocada, retorna null de forma segura (RNF-SEC-05/CA-01, CA-02).
   */
  async validateSession(rawToken: string): Promise<AuthenticatedUser | null> {
    if (!rawToken || typeof rawToken !== "string") {
      return null;
    }

    const tokenHash = hashSessionToken(rawToken);
    if (!tokenHash) {
      return null;
    }

    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            userRoles: {
              include: {
                role: true,
              },
            },
          },
        },
      },
    });

    if (!session || !session.isValid) {
      return null;
    }

    if (isSessionExpired(session.expiresAt)) {
      return null;
    }

    if (!session.user) {
      return null;
    }

    const roles = Array.isArray(session.user.userRoles)
      ? session.user.userRoles.map((ur: any) => ur.role?.code as UserRole)
      : [UserRole.STUDENT];

    return {
      id: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      roles,
      status: session.user.status as any,
    };
  }

  /**
   * Invalida una sesión activa mediante revocación determinista (RNF-SEC-05/CA-01)
   */
  async invalidateSession(rawToken: string): Promise<boolean> {
    if (!rawToken || typeof rawToken !== "string") {
      return false;
    }

    const tokenHash = hashSessionToken(rawToken);
    if (!tokenHash) {
      return false;
    }

    const result = await this.prisma.session.updateMany({
      where: {
        tokenHash,
        isValid: true,
      },
      data: {
        isValid: false,
      },
    });

    return result.count > 0;
  }

  /**
   * Invalida todas las sesiones activas de un usuario (para cierre forzado o cambio de contraseña)
   */
  async invalidateAllUserSessions(
    userId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    if (!userId) return 0;

    // Propagate transaction failures; never fall back to a separate root-client write.
    const result = await tx.session.updateMany({
      where: {
        userId,
        isValid: true,
      },
      data: {
        isValid: false,
      },
    });

    return result.count;
  }
}
