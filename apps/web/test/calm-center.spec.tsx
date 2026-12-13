import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CalmCenter } from '../src/features/home/calm-center';
import { createHttpClient } from '../src/lib/api/http-client';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

describe('Calm center entry', () => {
  it('offers all four tools and the university guide', () => {
    const html = renderToStaticMarkup(<CalmCenter http={createHttpClient()} onGuide={vi.fn()} />);
    for (const text of [
      'Respira un momento',
      'Vuelve al presente',
      'Ordena tus ideas',
      'Desbloqueo académico',
      'Ver ayuda presencial',
    ])
      expect(html).toContain(text);
  });

  it('opens an optional rating before a recommended exercise', () => {
    const html = renderToStaticMarkup(
      <CalmCenter initialTool="BREATHING" http={createHttpClient()} onGuide={vi.fn()} />,
    );
    expect(html).toContain('Omitir valoración');
    expect(html).toContain('Respira un momento');
    expect(html.match(/type="radio"/g)).toHaveLength(10);
  });
});
