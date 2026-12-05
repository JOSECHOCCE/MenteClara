import { z } from 'zod';

export const GuideStepItemSchema = z.object({
  id: z.string().uuid(),
  stepNumber: z.number().int().min(1).max(50),
  slug: z.string().min(2).max(120),
  title: z.string().min(2).max(160),
  summary: z.string().min(2).max(320),
  instructionsMd: z.string().min(2),
  imageKey: z.string().max(255).nullable(),
  imageCdnUrl: z.string().max(512).nullable(),
  locationHint: z.string().max(200).nullable(),
  requiredDocuments: z.array(z.string()),
  isPublished: z.boolean(),
  updatedAt: z.string().datetime(),
});
export type GuideStepItem = z.infer<typeof GuideStepItemSchema>;

export const PublicGuideStepsResponseSchema = z.object({
  steps: z.array(GuideStepItemSchema),
  cachedTtlSeconds: z.number().int().positive(),
});
export type PublicGuideStepsResponse = z.infer<typeof PublicGuideStepsResponseSchema>;

export const PublicGuideStatusResponseSchema = z.object({
  isOpenToday: z.boolean(),
  attentionHours: z.string().min(2).max(160),
  locationName: z.string().min(2).max(200),
  locationReference: z.string().min(2).max(320),
  announcementBanner: z.string().nullable(),
  emergencyPhoneUnsch: z.string().min(2).max(60),
  updatedAt: z.string().datetime(),
});
export type PublicGuideStatusResponse = z.infer<typeof PublicGuideStatusResponseSchema>;

export const UpdateGuideStatusRequestSchema = z.object({
  isOpenToday: z.boolean(),
  attentionHours: z.string().trim().min(2).max(160),
  locationName: z.string().trim().min(2).max(200),
  locationReference: z.string().trim().min(2).max(320),
  announcementBanner: z.string().trim().max(1000).nullable().optional(),
  emergencyPhoneUnsch: z.string().trim().min(2).max(60),
});
export type UpdateGuideStatusRequest = z.infer<typeof UpdateGuideStatusRequestSchema>;

export const UpsertGuideStepInputSchema = z.object({
  stepNumber: z.number().int().min(1).max(50),
  slug: z.string().trim().min(2).max(120),
  title: z.string().trim().min(2).max(160),
  summary: z.string().trim().min(2).max(320),
  instructionsMd: z.string().trim().min(2).max(8000),
  imageKey: z.string().trim().max(255).nullable().optional(),
  imageCdnUrl: z.string().trim().max(512).nullable().optional(),
  locationHint: z.string().trim().max(200).nullable().optional(),
  requiredDocuments: z.array(z.string().trim().min(1).max(120)).max(15).default([]),
  isPublished: z.boolean().default(true),
});
export type UpsertGuideStepInput = z.infer<typeof UpsertGuideStepInputSchema>;

export const PutGuideStepsRequestSchema = z
  .object({
    steps: z.array(UpsertGuideStepInputSchema).min(1).max(30),
  })
  .superRefine((payload, ctx) => {
    const seenNumbers = new Set<number>();
    const seenSlugs = new Set<string>();
    payload.steps.forEach((step, index) => {
      if (seenNumbers.has(step.stepNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Número de paso duplicado: ${step.stepNumber}.`,
          path: ['steps', index, 'stepNumber'],
        });
      }
      seenNumbers.add(step.stepNumber);

      const normalizedSlug = step.slug.toLowerCase();
      if (seenSlugs.has(normalizedSlug)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Slug duplicado en la guía: "${step.slug}".`,
          path: ['steps', index, 'slug'],
        });
      }
      seenSlugs.add(normalizedSlug);
    });
  });
export type PutGuideStepsRequest = z.infer<typeof PutGuideStepsRequestSchema>;

export const UploadGuideImageResponseSchema = z.object({
  imageKey: z.string().min(1),
  imageCdnUrl: z.string().url(),
  contentType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  sizeBytes: z.number().int().positive(),
  cacheControl: z.string().min(1),
});
export type UploadGuideImageResponse = z.infer<typeof UploadGuideImageResponseSchema>;
