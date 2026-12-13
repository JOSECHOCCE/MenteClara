import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RegisterPortal } from '../src/features/auth/register-portal';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
describe('Student registration', () => {
  it('renders the fields required by the student registration contract', () => {
    const html = renderToStaticMarkup(<RegisterPortal />);
    for (const label of [
      'Correo electrónico',
      'Contraseña',
      'Alias (opcional)',
      'Facultad',
      'Escuela profesional',
      'Ciclo académico',
    ]) {
      expect(html).toContain(label);
    }
    expect(html).toContain('Mostrar contraseña');
    expect(html).toContain('Crear cuenta');
  });
});
