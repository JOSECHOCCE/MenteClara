import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RecoveryConfirmation, RecoveryPortal } from '../src/features/auth/recovery-portal';
import { ResetPasswordForm, ResetPasswordPortal } from '../src/features/auth/reset-password-portal';

describe('Password recovery screens', () => {
  it('renders the approved request screen with email validation and a login return', () => {
    const html = renderToStaticMarkup(<RecoveryPortal />);
    expect(html).toContain('A tu ritmo.');
    expect(html).toContain('Recupera tu acceso');
    expect(html).toContain('Enviar instrucciones');
    expect(html).toContain('type="email"');
    expect(html).toContain('required=""');
    expect(html).toContain('href="/login"');
  });

  it('uses generic confirmation without disclosing whether an account exists', () => {
    const html = renderToStaticMarkup(<RecoveryConfirmation />);
    expect(html).toContain('Revisa tu correo');
    expect(html).toContain('Si existe una cuenta con ese correo,');
    expect(html).toContain('recibirás instrucciones para continuar.');
    expect(html).not.toContain('@unsch.edu.pe');
    expect(html).not.toMatch(/correo enviado|cuenta encontrada/i);
  });

  it('renders both protected new-password fields without putting the reset token into markup', () => {
    const token = 'a'.repeat(43);
    const html = renderToStaticMarkup(
      <ResetPasswordForm token={token} onComplete={() => {}} onInvalidLink={() => {}} />,
    );
    expect(html).toContain('Nueva contraseña');
    expect(html).toContain('Confirmar contraseña');
    expect(html.match(/type="password"/g)).toHaveLength(2);
    expect(html.match(/autoComplete="new-password"/gi)).toHaveLength(2);
    expect(html.match(/minLength="10"/gi)).toHaveLength(2);
    expect(html.match(/maxLength="128"/gi)).toHaveLength(2);
    expect(html).toContain('Mostrar nueva contraseña');
    expect(html).toContain('Mostrar confirmación');
    expect(html).toContain('Guardar contraseña');
    expect(html).toContain('method="post"');
    expect(html).not.toContain(token);
  });

  it('does not offer submission before the browser has verified the link fragment', () => {
    const html = renderToStaticMarkup(<ResetPasswordPortal />);
    expect(html).toContain('Verificando enlace');
    expect(html).not.toContain('<form');
  });
});
