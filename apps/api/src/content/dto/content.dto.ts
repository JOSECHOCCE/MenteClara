import { z } from "zod";
import {
  ContentCategory,
  ContentResourceType,
  ContentReviewDecision,
} from "@campusmente/contracts";

/**
 * Validación estricta de slug URL (minúsculas, números y guiones).
 */
export const contentSlugSchema = z
  .string({ required_error: "El slug es obligatorio" })
  .trim()
  .min(3, "El slug debe tener al menos 3 caracteres")
  .max(200, "El slug no puede exceder los 200 caracteres")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "El slug debe contener únicamente letras minúsculas, números y guiones sencillos",
  );

/**
 * DTO para la creación de un nuevo recurso psicoeducativo lógico (agrupador de versiones).
 */
export const createContentResourceDtoSchema = z.object({
  slug: contentSlugSchema,
  category: z.nativeEnum(ContentCategory, {
    errorMap: () => ({ message: "Categoría de contenido inválida" }),
  }),
  resourceType: z.nativeEnum(ContentResourceType, {
    errorMap: () => ({ message: "Tipo de recurso inválido" }),
  }),
});

export type CreateContentResourceDto = z.infer<
  typeof createContentResourceDtoSchema
>;

/**
 * DTO para la creación de una versión de contenido.
 * RF-CONT-06/CA-01: Exige fuente bibliográfica/clínica verificable no vacía.
 */
export const createContentVersionDtoSchema = z.object({
  title: z
    .string({ required_error: "El título es obligatorio" })
    .trim()
    .min(1, "El título no puede estar vacío")
    .max(250, "El título no puede exceder los 250 caracteres"),
  summary: z
    .string()
    .trim()
    .max(1000, "El resumen no puede exceder 1000 caracteres")
    .optional(),
  bodyMarkdown: z
    .string({ required_error: "El cuerpo de contenido es obligatorio" })
    .trim()
    .min(1, "El cuerpo de contenido no puede estar vacío"),
  sourceReference: z
    .string({
      required_error:
        "La fuente bibliográfica o clínica es obligatoria (RF-CONT-06/CA-01)",
    })
    .trim()
    .min(
      1,
      "La fuente bibliográfica o clínica es obligatoria y no puede estar vacía (RF-CONT-06/CA-01)",
    ),
});

export type CreateContentVersionDto = z.infer<
  typeof createContentVersionDtoSchema
>;

/**
 * DTO para crear un recurso completo con su primer borrador integrado.
 */
export const createDraftResourceDtoSchema =
  createContentResourceDtoSchema.extend({
    title: z
      .string({ required_error: "El título es obligatorio" })
      .trim()
      .min(1, "El título no puede estar vacío")
      .max(250, "El título no puede exceder los 250 caracteres"),
    summary: z
      .string()
      .trim()
      .max(1000, "El resumen no puede exceder 1000 caracteres")
      .optional(),
    bodyMarkdown: z
      .string({ required_error: "El cuerpo de contenido es obligatorio" })
      .trim()
      .min(1, "El cuerpo de contenido no puede estar vacío"),
    sourceReference: z
      .string({
        required_error:
          "La fuente bibliográfica o clínica es obligatoria (RF-CONT-06/CA-01)",
      })
      .trim()
      .min(
        1,
        "La fuente bibliográfica o clínica es obligatoria y no puede estar vacía (RF-CONT-06/CA-01)",
      ),
  });

export type CreateDraftResourceDto = z.infer<
  typeof createDraftResourceDtoSchema
>;

/**
 * DTO para actualización de una versión en estado borrador.
 * RNF-MOD-05: Solo aplicable a DRAFT / IN_REVIEW; PUBLISHED es inmutable.
 */
export const updateContentVersionDtoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "El título no puede estar vacío")
    .max(250, "El título no puede exceder los 250 caracteres")
    .optional(),
  summary: z
    .string()
    .trim()
    .max(1000, "El resumen no puede exceder 1000 caracteres")
    .optional(),
  bodyMarkdown: z
    .string()
    .trim()
    .min(1, "El cuerpo no puede estar vacío")
    .optional(),
  sourceReference: z
    .string()
    .trim()
    .min(1, "La fuente no puede estar vacía (RF-CONT-06/CA-01)")
    .optional(),
});

export type UpdateContentVersionDto = z.infer<
  typeof updateContentVersionDtoSchema
>;

/**
 * DTO para la revisión clínica de una versión.
 */
export const submitContentReviewDtoSchema = z
  .object({
    decision: z.nativeEnum(ContentReviewDecision, {
      errorMap: () => ({ message: "Decisión de revisión inválida" }),
    }),
    comments: z
      .string()
      .trim()
      .max(2000, "Los comentarios no pueden exceder 2000 caracteres")
      .optional(),
  })
  .refine(
    (data) => {
      if (data.decision !== ContentReviewDecision.APPROVED) {
        return Boolean(data.comments && data.comments.length > 0);
      }
      return true;
    },
    {
      message:
        "Debe incluir comentarios u observaciones si solicita cambios o rechaza la versión",
      path: ["comments"],
    },
  );

export type SubmitContentReviewDto = z.infer<
  typeof submitContentReviewDtoSchema
>;

/**
 * DTO opcional para especificar rangos de vigencia temporal al publicar (RF-CONT-06/CA-02).
 */
export const publishContentVersionDtoSchema = z.object({
  validFrom: z.coerce.date().optional(),
  validTo: z.coerce.date().optional(),
});

export type PublishContentVersionDto = z.infer<
  typeof publishContentVersionDtoSchema
>;

/**
 * DTO para parámetros de búsqueda y filtros en el catálogo de biblioteca (CM-CNT-006).
 */
export const contentLibraryQueryDtoSchema = z.object({
  category: z.nativeEnum(ContentCategory).optional(),
  resourceType: z.nativeEnum(ContentResourceType).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ContentLibraryQueryDto = z.infer<
  typeof contentLibraryQueryDtoSchema
>;
