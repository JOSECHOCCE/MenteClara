import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

import { LoginPortal } from '../src/features/auth/login-portal';

describe('Login portal', () => {
  it('renders the approved discreet introduction and accessible login controls', () => {
    const html = renderToStaticMarkup(createElement(LoginPortal));
    expect(html).toContain('A tu ritmo.');
    expect(html).toContain('Tu espacio personal en la UNSCH.');
    expect(html).toContain('Correo electrónico');
    expect(html).toContain('Contraseña');
    expect(html).toContain('Mostrar contraseña');
    expect(html).toContain('Continuar con Google');
    expect(html).toContain('Disponible próximamente');
    expect(html).not.toMatch(/psicol|clínic|salud mental|acompañamiento/i);
  });
});
