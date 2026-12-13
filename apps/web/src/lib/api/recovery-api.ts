import {
  PasswordResetConfirmRequestSchema,
  PasswordResetRequestSchema,
  PasswordResetResponseSchema,
  type PasswordResetConfirmRequest,
  type PasswordResetRequest,
} from '@campusmente/contracts';
import { ApiClientError, type createHttpClient } from './http-client';

export const invalidResetLinkNotice = 'Este enlace no es válido o ya expiró. Solicita uno nuevo.';

class RecoveryInputError extends Error {
  constructor(
    message: string,
    readonly field: 'email' | 'password' | 'confirmation' | 'token',
  ) {
    super(message);
    this.name = 'RecoveryInputError';
  }
}

export function createRecoveryApi(http: ReturnType<typeof createHttpClient>) {
  return {
    async request(input: PasswordResetRequest) {
      const parsed = PasswordResetRequestSchema.safeParse(input);
      if (!parsed.success) {
        throw new RecoveryInputError('Ingresa un correo electrónico válido.', 'email');
      }
      return PasswordResetResponseSchema.parse(
        await http.post('/api/v1/auth/password-reset/request', parsed.data),
      );
    },
    async confirm(input: PasswordResetConfirmRequest & { confirmation: string }) {
      if (!PasswordResetConfirmRequestSchema.shape.token.safeParse(input.token).success) {
        throw new RecoveryInputError(invalidResetLinkNotice, 'token');
      }
      const parsed = PasswordResetConfirmRequestSchema.safeParse({
        token: input.token,
        password: input.password,
      });
      if (!parsed.success) {
        throw new RecoveryInputError(
          'Usa una contraseña de entre 10 y 128 caracteres.',
          'password',
        );
      }
      if (input.password !== input.confirmation) {
        throw new RecoveryInputError(
          'Las contraseñas no coinciden. Revísalas e inténtalo de nuevo.',
          'confirmation',
        );
      }
      return PasswordResetResponseSchema.parse(
        await http.post('/api/v1/auth/password-reset/confirm', parsed.data),
      );
    },
  };
}

export function readResetToken(fragment: string): string | null {
  if (!fragment.startsWith('#')) return null;
  const parameters = new URLSearchParams(fragment.slice(1));
  const tokens = parameters.getAll('token');
  if (tokens.length !== 1) return null;
  const parsed = PasswordResetConfirmRequestSchema.shape.token.safeParse(tokens[0]);
  return parsed.success ? parsed.data : null;
}

export function isInvalidResetLinkError(error: unknown): boolean {
  return (
    (error instanceof RecoveryInputError && error.field === 'token') ||
    (error instanceof ApiClientError &&
      error.status === 400 &&
      error.errorCode === 'VALIDATION_ERROR')
  );
}

export function mapRecoveryError(
  error: unknown,
  operation: 'request' | 'confirm' = 'request',
): string {
  if (error instanceof RecoveryInputError) return error.message;
  if (operation === 'confirm' && isInvalidResetLinkError(error)) return invalidResetLinkNotice;
  if (error instanceof ApiClientError && error.status === 429) {
    return 'Demasiados intentos. Espera unos momentos antes de volver a intentarlo.';
  }
  return 'No pudimos completar la solicitud. Inténtalo nuevamente en unos momentos.';
}
