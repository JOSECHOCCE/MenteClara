/**
 * ==============================================================================
 * Dominio Content / Psicoeducación — Contratos y Enums Puros (CM-CNT-001 / DOC-09 §10)
 * ==============================================================================
 */

/**
 * Categorías temáticas de contenido psicoeducativo institucional.
 */
export enum ContentCategory {
  ANXIETY = "ANXIETY",
  STRESS = "STRESS",
  SLEEP = "SLEEP",
  DEPRESSION_INFO = "DEPRESSION_INFO",
  FIRST_VISIT = "FIRST_VISIT",
  CRISIS = "CRISIS",
  SYSTEM_HELP = "SYSTEM_HELP",
}

/**
 * Tipos de recursos psicoeducativos disponibles en la plataforma.
 */
export enum ContentResourceType {
  ARTICLE = "ARTICLE",
  FAQ = "FAQ",
  EXERCISE = "EXERCISE",
  SIMULATOR_CONTENT = "SIMULATOR_CONTENT",
  CRISIS_GUIDANCE = "CRISIS_GUIDANCE",
}

/**
 * Estados del ciclo de vida editorial de una versión de contenido.
 * RF-CONT-03: Los borradores o revisiones nunca son visibles a estudiantes.
 * RNF-MOD-05: Versiones publicadas o archivadas son inmutables.
 */
export enum ContentVersionStatus {
  DRAFT = "DRAFT",
  IN_REVIEW = "IN_REVIEW",
  APPROVED = "APPROVED",
  CHANGES_REQUESTED = "CHANGES_REQUESTED",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

/**
 * Decisiones clínicas de revisión por pares profesionales.
 */
export enum ContentReviewDecision {
  APPROVED = "APPROVED",
  CHANGES_REQUESTED = "CHANGES_REQUESTED",
  REJECTED = "REJECTED",
}

/**
 * Interfaces de dominio
 */
export interface ContentResource {
  id: string;
  slug: string;
  category: ContentCategory;
  resourceType: ContentResourceType;
  currentVersionId?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ContentVersion {
  id: string;
  contentResourceId: string;
  versionNumber: number;
  title: string;
  summary?: string | null;
  bodyMarkdown: string;
  sourceReference: string;
  status: ContentVersionStatus;
  validFrom?: Date | string | null;
  validTo?: Date | string | null;
  createdByUserId: string;
  approvedByUserId?: string | null;
  publishedAt?: Date | string | null;
  archivedAt?: Date | string | null;
  createdAt: Date | string;
}

export interface ContentReview {
  id: string;
  contentVersionId: string;
  reviewerUserId: string;
  decision: ContentReviewDecision;
  comments?: string | null;
  reviewedAt: Date | string;
}

export interface CreateContentResourceInput {
  slug: string;
  category: ContentCategory;
  resourceType: ContentResourceType;
}

export interface CreateContentVersionInput {
  contentResourceId: string;
  title: string;
  summary?: string;
  bodyMarkdown: string;
  sourceReference: string;
}

export interface SubmitContentReviewInput {
  decision: ContentReviewDecision;
  comments?: string;
}

/**
 * Validación estricta de slug URL (minúsculas, números y guiones).
 */
export function isValidContentSlug(slug: string): boolean {
  if (!slug || typeof slug !== "string") {
    return false;
  }
  const trimmed = slug.trim();
  if (trimmed.length < 3 || trimmed.length > 200) {
    return false;
  }
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmed);
}

/**
 * Valida los datos para la creación de un recurso lógico.
 */
export function validateContentResourceInput(
  input: CreateContentResourceInput,
): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!input) {
    return { valid: false, errors: ["Datos requeridos ausentes"] };
  }

  if (!isValidContentSlug(input.slug)) {
    errors.push(
      "El slug debe tener entre 3 y 200 caracteres y contener solo minúsculas, números y guiones.",
    );
  }

  if (!Object.values(ContentCategory).includes(input.category)) {
    errors.push("Categoría de contenido no válida.");
  }

  if (!Object.values(ContentResourceType).includes(input.resourceType)) {
    errors.push("Tipo de recurso no válido.");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Valida los datos requeridos para una versión de contenido.
 * Criterio RF-CONT-06/CA-01: La fuente bibliográfica o clínica (sourceReference) es obligatoria y no vacía.
 */
export function validateContentVersionInput(input: CreateContentVersionInput): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!input) {
    return { valid: false, errors: ["Datos requeridos ausentes"] };
  }

  if (!input.contentResourceId || typeof input.contentResourceId !== "string") {
    errors.push(
      "El identificador del recurso (contentResourceId) es obligatorio.",
    );
  }

  const title = input.title ? input.title.trim() : "";
  if (title.length === 0) {
    errors.push("El título es obligatorio.");
  } else if (title.length > 250) {
    errors.push("El título no puede exceder 250 caracteres.");
  }

  const bodyMarkdown = input.bodyMarkdown ? input.bodyMarkdown.trim() : "";
  if (bodyMarkdown.length === 0) {
    errors.push("El cuerpo en Markdown es obligatorio.");
  }

  const sourceReference = input.sourceReference
    ? input.sourceReference.trim()
    : "";
  if (sourceReference.length === 0) {
    errors.push(
      "La fuente bibliográfica o clínica es obligatoria y no puede estar vacía (RF-CONT-06/CA-01).",
    );
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Valida los datos de una revisión clínica por pares.
 */
export function validateContentReviewInput(input: SubmitContentReviewInput): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!input) {
    return { valid: false, errors: ["Datos requeridos ausentes"] };
  }

  if (!Object.values(ContentReviewDecision).includes(input.decision)) {
    errors.push("Decisión de revisión no válida.");
  }

  const comments = input.comments ? input.comments.trim() : "";
  if (
    input.decision !== ContentReviewDecision.APPROVED &&
    comments.length === 0
  ) {
    errors.push(
      "Debe incluir comentarios u observaciones si solicita cambios o rechaza la versión.",
    );
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Función de dominio pura: Determina si una versión de contenido es visible al estudiante.
 * Criterio RF-CONT-03/CA-01: Un borrador o versión no publicada jamás es visible al estudiante.
 */
export function isVersionVisibleToStudent(
  status: ContentVersionStatus,
): boolean {
  return status === ContentVersionStatus.PUBLISHED;
}

/**
 * Función de dominio pura: Evalúa si una versión publicada está vigente en una fecha dada.
 * Criterio RF-CONT-06/CA-02: Identificar qué versión estuvo vigente en una fecha determinada.
 */
export function isVersionEffective(
  version: {
    validFrom?: Date | string | null;
    validTo?: Date | string | null;
    status: ContentVersionStatus;
  },
  date: Date = new Date(),
): boolean {
  if (version.status !== ContentVersionStatus.PUBLISHED) {
    return false;
  }

  const checkTime = date.getTime();

  if (version.validFrom) {
    const fromTime = new Date(version.validFrom).getTime();
    if (checkTime < fromTime) {
      return false;
    }
  }

  if (version.validTo) {
    const toTime = new Date(version.validTo).getTime();
    if (checkTime > toTime) {
      return false;
    }
  }

  return true;
}

/**
 * Determina si una versión puede ser enviada a revisión clínica.
 * Solo borradores (DRAFT) o versiones con observaciones (CHANGES_REQUESTED) pueden postularse a revisión.
 */
export function canSubmitForReview(status: ContentVersionStatus): boolean {
  return (
    status === ContentVersionStatus.DRAFT ||
    status === ContentVersionStatus.CHANGES_REQUESTED
  );
}

/**
 * Determina si una versión admite evaluación clínica por pares.
 * Solo versiones formalmente en estado IN_REVIEW pueden ser evaluadas.
 */
export function canReviewVersion(status: ContentVersionStatus): boolean {
  return status === ContentVersionStatus.IN_REVIEW;
}

/**
 * Determina si el revisor propuesto es el mismo autor de la versión (autorrevisión).
 * En CampusMente v2, la revisión por pares clínicos exige segregación estricta de funciones.
 */
export function isSelfReview(
  authorUserId: string,
  reviewerUserId: string,
): boolean {
  if (!authorUserId || !reviewerUserId) {
    return false;
  }
  return authorUserId === reviewerUserId;
}

/**
 * Valida la transición de estado de una versión según el ciclo de vida editorial formal.
 */
export function isValidVersionStatusTransition(
  from: ContentVersionStatus,
  to: ContentVersionStatus,
): boolean {
  switch (from) {
    case ContentVersionStatus.DRAFT:
      return to === ContentVersionStatus.IN_REVIEW;
    case ContentVersionStatus.CHANGES_REQUESTED:
      return to === ContentVersionStatus.IN_REVIEW;
    case ContentVersionStatus.IN_REVIEW:
      return (
        to === ContentVersionStatus.APPROVED ||
        to === ContentVersionStatus.CHANGES_REQUESTED ||
        to === ContentVersionStatus.ARCHIVED
      );
    case ContentVersionStatus.APPROVED:
      return (
        to === ContentVersionStatus.PUBLISHED ||
        to === ContentVersionStatus.ARCHIVED
      );
    case ContentVersionStatus.PUBLISHED:
      return to === ContentVersionStatus.ARCHIVED;
    case ContentVersionStatus.ARCHIVED:
      return false;
    default:
      return false;
  }
}

/**
 * Determina si una versión puede ser formalmente publicada.
 * Criterio CM-CNT-004: Solo versiones formalmente aprobadas (APPROVED) pueden publicarse.
 */
export function canPublishVersion(status: ContentVersionStatus): boolean {
  return status === ContentVersionStatus.APPROVED;
}

/**
 * Determina si una versión puede ser archivada.
 * Cualquier versión excepto la que ya está archivada puede transicionar a ARCHIVED.
 */
export function canArchiveVersion(status: ContentVersionStatus): boolean {
  return status !== ContentVersionStatus.ARCHIVED;
}

/**
 * Parámetros de consulta y filtros para la biblioteca psicoeducativa.
 * Criterio CM-CNT-006.
 */
export interface ContentLibraryQueryParams {
  category?: ContentCategory;
  resourceType?: ContentResourceType;
  q?: string;
  page?: number;
  limit?: number;
}

/**
 * Resumen de un recurso publicado para listados de biblioteca.
 */
export interface ContentLibraryItem {
  id: string;
  slug: string;
  category: ContentCategory;
  resourceType: ContentResourceType;
  currentVersion: {
    id: string;
    versionNumber: number;
    title: string;
    summary?: string | null;
    sourceReference: string;
    status: ContentVersionStatus;
    publishedAt?: Date | string | null;
    validFrom?: Date | string | null;
    validTo?: Date | string | null;
  };
}

/**
 * Detalle completo de un recurso publicado consultado por slug.
 */
export interface ContentLibraryDetail {
  id: string;
  slug: string;
  category: ContentCategory;
  resourceType: ContentResourceType;
  version: {
    id: string;
    versionNumber: number;
    title: string;
    summary?: string | null;
    bodyMarkdown: string;
    sourceReference: string;
    publishedAt?: Date | string | null;
    validFrom?: Date | string | null;
    validTo?: Date | string | null;
  };
}

/**
 * Resultado paginado de la biblioteca.
 */
export interface PaginatedLibraryResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Función de dominio pura: filtra y pagina recursos de biblioteca garantizando que
 * únicamente versiones PUBLISHED sean incluidas (RF-CONT-03/CA-01).
 */
export function filterPublishedLibraryItems(
  items: ContentLibraryItem[],
  params: ContentLibraryQueryParams = {},
): PaginatedLibraryResult<ContentLibraryItem> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.max(1, Math.min(100, params.limit ?? 20));

  // 1. Filtrar solo recursos cuya versión vigente sea PUBLISHED (Aislamiento de borradores)
  let filtered = items.filter(
    (item) =>
      item.currentVersion &&
      item.currentVersion.status === ContentVersionStatus.PUBLISHED,
  );

  // 2. Filtro por categoría
  if (params.category) {
    filtered = filtered.filter((item) => item.category === params.category);
  }

  // 3. Filtro por tipo de recurso
  if (params.resourceType) {
    filtered = filtered.filter(
      (item) => item.resourceType === params.resourceType,
    );
  }

  // 4. Búsqueda por texto (q) en título, resumen o slug
  if (params.q) {
    const query = params.q.trim().toLowerCase();
    filtered = filtered.filter((item) => {
      const matchTitle = item.currentVersion.title
        .toLowerCase()
        .includes(query);
      const matchSummary = item.currentVersion.summary
        ? item.currentVersion.summary.toLowerCase().includes(query)
        : false;
      const matchSlug = item.slug.toLowerCase().includes(query);
      return matchTitle || matchSummary || matchSlug;
    });
  }

  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const startIndex = (page - 1) * limit;
  const paginatedItems = filtered.slice(startIndex, startIndex + limit);

  return {
    items: paginatedItems,
    total,
    page,
    limit,
    totalPages,
  };
}
