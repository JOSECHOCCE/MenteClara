import {
  AuthSessionResponseSchema,
  LoginRequestSchema,
  PublicFacultiesResponseSchema,
  RegisterStudentRequestSchema,
  type AuthenticatedUser,
  type LoginRequest,
  type RegisterStudentRequest,
} from '@campusmente/contracts';
import { ApiClientError, type createHttpClient } from './http-client';

export function createAuthApi(http: ReturnType<typeof createHttpClient>) {
  return {
    async faculties() {
      return PublicFacultiesResponseSchema.parse(await http.get('/api/v1/public/faculties'));
    },
    async register(input: RegisterStudentRequest) {
      const session = AuthSessionResponseSchema.parse(
        await http.post('/api/v1/auth/register', RegisterStudentRequestSchema.parse(input)),
      );
      http.setCsrfToken(session.csrfToken);
      return session;
    },
    async login(input: LoginRequest) {
      const session = AuthSessionResponseSchema.parse(
        await http.post('/api/v1/auth/login', LoginRequestSchema.parse(input)),
      );
      http.setCsrfToken(session.csrfToken);
      return session;
    },
    async logout() {
      return http.post('/api/v1/auth/logout');
    },
  };
}

export function resolvePostLoginDestination(user: AuthenticatedUser): string {
  if (user.role === 'ADMIN') return '/admin';
  if (user.role === 'PSYCHOLOGIST') return '/psicologo';
  return user.hasActiveConsent ? '/inicio' : '/consentimiento';
}

export function mapLoginErrorToNotice(error: unknown) {
  if (!(error instanceof ApiClientError) || error.status >= 500) {
    return {
      title: 'No pudimos conectarnos',
      detail: 'Inténtalo nuevamente en unos momentos.',
    };
  }
  if (error.status === 429) {
    return {
      title: 'Demasiados intentos',
      detail: 'Espera unos momentos antes de intentarlo de nuevo.',
    };
  }
  return {
    title: 'Revisa tus datos de acceso',
    detail:
      'El correo o la contraseña no coinciden con una cuenta activa. Verifica tu escritura o restablece tu clave.',
  };
}
