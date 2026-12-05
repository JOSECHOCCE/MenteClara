import { describe, expect, it } from 'vitest';
import { chunkMarkdownSemantically } from './semantic-chunker';
import { UNSCH_PSYCHOEDUCATIONAL_CORPUS } from './unsch-psychoeducational.corpus';

describe('MC-AI-002 Semantic Chunker & Curated UNSCH Corpus', () => {
  it('provides curated Spanish psychoeducational corpus covering all 5 UNSCH dimensions', () => {
    const tags = new Set(UNSCH_PSYCHOEDUCATIONAL_CORPUS.map((doc) => doc.dimensionTag));
    expect(tags).toEqual(new Set(['ANXIETY', 'MOOD', 'ACADEMIC_BURNOUT', 'SLEEP', 'GENERAL']));
    for (const doc of UNSCH_PSYCHOEDUCATIONAL_CORPUS) {
      expect(doc.contentMd.length).toBeGreaterThan(250);
      expect(doc.sourceReference.length).toBeGreaterThan(10);
    }
  });

  it('splits multi-section markdown into bounded ordered chunks with positive token counts', () => {
    const sampleMd = [
      '## Higiene del sueño en semana de parciales',
      'Dormir menos de seis horas durante varios días consecutivos reduce la consolidación de memoria y dispara la irritabilidad.',
      'Estudiar de madrugada con cafeína tardía retrasa la fase REM y empeora el rendimiento en exámenes matutinos.',
      '## Rutina de desaceleración nocturna',
      'Apaga pantallas 30 minutos antes de acostarte y realiza respiración 4-7-8 para bajar la activación autonómica.',
      'Mantén una hora estable de despertar incluso tras noches difíciles de estudio universitario.',
    ].join('\n\n');

    const chunks = chunkMarkdownSemantically(sampleMd, { maxChars: 240, overlapChars: 40 });
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    chunks.forEach((chunk, index) => {
      expect(chunk.chunkIndex).toBe(index);
      expect(chunk.content.trim().length).toBeGreaterThan(20);
      expect(chunk.content.length).toBeLessThanOrEqual(320);
      expect(chunk.tokenCount).toBeGreaterThan(0);
    });
  });
});
