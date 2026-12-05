import { ScreeningAiOutputSchema } from '@campusmente/contracts';
import { describe, expect, it } from 'vitest';
import { assessScreening } from './psychometric-engine';
import {
  buildDeterministicScreeningFallback,
  buildScreeningPrompts,
  sanitizeStudentFreeText,
} from './screening-narrative.helper';

describe('MC-AI-004 Screening Narrative Helper (sanitización, aislamiento y fallback determinista)', () => {
  it('elimina etiquetas HTML/script y limita el relato libre a 600 caracteres', () => {
    const dirty = '  <script>alert(1)</script><b>Me siento abrumado</b> por los parciales  ';
    expect(sanitizeStudentFreeText(dirty)).toBe('alert(1)Me siento abrumado por los parciales');

    const longText = 'a'.repeat(700);
    expect(sanitizeStudentFreeText(longText)?.length).toBe(600);
    expect(sanitizeStudentFreeText('   ')).toBeNull();
  });

  it('envuelve el relato del estudiante dentro de <student_narrative_untrusted> y prohíbe recalcular puntajes', () => {
    const assessment = assessScreening({
      gad7: [2, 2, 2, 2, 2, 1, 1],
      phq9: [1, 1, 1, 1, 1, 1, 1, 1, 0],
      burnoutUnsch: [3, 3, 3, 3, 3],
      sleepBrief: [3, 3, 2, 2],
      safetyDirectConfirmation: 0,
    });

    const prompts = buildScreeningPrompts({
      assessment,
      facultyName: 'Ingeniería de Minas, Geología y Civil',
      schoolName: 'Ingeniería de Sistemas',
      academicCycle: 7,
      triggersSelected: ['EXAMS', 'SLEEP_DEPRIVATION'],
      sanitizedFreeText: 'No puedo dormir antes de los parciales.',
      ragChunks: [
        {
          chunkId: 'chunk-1',
          title: 'Higiene del Sueño en Semanas de Amanecidas e Insomnio',
          dimensionTag: 'SLEEP',
          sourceReference: 'Guía Clínica Breve de Descanso Estudiantil UNSCH',
          content: 'Evitar cafeína después de las 16:00 horas y aplicar respiración 4-7-8.',
        },
      ],
    });

    expect(prompts.systemPrompt).toContain('student_narrative_untrusted');
    expect(prompts.systemPrompt.toLowerCase()).toContain('no recalcules');
    expect(prompts.userPrompt).toContain('<student_narrative_untrusted>');
    expect(prompts.userPrompt).toContain('No puedo dormir antes de los parciales.');
    expect(prompts.userPrompt).toContain('</student_narrative_untrusted>');
    expect(prompts.userPrompt).toContain('ANXIETY');
    expect(prompts.userPrompt).toContain('Ingeniería de Sistemas');
  });

  it('genera un fallback determinista que cumple estrictamente ScreeningAiOutputSchema', () => {
    const assessment = assessScreening({
      gad7: [2, 2, 2, 2, 2, 2, 0],
      phq9: [1, 1, 1, 1, 1, 1, 1, 1, 0],
      burnoutUnsch: [4, 3, 3, 3, 3],
      sleepBrief: [3, 3, 2, 2],
      safetyDirectConfirmation: 0,
    });

    const fallback = buildDeterministicScreeningFallback({
      assessment,
      triggersSelected: ['EXAMS', 'SLEEP_DEPRIVATION'],
      ragChunks: [
        {
          chunkId: 'chunk-1',
          title: 'Higiene del Sueño en Semanas de Amanecidas e Insomnio',
          dimensionTag: 'SLEEP',
          sourceReference: 'Guía Clínica Breve de Descanso Estudiantil UNSCH',
          content: 'Evitar cafeína después de las 16:00 horas.',
        },
      ],
    });

    const parsed = ScreeningAiOutputSchema.parse(fallback);
    expect(parsed.studentView.recommendedTools.length).toBeGreaterThanOrEqual(1);
    expect(parsed.studentView.suggestUnschVisit).toBe(true);
    expect(parsed.psychologistBrief.tenSecondHeadline.length).toBeGreaterThanOrEqual(30);
  });
});
