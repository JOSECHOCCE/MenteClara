import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

import { LoginPortal } from '../src/features/auth/login-portal';

describe('Login portal navigation', () => {
  it('renders access, recovery, registration and free exercise links', () => {
    const html = renderToStaticMarkup(<LoginPortal />);
    expect(html).toContain('type="email"');
    expect(html).toContain('type="password"');
    expect(html).toMatch(/autocomplete="username"/i);
    expect(html).toMatch(/autocomplete="current-password"/i);
    expect(html).toContain('href="/registro"');
    expect(html).toContain('href="/calma"');
    expect(html).toContain('href="/recuperar-contrasena"');
  });
});
