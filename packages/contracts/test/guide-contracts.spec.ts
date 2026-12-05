import { describe, expect, it } from 'vitest';
import {
  PublicGuideStatusResponseSchema,
  PublicGuideStepsResponseSchema,
  PutGuideStepsRequestSchema,
  UpdateGuideStatusRequestSchema,
  UploadGuideImageResponseSchema,
} from '../src';

describe('MC-IDN-003 Visual Wellness Guide Contracts', () => {
  it('validates public guide steps and operational status responses', () => {
    const stepsRes = PublicGuideStepsResponseSchema.parse({
      cachedTtlSeconds: 3600,
      steps: [
        {
          id: '550e8400-e29b-41d4-a716-446655440100',
          stepNumber: 1,
          slug: 'ubica-bienestar-unsch',
          title: 'Ubica Psicopedagogía UNSCH',
          summary: 'Acércate al Pabellón de Bienestar Universitario en Pampa del Arco.',
          instructionsMd: 'Horario presencial en Ciudad Universitaria sin cita en app.',
          imageKey: 'public/guide/steps/paso-1.webp',
          imageCdnUrl: 'https://cdn.example.invalid/public/guide/steps/paso-1.webp',
          locationHint: 'Pabellón Bienestar — 1er piso',
          requiredDocuments: ['Carné universitario o DNI vigente'],
          isPublished: true,
          updatedAt: new Date().toISOString(),
        },
      ],
    });
    expect(stepsRes.steps).toHaveLength(1);

    const statusRes = PublicGuideStatusResponseSchema.parse({
      isOpenToday: true,
      attentionHours: 'Lunes a Viernes 08:00 - 16:30',
      locationName: 'Bienestar Universitario UNSCH',
      locationReference: 'Ciudad Universitaria Pampa del Arco, Ayacucho',
      announcementBanner: null,
      emergencyPhoneUnsch: '113 (Opción 5 MINSA 24/7)',
      updatedAt: new Date().toISOString(),
    });
    expect(statusRes.isOpenToday).toBe(true);
  });

  it('rejects duplicate stepNumber or slug in PutGuideStepsRequestSchema', () => {
    const baseStep = {
      stepNumber: 1,
      slug: 'paso-unico',
      title: 'Título válido',
      summary: 'Resumen breve válido para estudiante UNSCH.',
      instructionsMd: 'Instrucciones claras paso a paso.',
      imageKey: null,
      imageCdnUrl: null,
      locationHint: null,
      requiredDocuments: ['DNI'],
      isPublished: true,
    };

    expect(() =>
      PutGuideStepsRequestSchema.parse({
        steps: [baseStep, { ...baseStep, slug: 'otro-slug' }],
      }),
    ).toThrow();

    expect(() =>
      PutGuideStepsRequestSchema.parse({
        steps: [baseStep, { ...baseStep, stepNumber: 2 }],
      }),
    ).toThrow();
  });

  it('validates UpdateGuideStatusRequestSchema and UploadGuideImageResponseSchema', () => {
    const validUpdate = UpdateGuideStatusRequestSchema.parse({
      isOpenToday: false,
      attentionHours: 'Cerrado por jornada institucional',
      locationName: 'Bienestar Universitario UNSCH',
      locationReference: 'Pampa del Arco',
      announcementBanner: 'Reanudamos mañana desde las 08:00.',
      emergencyPhoneUnsch: '113 (Opción 5)',
    });
    expect(validUpdate.isOpenToday).toBe(false);

    const uploadRes = UploadGuideImageResponseSchema.parse({
      imageKey: 'public/guide/steps/step-1-uuid.png',
      imageCdnUrl: 'https://cdn.example.invalid/public/guide/steps/step-1-uuid.png',
      contentType: 'image/png',
      sizeBytes: 2048,
      cacheControl: 'public, max-age=31536000, immutable',
    });
    expect(uploadRes.imageKey).toContain('public/guide/steps/');
  });
});
