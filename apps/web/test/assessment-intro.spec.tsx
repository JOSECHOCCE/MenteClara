import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AssessmentIntro } from '../src/features/home/assessment-intro';

describe('Student assessment introduction', () => {
  it('shows the approved introduction and identifies the illustrative image', () => {
    const html = renderToStaticMarkup(<AssessmentIntro onStart={vi.fn()} onGuide={vi.fn()} />);
    expect(html).toContain('Conoce cómo te');
    expect(html).toContain('Comenzar evaluación');
    expect(html).toContain('%2Fevaluacion%2Festudiante.png');
    expect(html).toContain('no reemplaza una valoración profesional');
    expect(html).not.toContain('Opción de respuesta 1');
  });
});
