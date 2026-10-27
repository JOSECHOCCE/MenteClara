import {
  Controller,
  Post,
  Patch,
  Get,
  Body,
  Param,
  Query,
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
import { ContentService } from "./content.service.js";
import {
  createDraftResourceDtoSchema,
  CreateDraftResourceDto,
  createContentVersionDtoSchema,
  CreateContentVersionDto,
  updateContentVersionDtoSchema,
  UpdateContentVersionDto,
  submitContentReviewDtoSchema,
  SubmitContentReviewDto,
  publishContentVersionDtoSchema,
  PublishContentVersionDto,
  contentLibraryQueryDtoSchema,
  ContentLibraryQueryDto,
} from "./dto/content.dto.js";

@Controller("content")
export class ContentController {
  constructor(
    @Inject(ContentService) private readonly contentService: ContentService,
  ) {}

  /**
   * Crea un nuevo recurso con su versión borrador inicial (DRAFT).
   * Solo accesible por personal profesional o administrativo.
   */
  @Post("drafts")
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async createDraftResource(
    @Body(new ZodValidationPipe(createDraftResourceDtoSchema))
    body: CreateDraftResourceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.createDraftResource(body, user.id);
  }

  /**
   * Crea una nueva versión borrador para un recurso existente.
   */
  @Post("resources/:resourceId/versions")
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async createDraftVersion(
    @Param("resourceId") resourceId: string,
    @Body(new ZodValidationPipe(createContentVersionDtoSchema))
    body: CreateContentVersionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.createDraftVersion(resourceId, body, user.id);
  }

  /**
   * Actualiza el contenido de una versión en borrador.
   * RNF-MOD-05: Prohibido si la versión ya fue publicada o archivada.
   */
  @Patch("versions/:versionId")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async updateDraftVersion(
    @Param("versionId") versionId: string,
    @Body(new ZodValidationPipe(updateContentVersionDtoSchema))
    body: UpdateContentVersionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.updateDraftVersion(versionId, body, user.id);
  }

  /**
   * Lista los borradores activos en proceso editorial.
   * Denegado a estudiantes (RF-CONT-03/CA-01).
   */
  @Get("drafts")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async listDrafts(@CurrentUser() user: AuthenticatedUser) {
    return this.contentService.listDrafts(user);
  }

  /**
   * Consulta una versión específica por identificador.
   * Los estudiantes solo pueden consultar versiones PUBLISHED.
   */
  @Get("versions/:versionId")
  @HttpCode(HttpStatus.OK)
  async getDraftVersion(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.getDraftVersion(versionId, user);
  }

  /**
   * Postula una versión en borrador a revisión clínica.
   * Criterio CM-CNT-003.
   */
  @Post("versions/:versionId/submit-review")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async submitForReview(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.submitForReview(versionId, user.id);
  }

  /**
   * Evalúa clínicamente una versión en estado IN_REVIEW (aprobar, cambios o rechazar).
   * Restringido a revisores clínicos y administradores.
   * Criterio CM-CNT-003.
   */
  @Post("versions/:versionId/review")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async reviewVersion(
    @Param("versionId") versionId: string,
    @Body(new ZodValidationPipe(submitContentReviewDtoSchema))
    body: SubmitContentReviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.reviewVersion(versionId, body, user);
  }

  /**
   * Consulta el historial inmutable de revisiones clínicas de una versión.
   * Criterio CM-CNT-003.
   */
  @Get("versions/:versionId/reviews")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async getVersionReviews(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.getVersionReviews(versionId, user);
  }

  /**
   * Publica formalmente una versión en estado APPROVED.
   * Actualiza el puntero currentVersionId del recurso y archiva la versión previa.
   * Criterio CM-CNT-004.
   */
  @Post("versions/:versionId/publish")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async publishVersion(
    @Param("versionId") versionId: string,
    @Body(new ZodValidationPipe(publishContentVersionDtoSchema))
    body: PublishContentVersionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.publishVersion(versionId, user.id, body);
  }

  /**
   * Archiva una versión existente.
   * Criterio CM-CNT-004.
   */
  @Post("versions/:versionId/archive")
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER, UserRole.ADMIN)
  async archiveVersion(
    @Param("versionId") versionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.contentService.archiveVersion(versionId, user.id);
  }

  /**
   * Consulta el catálogo público/estudiante de la biblioteca psicoeducativa con filtros y búsqueda.
   * RF-CONT-03/CA-01: Exclusivo para recursos con versión oficial publicada (PUBLISHED).
   * Criterio CM-CNT-006.
   */
  @Get("library")
  @Public()
  @HttpCode(HttpStatus.OK)
  async getLibraryCatalog(
    @Query(new ZodValidationPipe(contentLibraryQueryDtoSchema))
    query: ContentLibraryQueryDto,
  ) {
    return this.contentService.getLibraryCatalog(query);
  }

  /**
   * Consulta el detalle de un recurso psicoeducativo por su slug URL amigable.
   * RF-CONT-03/CA-01: Solo disponible si el recurso cuenta con versión oficial PUBLISHED.
   * Criterio CM-CNT-006.
   */
  @Get("library/:slug")
  @Public()
  @HttpCode(HttpStatus.OK)
  async getLibraryResourceBySlug(@Param("slug") slug: string) {
    return this.contentService.getLibraryResourceBySlug(slug);
  }
}
