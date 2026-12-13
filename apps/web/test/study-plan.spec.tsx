import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StudyPlan } from '../src/features/home/study-plan';

describe('Study plan', () => {
  it('offers an editable task and exactly three contract-bounded microsteps', () => {
    const html = renderToStaticMarkup(<StudyPlan onFinish={vi.fn()} />);
    expect(html).toContain('Desbloqueo académico');
    expect(html).toContain('Preparar mi monografía');
    expect(html.match(/type="number"/g)).toHaveLength(3);
    expect(html.match(/min="15" max="25"/g)).toHaveLength(3);
    expect(html.match(/maxLength="140"/g)).toHaveLength(3);
    expect(html).toContain('55 minutos en total');
    expect(html).toContain('Empezar el primer paso');
    expect(html).toContain('/evaluacion/cansancio.svg');
  });
});
