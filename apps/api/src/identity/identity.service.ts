import {
  Injectable,
  Inject,
  Optional,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import { PasswordHasherService } from "./password-hasher.service.js";
import {
  normalizeEmail,
  isValidEmail,
  AccountStatus,
  UserRole,
  DEFAULT_REGISTRATION_ROLE,
  sanitizeUserDto,
  UserProfileDto,
  ApiErrorCode,
  AuditAction,
  AuditOutcome,
  hashIpAddress,
} from "@campusmente/contracts";

export interface RegisterStudentParams {
  email: string;
  password?: string;
  passwordHash?: string;
  fullName: string;
  attemptedRole?: string;
  clientIp?: string;
  requestId?: string;
}

/**
 * Servicio de dominio de Identidad y Cuentas (CM-IDN-001, CM-IDN-002 / RF-AUTH-01, RF-AUTH-02, RNF-SEC-02)
 */
@Injectable()
export class IdentityService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(PasswordHasherService)
    private readonly passwordHasher: PasswordHasherService,
    @Optional()
    @Inject(AuditService)
    private readonly auditService?: AuditService,
  ) {}

  /**
   * Registra una cuenta de estudiante garantizando normalización de correo,
   * derivación criptográfica de contraseña (scrypt/salt), asignación forzada de rol STUDENT,
   * auditoría append-only y retorno seguro sin secretos (RF-AUTH-01, RF-AUTH-02, RNF-SEC-02)
   */
  async registerStudent(params: RegisterStudentParams): Promise<UserProfileDto> {
    const normalized = normalizeEmail(params.email);

    if (!isValidEmail(normalized)) {
      throw new BadRequestException({
        code: ApiErrorCode.VALIDATION_ERROR,
        message:
          "Formato de correo electrónico inválido (RF-AUTH-01/CA-02, RF-AUTH-02/CA-02)",
      });
    }

    if (!params.fullName || params.fullName.trim().length < 2) {
      throw new BadRequestException({
        code: ApiErrorCode.VALIDATION_ERROR,
        message: "El nombre completo debe tener al menos 2 caracteres",
      });
    }

    // Determinación y derivación segura del hash de contraseña
    let finalPasswordHash: string;

    if (params.password) {
      finalPasswordHash = await this.passwordHasher.hash(params.password);
    } else if (params.passwordHash) {
      finalPasswordHash = params.passwordHash;
    } else {
      throw new BadRequestException({
        code: ApiErrorCode.VALIDATION_ERROR,
        message: "La contraseña es obligatoria (RF-AUTH-01/CA-02)",
      });
    }

    // El rol inicial es estrictamente STUDENT independientemente de attemptedRole (RF-AUTH-01/CA-03)
    const assignedRole = DEFAULT_REGISTRATION_ROLE;

    try {
      // Garantizar que el rol STUDENT exista en la tabla roles
      const role = await this.prisma.role.upsert({
        where: { code: assignedRole },
        update: {},
        create: {
          code: assignedRole,
          name: "Estudiante",
          description:
            "Estudiante universitario con acceso a evaluaciones, biblioteca y orientación",
        },
      });

      // Crear usuario y asociar el rol en la persistencia con hash seguro
      const user = await this.prisma.user.create({
        data: {
          email: normalized,
          passwordHash: finalPasswordHash,
          fullName: params.fullName.trim(),
          status: AccountStatus.ACTIVE,
          userRoles: {
            create: {
              roleId: role.id,
            },
          },
        },
        include: {
          userRoles: {
            include: {
              role: true,
            },
          },
        },
      });

      // Registro de evento de auditoría append-only inmutable
      if (this.auditService) {
        try {
          await this.auditService.record({
            action: AuditAction.USER_REGISTERED,
            entityType: "USER",
            entityId: user.id,
            actorId: user.id,
            actorRole: UserRole.STUDENT,
            outcome: AuditOutcome.SUCCESS,
            requestId: params.requestId,
            ipHash: params.clientIp ? hashIpAddress(params.clientIp) : undefined,
            metadata: {
              email: normalized,
              assignedRole: assignedRole,
            },
          });
        } catch {
          // El fallo de auditoría secundaria no anula la creación de identidad
        }
      }

      return sanitizeUserDto(user);
    } catch (err: any) {
      // Código P2002 de Prisma: violación de restricción de clave única (unique constraint)
      if (
        err.code === "P2002" ||
        String(err.message).includes("Unique constraint failed")
      ) {
        throw new ConflictException({
          code: ApiErrorCode.USER_ALREADY_EXISTS,
          message:
            "Ya existe una cuenta registrada con este correo electrónico. Puedes iniciar sesión o solicitar la recuperación de tu contraseña (RF-AUTH-01/CA-01, HU-AUTH-01/CA-02).",
        });
      }
      throw err;
    }
  }

  /**
   * Busca un usuario por correo electrónico normalizado
   */
  async findByEmail(email: string) {
    const normalized = normalizeEmail(email);
    if (!normalized) return null;

    return this.prisma.user.findUnique({
      where: { email: normalized },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });
  }

  /**
   * Busca un usuario por su UUID
   */
  async findById(id: string) {
    if (!id) return null;
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });
  }
}
