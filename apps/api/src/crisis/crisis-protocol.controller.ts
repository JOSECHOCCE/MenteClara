import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  HttpStatus,
  HttpCode,
  Inject,
} from "@nestjs/common";
import {
  Roles,
  Public,
  CurrentUser,
  ZodValidationPipe,
} from "../common/index.js";
import { UserRole, type AuthenticatedUser } from "@campusmente/contracts";
import { CrisisProtocolService } from "./crisis-protocol.service.js";
import {
  createCrisisProtocolDtoSchema,
  CreateCrisisProtocolDto,
  createCrisisProtocolVersionDtoSchema,
  CreateCrisisProtocolVersionDto,
  updateCrisisProtocolVersionDtoSchema,
  UpdateCrisisProtocolVersionDto,
} from "./dto/crisis.dto.js";

/**
 * Controlador para la gestión y consulta de protocolos de crisis y contactos de emergencia.
 * RF-CRISIS-04, RF-CRISIS-07, HU-CRISIS-02, HU-CRISIS-03, DOC-22 §6
 */
@Controller("crisis")
export class CrisisProtocolController {
  constructor(
    @Inject(CrisisProtocolService)
    private readonly crisisService: CrisisProtocolService,
  ) {}

  /**
   * Obtiene la guía de crisis y contactos activos (HU-CRISIS-02, HU-CRISIS-03).
   * Acceso público sin exigir cuestionarios ni autenticación médica previa.
   */
  @Get("protocol/active")
  @HttpCode(HttpStatus.OK)
  @Public()
  async getActiveProtocol() {
    return this.crisisService.getActiveProtocol();
  }

  /**
   * Obtiene el directorio de contactos de auxilio activos (HU-CRISIS-03).
   * Acceso público y directo para botón "Necesito ayuda urgente".
   */
  @Get("contacts")
  @HttpCode(HttpStatus.OK)
  @Public()
  async getActiveContacts() {
    return this.crisisService.getActiveContacts();
  }

  /**
   * Obtiene la guía de orientación urgente con recursos seguros y contingencia de alta disponibilidad (CM-CRI-003).
   * RF-CRISIS-03, RF-CRISIS-04, RNF-DISP-01, HU-CRISIS-02.
   * Requiere sesión activa de estudiante (no @Public()).
   */
  @Get("guidance")
  @HttpCode(HttpStatus.OK)
  async getStudentGuidance(@CurrentUser() user: AuthenticatedUser) {
    return this.crisisService.getStudentGuidance(user.id);
  }

  /**
   * Lista todos los protocolos con sus versiones.
   * Restringido a revisores clínicos y administradores.
   */
  @Get("protocols")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async listProtocols() {
    return this.crisisService.listProtocols();
  }

  /**
   * Detalle de un protocolo con todas sus versiones.
   */
  @Get("protocols/:id")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async getProtocolById(@Param("id") id: string) {
    return this.crisisService.getProtocolById(id);
  }

  /**
   * Crea un nuevo protocolo de crisis con versión inicial en DRAFT.
   */
  @Post("protocols")
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.CLINICAL_REVIEWER)
  async createProtocol(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createCrisisProtocolDtoSchema))
    dto: CreateCrisisProtocolDto,
  ) {
    return this.crisisService.createProtocol(user.id, dto);
  }

  /**
   * Crea una nueva versión en DRAFT para un protocolo existente.
   */
  @Post("protocols/:id/versions")
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.CLINICAL_REVIEWER)
  async createVersion(
    @Param("id") protocolId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createCrisisProtocolVersionDtoSchema))
    dto: CreateCrisisProtocolVersionDto,
  ) {
    return this.crisisService.createVersion(protocolId, user.id, dto);
  }

  /**
   * Edita una versión en DRAFT.
   */
  @Patch("protocols/versions/:versionId")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER)
  async updateVersion(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateCrisisProtocolVersionDtoSchema))
    dto: UpdateCrisisProtocolVersionDto,
  ) {
    return this.crisisService.updateVersion(versionId, user.id, dto);
  }

  /**
   * Envía una versión DRAFT a revisión (DRAFT -> IN_REVIEW).
   */
  @Post("protocols/versions/:versionId/submit")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER)
  async submitVersionForReview(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.crisisService.submitVersionForReview(versionId, user.id);
  }

  /**
   * Aprueba una versión en revisión (IN_REVIEW -> APPROVED).
   */
  @Post("protocols/versions/:versionId/approve")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER)
  async approveVersion(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.crisisService.approveVersion(versionId, user.id);
  }

  /**
   * Publica una versión aprobada (APPROVED -> PUBLISHED).
   * Archiva atómicamente la versión vigente anterior y fija currentVersionId.
   */
  @Post("protocols/versions/:versionId/publish")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER)
  async publishVersion(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.crisisService.publishVersion(versionId, user.id);
  }

  /**
   * Archiva una versión de protocolo.
   */
  @Post("protocols/versions/:versionId/archive")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER)
  async archiveVersion(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.crisisService.archiveVersion(versionId, user.id);
  }
}
