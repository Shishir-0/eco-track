'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUserDTO } from '@ecotrack/shared';
import {
  apiFetch,
  SESSION_EXPIRED_EVENT,
  setAccessToken,
} from '@/services/api-client';

interface AuthContextValue {
  user: AuthUserDTO | null;
  loading: boolean;
  sessionExpired: boolean;
  loggingOut: boolean;
  login: (email: string, password: string) => Promise<AuthUserDTO>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUserDTO | null>;
  setAuthenticatedUser: (user: AuthUserDTO, accessToken?: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiFetch<AuthUserDTO>('/auth/me');
      setUser(me);
      setSessionExpired(false);
      return me;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        await refreshUser();
      } finally {
        setLoading(false);
      }
    };
    init();

    const onExpired = () => {
      setAccessToken(null);
      setUser(null);
      setSessionExpired(true);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [refreshUser]);

  const setAuthenticatedUser = useCallback((nextUser: AuthUserDTO, accessToken?: string) => {
    if (accessToken) setAccessToken(accessToken);
    setUser(nextUser);
    setSessionExpired(false);
    setLoggingOut(false);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{ accessToken: string; user: AuthUserDTO }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuthRetry: true,
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
    setSessionExpired(false);
    setLoggingOut(false);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await apiFetch('/auth/logout', { method: 'POST', skipAuthRetry: true });
    } catch {
      // ignore network error on logout
    } finally {
      setAccessToken(null);
      setUser(null);
      setSessionExpired(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionExpired,
        loggingOut,
        login,
        logout,
        refreshUser,
        setAuthenticatedUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
