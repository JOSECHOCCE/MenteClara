import type {
  AuthenticatedUser,
  GoogleAuthCapability,
  LoginRequestDto,
  RegisterRequestDto,
  ForgotPasswordRequestDto,
  ResetPasswordRequestDto,
  PasswordResetResponseDto,
  UserConsentItemDto,
  UserConsentSummaryDto,
  AcceptConsentRequestDto,
  AcceptConsentResponseDto,
  RevokeConsentRequestDto,
  RevokeConsentResponseDto,
  DeactivateAccountRequestDto,
  DeactivateAccountResponseDto,
  DeletionRequestDto,
  DeletionRequestResponseDto,
} from "@campusmente/contracts";

export interface GoogleLinkStatus {
  available: boolean;
  needsLogin: boolean;
  ready: boolean;
}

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
    let rawError: any = {};
    try {
      rawError = await response.json();
    } catch {
      // cuerpo no es JSON
    }

    const innerError =
      rawError?.error && typeof rawError.error === "object"
        ? rawError.error
        : null;
    const code = innerError?.code || rawError?.code;
    const message =
      innerError?.message ||
      rawError?.message ||
      (response.status === 401
        ? "Correo electrónico o contraseña incorrectos"
        : response.status === 403
          ? "Tu cuenta se encuentra suspendida o no tienes permisos suficientes."
          : `Error HTTP ${response.status}`);

    throw new ApiError(message, response.status, code);
  }

  // Si la respuesta no tiene contenido (p. ej. 204 o logout vacío)
  if (
    response.status === 204 ||
    response.headers.get("content-length") === "0"
  ) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

export const authApi = {
  googleCapability(signal?: AbortSignal): Promise<GoogleAuthCapability> {
    return apiRequest("/auth/google/capability", { signal, cache: "no-store" });
  },

  async googleLinkStatus(signal?: AbortSignal): Promise<GoogleLinkStatus> {
    const status = await apiRequest<GoogleLinkStatus>(
      "/auth/google/link/status",
      { signal, cache: "no-store" },
    );
    if (
      !status ||
      typeof status.available !== "boolean" ||
      typeof status.needsLogin !== "boolean" ||
      typeof status.ready !== "boolean" ||
      (status.available
        ? status.needsLogin === status.ready
        : status.needsLogin || status.ready)
    ) {
      throw new Error("Estado de vinculación no disponible.");
    }
    return status;
  },

  startGoogle(): void {
    window.location.assign("/api/auth/google/start");
  },

  async confirmGoogleLink(
    password: string,
    signal?: AbortSignal,
  ): Promise<void> {
    const bootstrap = await apiRequest<{ success: boolean; csrfToken: string }>(
      "/security/csrf",
      { signal, cache: "no-store" },
    );
    if (
      bootstrap.success !== true ||
      typeof bootstrap.csrfToken !== "string" ||
      bootstrap.csrfToken.length < 32
    ) {
      throw new Error("No se pudo confirmar la vinculación.");
    }
    signal?.throwIfAborted();
    const result = await apiRequest<{ success: boolean }>(
      "/auth/google/link/confirm",
      {
        method: "POST",
        signal,
        headers: { "x-csrf-token": bootstrap.csrfToken },
        body: JSON.stringify({ password }),
      },
    );
    if (result.success !== true)
      throw new Error("No se pudo confirmar la vinculación.");
  },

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

  /**
   * Solicita restablecimiento de contraseña mediante envío de correo con enlace/token.
   * Devuelve siempre respuesta genérica uniforme para prevenir enumeración (RF-AUTH-04/CA-01).
   */
  async forgotPassword(
    dto: ForgotPasswordRequestDto,
  ): Promise<PasswordResetResponseDto> {
    return apiRequest<PasswordResetResponseDto>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  },

  /**
   * Confirma el restablecimiento de contraseña consumiendo el token opaco de un solo uso.
   */
  async resetPassword(
    dto: ResetPasswordRequestDto,
  ): Promise<PasswordResetResponseDto> {
    return apiRequest<PasswordResetResponseDto>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  },

  /**
   * Solicita la desactivación voluntaria de la cuenta del estudiante (RF-AUTH-08, HU-AUTH-05 / CM-IDN-012)
   */
  async deactivateAccount(
    dto: DeactivateAccountRequestDto,
  ): Promise<DeactivateAccountResponseDto> {
    return apiRequest<DeactivateAccountResponseDto>("/auth/me/deactivation", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  },

  /**
   * Registra una solicitud de eliminación/purga programada (RF-AUTH-08, RNF-PRI-05 / CM-IDN-012)
   */
  async requestDeletion(
    dto: DeletionRequestDto,
  ): Promise<DeletionRequestResponseDto> {
    return apiRequest<DeletionRequestResponseDto>(
      "/auth/me/deletion-requests",
      {
        method: "POST",
        body: JSON.stringify(dto),
      },
    );
  },
};

export const consentsApi = {
  /**
   * Obtiene la lista de versiones vigentes de consentimiento y su estado para el usuario actual.
   * GET /consents/current (RF-AUTH-06, RNF-PRI-02/CA-03)
   */
  async getCurrent(): Promise<UserConsentItemDto[]> {
    const res = await apiRequest<{ data: UserConsentItemDto[] }>(
      "/consents/current",
      {
        method: "GET",
      },
    );
    return res.data;
  },

  /**
   * Obtiene el resumen consolidado de consentimientos del usuario autenticado.
   * GET /consents/me
   */
  async getMe(): Promise<UserConsentSummaryDto> {
    const res = await apiRequest<{ data: UserConsentSummaryDto }>(
      "/consents/me",
      {
        method: "GET",
      },
    );
    return res.data;
  },

  /**
   * Registra la aceptación explícita de una versión específica de consentimiento.
   * POST /consents/accept (RF-AUTH-06/CA-02, HU-AUTH-04/CA-02)
   */
  async accept(
    dto: AcceptConsentRequestDto,
  ): Promise<AcceptConsentResponseDto> {
    const res = await apiRequest<{ data: AcceptConsentResponseDto }>(
      "/consents/accept",
      {
        method: "POST",
        body: JSON.stringify(dto),
      },
    );
    return res.data;
  },

  /**
   * Revoca un consentimiento informado explícito y activa cascadas de acceso.
   * POST /consents/revoke (RF-AUTH-07, HU-AUTH-05)
   */
  async revoke(
    dto: RevokeConsentRequestDto,
  ): Promise<RevokeConsentResponseDto> {
    const res = await apiRequest<{ data: RevokeConsentResponseDto }>(
      "/consents/revoke",
      {
        method: "POST",
        body: JSON.stringify(dto),
      },
    );
    return res.data;
  },
};
