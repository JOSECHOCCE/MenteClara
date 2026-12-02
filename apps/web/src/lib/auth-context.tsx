"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import type {
  AuthenticatedUser,
  LoginRequestDto,
  RegisterRequestDto,
} from "@campusmente/contracts";
import { authApi } from "./api-client";

interface AuthContextType {
  user: AuthenticatedUser | null;
  isLoading: boolean;
  error: string | null;
  login: (dto: LoginRequestDto) => Promise<AuthenticatedUser>;
  register: (dto: RegisterRequestDto) => Promise<AuthenticatedUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthenticatedUser | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUser =
    useCallback(async (): Promise<AuthenticatedUser | null> => {
      setIsLoading(true);
      setError(null);
      try {
        const currentUser = await authApi.getMe();
        setUser(currentUser);
        return currentUser;
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Error al obtener sesión";
        setError(message);
        setUser(null);
        return null;
      } finally {
        setIsLoading(false);
      }
    }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (dto: LoginRequestDto): Promise<AuthenticatedUser> => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await authApi.login(dto);
        setUser(response.user);
        return response.user;
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Error al iniciar sesión";
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const register = useCallback(
    async (dto: RegisterRequestDto): Promise<AuthenticatedUser> => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await authApi.register(dto);
        return response.user;
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Error al registrarse";
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setIsLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      error,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, error, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe utilizarse dentro de un AuthProvider");
  }
  return context;
}
