import {
  Injectable,
  Inject,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import {
  normalizeEmail,
  isValidEmail,
  AccountStatus,
  DEFAULT_REGISTRATION_ROLE,
  sanitizeUserDto,
  UserProfileDto,
  ApiErrorCode,
} from "@campusmente/contracts";

export interface RegisterStudentParams {
  email: string;
  passwordHash: string;
  fullName: string;
  attemptedRole?: string;
}

/**
 * Servicio de dominio de Identidad y Cuentas (CM-IDN-001 / RF-AUTH-01, RF-AUTH-02)
 */
@Injectable()
export class IdentityService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Registra una cuenta de estudiante garantizando normalización de correo,
   * asignación forzada de rol STUDENT y protección de unicidad (RF-AUTH-01, RF-AUTH-02)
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

      // Crear usuario y asociar el rol en la persistencia
      const user = await this.prisma.user.create({
        data: {
          email: normalized,
          passwordHash: params.passwordHash,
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
