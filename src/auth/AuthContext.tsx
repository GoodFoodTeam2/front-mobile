import * as SecureStore from 'expo-secure-store';
import { jwtDecode } from 'jwt-decode';
import React, { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AUTH_API_PREFIX } from '../config/api';
import { ApiError, apiFetch, authRequest } from '../services/apiClient';
import { ProfileClaims, RegisterInput, TokenResponse } from './types';

const SESSION_KEY = 'goodfood.session.v1';

type AuthContextValue = {
  accessToken: string | null;
  profile: ProfileClaims | null;
  role: string | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  renew: () => Promise<void>;
  completePasswordChange: () => Promise<void>;
  passwordChanged: boolean;
  request: (path: string, init?: RequestInit) => Promise<Response>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<TokenResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const sessionRef = useRef<TokenResponse | null>(null);

  const persistSession = useCallback(async (next: TokenResponse | null) => {
    sessionRef.current = next;
    setSession(next);
    if (next) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(next));
    else await SecureStore.deleteItemAsync(SESSION_KEY);
  }, []);

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(SESSION_KEY)
      .then(async (stored) => {
        if (!active || !stored) return;
        const parsed = JSON.parse(stored) as TokenResponse;
        if (Date.parse(parsed.refreshTokenExpiresAtUtc) <= Date.now()) {
          await SecureStore.deleteItemAsync(SESSION_KEY);
          return;
        }
        sessionRef.current = parsed;
        setSession(parsed);
      })
      .catch(() => SecureStore.deleteItemAsync(SESSION_KEY))
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const refreshSession = useCallback(async (current: TokenResponse) => {
    try {
      const refreshed = await authRequest<TokenResponse>(`${AUTH_API_PREFIX}/refresh`, {
        refreshToken: current.refreshToken,
      });
      if (!refreshed) throw new ApiError('La session a expiré. Connectez-vous à nouveau.', 401);
      if (sessionRef.current !== current) {
        throw new ApiError('La session a changé. Réessayez.', 401);
      }
      await persistSession(refreshed);
      return refreshed;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && sessionRef.current === current) {
        await persistSession(null);
      }
      throw error;
    }
  }, [persistSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const next = await authRequest<TokenResponse>(`${AUTH_API_PREFIX}/login`, { email, password });
    if (!next) throw new ApiError('La réponse de connexion est incomplète.', 500);
    setPasswordChanged(false);
    await persistSession(next);
  }, [persistSession]);

  const register = useCallback(async (input: RegisterInput) => {
    await authRequest(`${AUTH_API_PREFIX}/register`, input);
    await signIn(input.email, input.password);
  }, [signIn]);

  const signOut = useCallback(async () => {
    const current = sessionRef.current;
    await persistSession(null);
    if (!current) return;
    try {
      await authRequest(`${AUTH_API_PREFIX}/logout`, { refreshToken: current.refreshToken });
    } catch {
      // Local credentials are cleared even when the API cannot be reached.
    }
  }, [persistSession]);

  const completePasswordChange = useCallback(async () => {
    setPasswordChanged(true);
    await persistSession(null);
  }, [persistSession]);

  const renew = useCallback(async () => {
    if (sessionRef.current) await refreshSession(sessionRef.current);
  }, [refreshSession]);

  const request = useCallback(async (path: string, init?: RequestInit) => {
    let activeSession = sessionRef.current;
    if (!activeSession) throw new ApiError('Connectez-vous pour continuer.', 401);

    if (Date.parse(activeSession.accessTokenExpiresAtUtc) <= Date.now() + 30_000) {
      activeSession = await refreshSession(activeSession);
    }

    let response = await apiFetch(path, activeSession.accessToken, init);
    if (response.status === 401) {
      activeSession = await refreshSession(activeSession);
      response = await apiFetch(path, activeSession.accessToken, init);
    }
    return response;
  }, [refreshSession]);

  const accessToken = session?.accessToken ?? null;
  const profile = useMemo(() => {
    if (!accessToken) return null;
    try {
      return jwtDecode<ProfileClaims>(accessToken);
    } catch {
      return null;
    }
  }, [accessToken]);

  const value = useMemo<AuthContextValue>(() => ({
    accessToken,
    profile,
    role: profile?.role ?? null,
    isLoading,
    signIn,
    register,
    signOut,
    renew,
    completePasswordChange,
    passwordChanged,
    request,
  }), [accessToken, completePasswordChange, isLoading, passwordChanged, profile, register, renew, request, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth doit être utilisé dans AuthProvider.');
  return value;
}
