import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  CrisisProtocolStatus,
  CANONICAL_CRISIS_DISCLAIMER,
  CANONICAL_EMERGENCY_CONTACTS,
  CANONICAL_SAFE_RETURN_RESOURCES,
  STATIC_HARD_FALLBACK_CRISIS_GUIDANCE,
  validateCrisisProtocolForPublishing,
  ActiveCrisisGuidanceResponse,
  EmergencyContact,
} from "@campusmente/contracts";
import {
  CreateCrisisProtocolDto,
  CreateCrisisProtocolVersionDto,
  UpdateCrisisProtocolVersionDto,
} from "./dto/crisis.dto.js";

@Injectable()
export class CrisisProtocolService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Obtiene la guía de crisis activa y contactos para estudiantes (HU-CRISIS-02, HU-CRISIS-03)
   * Si no hay protocolo configurado en demo, aplica advertencia clara y fallback sin inventar números (RF-CRISIS-04/CA-03)
   */
  async getActiveProtocol(): Promise<ActiveCrisisGuidanceResponse> {
    const publishedVersion = await this.prisma.crisisProtocolVersion.findFirst({
      where: {
        status: CrisisProtocolStatus.PUBLISHED,
      },
      orderBy: {
        publishedAt: "desc",
      },
      include: {
        protocol: true,
        contacts: {
          where: { isActive: true },
          orderBy: { priorityOrder: "asc" },
        },
      },
    });

    if (!publishedVersion) {
      // HU-CRISIS-02/CA-02, RF-CRISIS-04/CA-03: Entorno sin protocolo publicado
      return {
        protocolCode: "FALLBACK_DEMO_PROTOCOL",
        versionNumber: 1,
        title: "Protocolo Canónico Institucional de Contingencia",
        generalGuidance:
          "Tu bienestar y seguridad son lo más importante. No estás solo. Si estás pasando por un momento difícil o sientes que no puedes más, busca ayuda de inmediato.",
        immediateSteps: [
          "1. Respira profundo y mantente en un lugar seguro.",
          "2. Comunícate de inmediato con la Línea 113 opción 5 del Ministerio de Salud.",
          "3. Si te encuentras en el campus, acércate al servicio de Psicología de Bienestar Universitario.",
        ],
        disclaimer: CANONICAL_CRISIS_DISCLAIMER,
        contacts: [...CANONICAL_EMERGENCY_CONTACTS],
        safeResources: [...CANONICAL_SAFE_RETURN_RESOURCES],
        isDemo: true,
        contactValidation: false, // RF-CRISIS-04/CA-03
        fallbackMode: "DEMO_CONTINGENCY",
        warningMessage:
          "Entorno sin protocolo validado específico publicado. El sistema muestra los canales oficiales de auxilio canónicos institucionales y no inventa números (RF-CRISIS-04/CA-03).",
      };
    }

    const contacts: EmergencyContact[] = publishedVersion.contacts.map((c) => ({
      id: c.id,
      protocolVersionId: c.protocolVersionId ?? undefined,
      name: c.name,
      phone: c.phone,
      secondaryPhone: c.secondaryPhone ?? undefined,
      channelType: c.channelType as any,
      availability: c.availability,
      address: c.address ?? undefined,
      free: c.free,
      source: c.source,
      validatedAt: c.validatedAt ?? undefined,
      validatedByUserId: c.validatedByUserId ?? undefined,
      isDemo: c.isDemo,
      priorityOrder: c.priorityOrder,
      isActive: c.isActive,
    }));

    const hasValidatedContacts = contacts.some(
      (c) => !c.isDemo && Boolean(c.validatedAt),
    );

    return {
      protocolCode: publishedVersion.protocol.code,
      versionNumber: publishedVersion.versionNumber,
      title: publishedVersion.title,
      generalGuidance: publishedVersion.generalGuidance,
      immediateSteps: publishedVersion.immediateSteps as string[],
      disclaimer: CANONICAL_CRISIS_DISCLAIMER,
      contacts:
        contacts.length > 0 ? contacts : [...CANONICAL_EMERGENCY_CONTACTS],
      safeResources: [...CANONICAL_SAFE_RETURN_RESOURCES],
      isDemo: publishedVersion.isDemo,
      contactValidation: hasValidatedContacts,
      fallbackMode: "ACTIVE_PUBLISHED",
      warningMessage:
        !hasValidatedContacts && publishedVersion.isDemo
          ? "Entorno de demostración con contactos pendientes de validación profesional antes de uso real (RF-CRISIS-04/CA-03)."
          : undefined,
    };
  }

  /**
   * Obtiene la guía de orientación urgente y contactos de seguridad para el estudiante autenticado (CM-CRI-003)
   * Requisitos: RF-CRISIS-03, RF-CRISIS-04, RNF-DISP-01, HU-CRISIS-02.
   * - Requiere sesión de estudiante autenticado.
   * - Registra evento de auditoría CRISIS_GUIDANCE_CONSULTED.
   * - En caso de falla catastrófica de base de datos o conectividad, responde incondicionalmente
   *   con STATIC_HARD_FALLBACK_CRISIS_GUIDANCE garantizando alta disponibilidad (RNF-DISP-01/CA-01).
   */
  async getStudentGuidance(
    userId: string,
  ): Promise<ActiveCrisisGuidanceResponse> {
    let guidance: ActiveCrisisGuidanceResponse;
    try {
      guidance = await this.getActiveProtocol();
    } catch {
      // RNF-DISP-01/CA-01: Fallback fijo inmutable ante caídas de red o base de datos
      guidance = STATIC_HARD_FALLBACK_CRISIS_GUIDANCE;
    }

    try {
      await this.auditService.record({
        action: "CRISIS_GUIDANCE_CONSULTED",
        entityType: "CrisisGuidance",
        entityId: guidance.protocolCode,
        actorId: userId,
        metadata: {
          fallbackMode: guidance.fallbackMode,
          isDemo: guidance.isDemo,
        },
      });
    } catch {
      // La auditoría no debe bloquear la entrega de asistencia urgente de crisis
    }

    return guidance;
  }

  /**
   * Obtiene el directorio de contactos de emergencia activos (HU-CRISIS-03)
   */
  async getActiveContacts(): Promise<EmergencyContact[]> {
    const active = await this.getActiveProtocol();
    return active.contacts;
  }

  /**
   * Lista todos los protocolos con sus versiones
   */
  async listProtocols() {
    return this.prisma.crisisProtocol.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          include: {
            contacts: {
              orderBy: { priorityOrder: "asc" },
            },
          },
        },
      },
    });
  }

  /**
   * Detalle de un protocolo
   */
  async getProtocolById(id: string) {
    const protocol = await this.prisma.crisisProtocol.findUnique({
      where: { id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          include: {
            contacts: {
              orderBy: { priorityOrder: "asc" },
            },
          },
        },
      },
    });
    if (!protocol) {
      throw new NotFoundException(
        `Protocolo de crisis con ID ${id} no encontrado.`,
      );
    }
    return protocol;
  }

  /**
   * Crea un nuevo protocolo con versión 1 inicial en estado DRAFT
   */
  async createProtocol(userId: string, dto: CreateCrisisProtocolDto) {
    const existing = await this.prisma.crisisProtocol.findUnique({
      where: { code: dto.code },
    });
    if (existing) {
      throw new ConflictException(
        `Ya existe un protocolo con el código ${dto.code}.`,
      );
    }

    const protocol = await this.prisma.crisisProtocol.create({
      data: {
        code: dto.code,
        title: dto.title,
        description: dto.description,
        versions: {
          create: {
            versionNumber: 1,
            title: dto.title,
            generalGuidance: dto.generalGuidance,
            immediateSteps: dto.immediateSteps,
            sourceReference: dto.sourceReference,
            isDemo: dto.isDemo,
            status: CrisisProtocolStatus.DRAFT,
            createdByUserId: userId,
            contacts: {
              create: dto.contacts.map((c) => ({
                name: c.name,
                phone: c.phone,
                secondaryPhone: c.secondaryPhone,
                channelType: c.channelType,
                availability: c.availability,
                address: c.address,
                free: c.free,
                source: c.source,
                validatedAt: c.validatedAt
                  ? new Date(c.validatedAt)
                  : undefined,
                validatedByUserId: c.validatedByUserId,
                isDemo: c.isDemo,
                priorityOrder: c.priorityOrder,
                isActive: c.isActive,
              })),
            },
          },
        },
      },
      include: {
        versions: {
          include: { contacts: true },
        },
      },
    });

    await this.auditService.record({
      action: "CRISIS_PROTOCOL_CREATED",
      entityType: "CrisisProtocol",
      entityId: protocol.id,
      actorId: userId,
      metadata: { code: protocol.code, title: protocol.title },
    });

    return protocol;
  }

  /**
   * Crea una nueva versión para un protocolo existente en estado DRAFT
   */
  async createVersion(
    protocolId: string,
    userId: string,
    dto: CreateCrisisProtocolVersionDto,
  ) {
    const protocol = await this.getProtocolById(protocolId);

    const maxVersion = protocol.versions.reduce(
      (max, v) => (v.versionNumber > max ? v.versionNumber : max),
      0,
    );
    const nextVersionNumber = maxVersion + 1;

    const newVersion = await this.prisma.crisisProtocolVersion.create({
      data: {
        protocolId,
        versionNumber: nextVersionNumber,
        title: dto.title,
        generalGuidance: dto.generalGuidance,
        immediateSteps: dto.immediateSteps,
        sourceReference: dto.sourceReference,
        isDemo: dto.isDemo,
        status: CrisisProtocolStatus.DRAFT,
        createdByUserId: userId,
        contacts: {
          create: dto.contacts.map((c) => ({
            name: c.name,
            phone: c.phone,
            secondaryPhone: c.secondaryPhone,
            channelType: c.channelType,
            availability: c.availability,
            address: c.address,
            free: c.free,
            source: c.source,
            validatedAt: c.validatedAt ? new Date(c.validatedAt) : undefined,
            validatedByUserId: c.validatedByUserId,
            isDemo: c.isDemo,
            priorityOrder: c.priorityOrder,
            isActive: c.isActive,
          })),
        },
      },
      include: {
        contacts: true,
      },
    });

    return newVersion;
  }

  /**
   * Edita una versión en estado DRAFT
   */
  async updateVersion(
    versionId: string,
    _userId: string,
    dto: UpdateCrisisProtocolVersionDto,
  ) {
    const version = await this.prisma.crisisProtocolVersion.findUnique({
      where: { id: versionId },
      include: { contacts: true },
    });
    if (!version) {
      throw new NotFoundException(
        `Versión de protocolo ${versionId} no encontrada.`,
      );
    }
    if (version.status !== CrisisProtocolStatus.DRAFT) {
      throw new ConflictException(
        "Solo se pueden modificar versiones en estado DRAFT.",
      );
    }

    if (dto.contacts) {
      await this.prisma.emergencyContact.deleteMany({
        where: { protocolVersionId: versionId },
      });
    }

    const updated = await this.prisma.crisisProtocolVersion.update({
      where: { id: versionId },
      data: {
        title: dto.title ?? version.title,
        generalGuidance: dto.generalGuidance ?? version.generalGuidance,
        immediateSteps: (dto.immediateSteps ?? version.immediateSteps) as any,
        sourceReference: dto.sourceReference ?? version.sourceReference,
        isDemo: dto.isDemo !== undefined ? dto.isDemo : version.isDemo,
        ...(dto.contacts
          ? {
              contacts: {
                create: dto.contacts.map((c) => ({
                  name: c.name,
                  phone: c.phone,
                  secondaryPhone: c.secondaryPhone,
                  channelType: c.channelType,
                  availability: c.availability,
                  address: c.address,
                  free: c.free,
                  source: c.source,
                  validatedAt: c.validatedAt
                    ? new Date(c.validatedAt)
                    : undefined,
                  validatedByUserId: c.validatedByUserId,
                  isDemo: c.isDemo,
                  priorityOrder: c.priorityOrder,
                  isActive: c.isActive,
                })),
              },
            }
          : {}),
      },
      include: {
        contacts: true,
      },
    });

    return updated;
  }

  /**
   * Envía una versión DRAFT a revisión (DRAFT -> IN_REVIEW)
   */
  async submitVersionForReview(versionId: string, _userId: string) {
    const version = await this.prisma.crisisProtocolVersion.findUnique({
      where: { id: versionId },
    });
    if (!version) {
      throw new NotFoundException(
        `Versión de protocolo ${versionId} no encontrada.`,
      );
    }
    if (version.status !== CrisisProtocolStatus.DRAFT) {
      throw new ConflictException(
        "Solo se pueden enviar a revisión versiones en estado DRAFT.",
      );
    }

    return this.prisma.crisisProtocolVersion.update({
      where: { id: versionId },
      data: { status: CrisisProtocolStatus.IN_REVIEW },
      include: { contacts: true },
    });
  }

  /**
   * Aprueba una versión en revisión (IN_REVIEW -> APPROVED)
   */
  async approveVersion(versionId: string, userId: string) {
    const version = await this.prisma.crisisProtocolVersion.findUnique({
      where: { id: versionId },
    });
    if (!version) {
      throw new NotFoundException(
        `Versión de protocolo ${versionId} no encontrada.`,
      );
    }
    if (version.status !== CrisisProtocolStatus.IN_REVIEW) {
      throw new ConflictException(
        "Solo se pueden aprobar versiones en revisión (IN_REVIEW).",
      );
    }

    return this.prisma.crisisProtocolVersion.update({
      where: { id: versionId },
      data: {
        status: CrisisProtocolStatus.APPROVED,
        approvedByUserId: userId,
      },
      include: { contacts: true },
    });
  }

  /**
   * Publica una versión aprobada (APPROVED -> PUBLISHED)
   * Archiva atómicamente la versión vigente previa y actualiza currentVersionId (RF-CRISIS-07, RNF-MOD-05)
   */
  async publishVersion(versionId: string, userId: string) {
    const version = await this.prisma.crisisProtocolVersion.findUnique({
      where: { id: versionId },
      include: { contacts: true, protocol: true },
    });
    if (!version) {
      throw new NotFoundException(
        `Versión de protocolo ${versionId} no encontrada.`,
      );
    }

    // RF-CRISIS-07 / Verificación de aceptación: Protocolo no revisado no publica
    if (version.status !== CrisisProtocolStatus.APPROVED) {
      throw new BadRequestException(
        "Protocolo no revisado o no aprobado no puede publicarse. Estado actual: " +
          version.status,
      );
    }

    const validation = validateCrisisProtocolForPublishing({
      status: version.status as any,
      title: version.title,
      generalGuidance: version.generalGuidance,
      immediateSteps: version.immediateSteps as string[],
      sourceReference: version.sourceReference,
      contacts: version.contacts as any,
    });

    if (!validation.valid) {
      throw new BadRequestException(
        "Protocolo no cumple con los requisitos para publicación: " +
          validation.errors.join("; "),
      );
    }

    const now = new Date();

    // Transacción atómica de reemplazo y archivado
    const [, published] = await this.prisma.$transaction([
      // 1. Archivar cualquier versión previamente publicada de este protocolo
      this.prisma.crisisProtocolVersion.updateMany({
        where: {
          protocolId: version.protocolId,
          status: CrisisProtocolStatus.PUBLISHED,
          id: { not: versionId },
        },
        data: {
          status: CrisisProtocolStatus.ARCHIVED,
          validTo: now,
          archivedAt: now,
        },
      }),
      // 2. Publicar la nueva versión
      this.prisma.crisisProtocolVersion.update({
        where: { id: versionId },
        data: {
          status: CrisisProtocolStatus.PUBLISHED,
          validFrom: now,
          publishedAt: now,
        },
        include: { contacts: true },
      }),
      // 3. Apuntar currentVersionId
      this.prisma.crisisProtocol.update({
        where: { id: version.protocolId },
        data: { currentVersionId: versionId },
      }),
    ]);

    await this.auditService.record({
      action: "CRISIS_PROTOCOL_PUBLISHED",
      entityType: "CrisisProtocolVersion",
      entityId: versionId,
      actorId: userId,
      metadata: {
        protocolId: version.protocolId,
        versionNumber: version.versionNumber,
        title: version.title,
      },
    });

    return published;
  }

  /**
   * Archiva una versión de protocolo
   */
  async archiveVersion(versionId: string, _userId: string) {
    const version = await this.prisma.crisisProtocolVersion.findUnique({
      where: { id: versionId },
    });
    if (!version) {
      throw new NotFoundException(
        `Versión de protocolo ${versionId} no encontrada.`,
      );
    }

    const now = new Date();
    const archived = await this.prisma.crisisProtocolVersion.update({
      where: { id: versionId },
      data: {
        status: CrisisProtocolStatus.ARCHIVED,
        archivedAt: now,
        validTo: now,
      },
      include: { contacts: true },
    });

    return archived;
  }
}
