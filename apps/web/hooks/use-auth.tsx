'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUserDTO } from '@ecotrack/shared';
import { apiFetch, getAccessToken, setAccessToken } from '@/services/api-client';

interface AuthContextValue {
  user: AuthUserDTO | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUserDTO>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUserDTO | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiFetch<AuthUserDTO>('/auth/me');
      setUser(me);
      return me;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        const token = getAccessToken();
        if (token) {
          await refreshUser();
        } else {
          // Try silent cookie refresh on mount
          try {
            const refreshed = await apiFetch<{ accessToken: string; user: AuthUserDTO }>(
              '/auth/refresh',
              { method: 'POST', skipAuthRetry: true },
            );
            setAccessToken(refreshed.accessToken);
            setUser(refreshed.user);
          } catch {
            setUser(null);
          }
        }
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{ accessToken: string; user: AuthUserDTO }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuthRetry: true,
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST', skipAuthRetry: true });
    } catch {
      // ignore logout error
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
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
