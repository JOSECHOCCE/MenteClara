import type {
  AuthenticatedUser,
  LoginRequestDto,
  RegisterRequestDto,
} from "@campusmente/contracts";

export interface ApiErrorResponse {
  message: string;
  error?: string;
  statusCode?: number;
  code?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const API_BASE_URL =
  typeof window !== "undefined"
    ? "/api"
    : process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

/**
 * Cliente HTTP para comunicación con el backend de CampusMente.
 * Usa fetch con credentials: 'include' para emitir y recibir cookies HttpOnly de sesión.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let errorData: ApiErrorResponse = {
      message: "Ha ocurrido un error inesperado.",
    };
    try {
      errorData = (await response.json()) as ApiErrorResponse;
    } catch {
      // cuerpo no es JSON
    }

    const message =
      errorData.message ||
      (response.status === 401
        ? "Correo electrónico o contraseña incorrectos"
        : response.status === 403
          ? "Tu cuenta se encuentra suspendida o no tienes permisos suficientes."
          : `Error HTTP ${response.status}`);

    throw new ApiError(message, response.status, errorData.code);
  }

  // Si la respuesta no tiene contenido (p. ej. 204 o logout vacío)
  if (response.status === 204 || response.headers.get("content-length") === "0") {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

export const authApi = {
  /**
   * Inicia sesión emitiendo la cookie HttpOnly institucional cm_session.
   */
  async login(
    dto: LoginRequestDto,
  ): Promise<{ success: boolean; user: AuthenticatedUser }> {
    return apiRequest<{ success: boolean; user: AuthenticatedUser }>(
      "/auth/login",
      {
        method: "POST",
        body: JSON.stringify(dto),
      },
    );
  },

  /**
   * Registra un nuevo usuario con rol STUDENT en el sistema.
   */
  async register(
    dto: RegisterRequestDto,
  ): Promise<{ success: boolean; user: AuthenticatedUser; message: string }> {
    return apiRequest<{
      success: boolean;
      user: AuthenticatedUser;
      message: string;
    }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  },

  /**
   * Obtiene la sesión actual resolviendo la cookie cm_session en /auth/me.
   */
  async getMe(): Promise<AuthenticatedUser | null> {
    try {
      const result = await apiRequest<{
        authenticated: boolean;
        user: AuthenticatedUser;
      }>("/auth/me", {
        method: "GET",
      });
      return result.user || null;
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 401) {
        return null;
      }
      throw error;
    }
  },

  /**
   * Cierra la sesión activa en el servidor e invalida la cookie.
   */
  async logout(): Promise<void> {
    try {
      await apiRequest<{ success: boolean }>("/auth/logout", {
        method: "POST",
      });
    } catch {
      // Ignorar fallos de red en logout para proceder a la limpieza local
    }
  },
};
