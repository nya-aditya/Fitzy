import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, configureApiAuth, getUserFriendlyErrorMessage } from '@/lib/api';
import {
  getCurrentUser,
  getStoredToken,
  login,
  logout,
  register,
  type AuthUser,
  type LoginPayload,
  type RegisterPayload,
} from '@/lib/auth';
import { removeStoredToken } from '@/lib/tokenStorage';

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  sessionError: string | null;
  signIn: (payload: LoginPayload) => Promise<void>;
  signUp: (payload: RegisterPayload) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const handleUnauthorized = useCallback(async () => {
    await removeStoredToken();
    setUser(null);
    setSessionError('Your session has expired. Please sign in again.');
    setStatus('unauthenticated');
  }, []);

  const restoreSession = useCallback(async () => {
    setStatus('loading');
    setSessionError(null);

    const token = await getStoredToken();
    if (!token) {
      setUser(null);
      setStatus('unauthenticated');
      return;
    }

    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setStatus('authenticated');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Token removal & state reset handled centrally by onUnauthorized.
        return;
      }

      setUser(null);
      setSessionError(getUserFriendlyErrorMessage(err));
      setStatus('unauthenticated');
    }
  }, []);

  // Register central Bearer token injection & 401 handling before initial session restore.
  useEffect(() => {
    configureApiAuth({
      getToken: getStoredToken,
      onUnauthorized: handleUnauthorized,
    });
    void restoreSession();
  }, [handleUnauthorized, restoreSession]);

  const signIn = useCallback(async (payload: LoginPayload) => {
    const result = await login(payload);
    setUser(result.user);
    setSessionError(null);
    setStatus('authenticated');
  }, []);

  const signUp = useCallback(async (payload: RegisterPayload) => {
    const result = await register(payload);
    setUser(result.user);
    setSessionError(null);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setUser(null);
    setSessionError(null);
    setStatus('unauthenticated');
  }, []);

  const refreshUser = useCallback(async () => {
    const currentUser = await getCurrentUser();
    setUser(currentUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      sessionError,
      signIn,
      signUp,
      signOut,
      refreshSession: restoreSession,
      refreshUser,
    }),
    [status, user, sessionError, signIn, signUp, signOut, restoreSession, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
